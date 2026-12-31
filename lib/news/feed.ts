import { getSqlite } from '../pigeon/local-database.ts';
import { NewsCurator } from './curation.ts';
import { fetchNewsSource,newsSources,newsSourceStatus } from './sources.ts';
import type { NewsArticle,NewsFeed,NewsSource,NewsSourceStatus } from './types.ts';
type Snapshot={items:NewsArticle[];source:NewsSourceStatus};
export class NewsFeedService {
  private task:Promise<void>|null=null;private abort=new AbortController();private stopped=false;private lastAttempt=0;
  private interval:ReturnType<typeof setInterval>|undefined;private fetcher:typeof fetchNewsSource;private curator:NewsCurator;private specs:NewsSource[];
  constructor(fetcher=fetchNewsSource,curator=new NewsCurator(),specs=newsSources){this.fetcher=fetcher;this.curator=curator;this.specs=specs;}
  private snapshot(spec:NewsSource):Snapshot{
    const row=getSqlite().prepare('SELECT data FROM github_cache WHERE key=?').get('news:source:'+spec.id);
    try{const saved=row?JSON.parse(String(row.data)) as Snapshot:null;if(Array.isArray(saved?.items)&&saved?.source.id===spec.id)return saved;}catch{/* Fetch malformed cache again. */}
    return{items:[],source:newsSourceStatus(spec)};
  }
  private articles(){return this.specs.flatMap(spec=>this.snapshot(spec).items).filter(item=>Date.parse(item.publishedAt)>=Date.now()-7*86_400_000);}
  get(refresh=false):NewsFeed{
    const snapshots=this.specs.map(spec=>this.snapshot(spec));const dates=snapshots.map(item=>item.source.checkedAt).filter((date):date is string=>!!date).sort();const latest=dates.at(-1)||null;
    if(!this.task&&!this.stopped&&Date.now()-this.lastAttempt>=(refresh?60_000:900_000)&&(!latest||refresh||Date.now()-Date.parse(latest)>=900_000))void this.collect(refresh);
    const articles=this.articles();const status=this.task?this.curator.get():this.curator.update(articles,refresh);
    return{...status,fetchedAt:latest,collecting:!!this.task,candidateCount:articles.filter(item=>item.role==='report').length,windowDays:7,sources:snapshots.map(item=>item.source)};
  }
  async collect(manualRefresh=false):Promise<void>{
    if(this.task)return this.task;if(this.stopped)return;this.lastAttempt=Date.now();let position=0;
    this.task=Promise.all(Array.from({length:Math.min(4,this.specs.length)},async()=>{
      while(position<this.specs.length&&!this.stopped){const spec=this.specs[position++];const previous=this.snapshot(spec);
        try{const items=await this.fetcher(spec,this.abort.signal);if(!this.stopped)this.save(spec,{items,source:{...newsSourceStatus(spec),status:items.length?'ok':'empty',checkedAt:new Date().toISOString(),count:items.length}});}
        catch{if(!this.stopped)this.save(spec,{items:previous.items,source:{...previous.source,status:previous.items.length?'stale':'failed'}});}
      }
    })).then(()=>{}).finally(()=>{this.task=null;if(!this.stopped)this.curator.update(this.articles(),manualRefresh);});return this.task;
  }
  private save(spec:NewsSource,data:Snapshot){getSqlite().prepare('INSERT OR REPLACE INTO github_cache(key,data,updated_at) VALUES(?,?,?)').run('news:source:'+spec.id,JSON.stringify(data),new Date().toISOString());}
  start(){this.get();this.interval=setInterval(()=>{if(Date.now()-this.lastAttempt>=60_000)void this.collect();},900_000);this.interval.unref();}
  async shutdown(){this.stopped=true;clearInterval(this.interval);this.abort.abort();await this.task;await this.curator.shutdown();}
}
let instance:NewsFeedService|undefined;
export function newsFeed(){return instance??=new NewsFeedService();}
export async function shutdownNews(){await instance?.shutdown();}
