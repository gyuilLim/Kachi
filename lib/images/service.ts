import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, stat, unlink, writeFile, rename } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { getSqlite, PROJECT_ROOT } from '../pigeon/local-database.ts';
import { readAsset, type AssetReader } from './network.ts';
import { extractImageChoices, paperPage, rasterInfo, sourcePage, imagePageHosts } from './extract.ts';
import type { IllustratedItem, ImageRequest, RepresentativeImage } from './types.ts';

const hash=(text:string|Buffer)=>createHash('sha256').update(text).digest('hex').slice(0,40);
const root=()=>resolve(process.env.KACHI_DATA_DIR||join(PROJECT_ROOT,'data'),'representative-images');
const filename=/^[a-f0-9]{40}\.(?:png|jpg|webp|gif)$/;
interface Entry {image:RepresentativeImage|null;status:'ready'|'missing'|'failed';checkedAt:number}
interface FileRecord {file:string;type:string;sourceUrl:string;originalUrl:string;fetchedAt:string}
function cached<T>(key:string):T|null {try{const row=getSqlite().prepare('SELECT data FROM github_cache WHERE key=?').get(key);return row?JSON.parse(String(row.data)) as T:null;}catch{return null;}}
function save(key:string,value:unknown){getSqlite().prepare('INSERT OR REPLACE INTO github_cache(key,data,updated_at) VALUES(?,?,?)').run(key,JSON.stringify(value),new Date().toISOString());}
function usable(image:RepresentativeImage|null):boolean {const id=image?.url.match(/^\/api\/image\?id=([a-f0-9]{40})$/)?.[1];const record=id?cached<FileRecord>('img:file:v1:'+id):null;return !!record&&filename.test(record.file)&&existsSync(join(root(),record.file));}

export class RepresentativeImages {
  private queue=new Map<string,ImageRequest>();private running=new Map<string,Promise<void>>();private stopped=false;private abort=new AbortController();private saves=0;
  private reader:AssetReader;
  constructor(reader:AssetReader=readAsset){this.reader=reader;}
  annotate(input:ImageRequest):IllustratedItem {
    const pages=[...new Set(input.pages.map(sourcePage).filter((p):p is string=>!!p))].slice(0,2);
    if(!pages.length)return{image:null,imageStatus:'missing'};
    const request={...input,pages};const key=hash(JSON.stringify([pages,input.revision]));const previous=cached<Entry>('img:entry:v1:'+key);
    const image=previous?.image&&usable(previous.image)?previous.image:null;
    if(previous&&(previous.status!=='ready'||image)&&Date.now()-previous.checkedAt<(previous.status==='failed'?3_600_000:86_400_000))return{image,imageStatus:previous.status};
    if(!this.stopped&&!this.running.has(key)&&!this.queue.has(key)&&this.queue.size<120){this.queue.set(key,request);this.pump();}
    return{image,imageStatus:this.stopped?'failed':'pending'};
  }
  private pump(){
    while(!this.stopped&&this.running.size<3&&this.queue.size){const [key,input]=this.queue.entries().next().value!;this.queue.delete(key);
      const task=this.collect(key,input).finally(()=>{this.running.delete(key);this.pump();});this.running.set(key,task);
    }
  }
  private async collect(key:string,input:ImageRequest){
    const signal=AbortSignal.any([this.abort.signal,AbortSignal.timeout(35_000)]);let failed=false;
    try {
      for(const original of input.pages){
        const page=paperPage(original)||original;
        let choices:ReturnType<typeof extractImageChoices>=[];
        try {const result=await this.reader(page,signal,3_000_000,imagePageHosts);if(!sourcePage(result.url)||result.type!=='text/html')throw new Error('Not a registered image page');choices=extractImageChoices(result.bytes.toString('utf8'),result.url);}
        catch{failed=true;continue;}
        for(const choice of choices.slice(0,3)){
          try {
            const result=await this.reader(choice.url,signal,4_000_000);const info=rasterInfo(result.bytes,result.type);if(!info)continue;
            signal.throwIfAborted();const id=hash(result.bytes),file=`${id}.${info.extension}`;
            await mkdir(root(),{recursive:true,mode:0o700});
            if(!existsSync(join(root(),file))){const tmp=join(root(),`${file}.${key}.tmp`);try{await writeFile(tmp,result.bytes,{mode:0o600});await rename(tmp,join(root(),file));}finally{await unlink(tmp).catch(()=>{});}}
            if(this.stopped)return;
            save('img:file:v1:'+id,{file,type:info.type,sourceUrl:choice.sourceUrl,originalUrl:result.url,fetchedAt:new Date().toISOString()} satisfies FileRecord);
            const image:RepresentativeImage={url:`/api/image?id=${id}`,sourceUrl:choice.sourceUrl,sourceName:new URL(choice.sourceUrl).hostname,kind:choice.kind,width:info.width,height:info.height};
            save('img:entry:v1:'+key,{image,status:'ready',checkedAt:Date.now()} satisfies Entry);
            if(++this.saves%12===0)await this.prune();return;
          }catch{failed=true;}
        }
      }
      if(!this.stopped){const previous=cached<Entry>('img:entry:v1:'+key);save('img:entry:v1:'+key,{image:previous?.image&&usable(previous.image)?previous.image:null,status:failed?'failed':'missing',checkedAt:Date.now()} satisfies Entry);}
    }catch{if(!this.stopped)save('img:entry:v1:'+key,{image:null,status:'failed',checkedAt:Date.now()} satisfies Entry);}
  }
  private async prune(){
    // Bound disk use even across many different daily feeds; missing files are
    // rediscovered on demand. Metadata is private and outside version control.
    try {
      const files=(await Promise.all((await readdir(root())).filter(f=>filename.test(f)).map(async file=>({file,...await stat(join(root(),file))})))).sort((a,b)=>b.mtimeMs-a.mtimeMs);
      let size=0;for(let i=0;i<files.length;i++){const file=files[i];size+=file.size;if(i>=256||size>120_000_000||Date.now()-file.mtimeMs>30*86_400_000)await unlink(join(root(),file.file)).catch(()=>{});}
      getSqlite().prepare("DELETE FROM github_cache WHERE key LIKE 'img:%' AND updated_at < ?").run(new Date(Date.now()-60*86_400_000).toISOString());
    }catch{/* Collection remains usable if housekeeping is temporarily unavailable. */}
  }
  async idle(){while(this.running.size||this.queue.size)await Promise.all(this.running.values());}
  async shutdown(){this.stopped=true;this.abort.abort();this.queue.clear();await Promise.all(this.running.values());}
}
let instance:RepresentativeImages|undefined;
export const representativeImages=()=>instance??=new RepresentativeImages();
export async function shutdownImages(){await instance?.shutdown();}
export async function storedImage(id:string):Promise<{bytes:Buffer;type:string}|null>{
  if(!/^[a-f0-9]{40}$/.test(id))return null;
  const record=cached<FileRecord>('img:file:v1:'+id);if(!record||!filename.test(record.file))return null;
  try{return{bytes:await readFile(join(root(),record.file)),type:record.type};}catch{return null;}
}
