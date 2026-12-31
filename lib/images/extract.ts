import { parseHTML } from 'linkedom';
import { publicImageUrl } from './network.ts';
import type { RepresentativeImage } from './types.ts';

export const imagePageHosts = new Set(['github.com','huggingface.co','arxiv.org','export.arxiv.org','openai.com','www.openai.com','blog.google','www.anthropic.com','anthropic.com','openrouter.ai','opper.click','www.aitimes.com','the-decoder.com','news.hada.io','www.yna.co.kr','www.yna.kr','www.khan.co.kr','www.bbc.co.uk','www.bbc.com','bbc.com','www.theguardian.com','www.aljazeera.com']);
export function sourcePage(input: string): string | null {
  const safe=publicImageUrl(input);if(!safe)return null;
  const u=new URL(safe);return imagePageHosts.has(u.hostname)&&!/^\/api(?:\/|$)/.test(u.pathname)?safe:null;
}
export interface ImageChoice {url:string;sourceUrl:string;kind:RepresentativeImage['kind']}
const noise = /(?:badge|shields\.io|github-readme-stats|starchart|star-history|stargazers|avatars\.github|opengraph\.githubassets|buy.?me.?a.?coffee|ko-fi|patreon|후원|스폰서|(?:^|[/_. -])(?:logo|icon|avatar|tracking|pixel|sponsor|donate)(?:[/_. -]|$))/i;
export function paperPage(input: string): string | null {
  try {const u=new URL(input);if(!['arxiv.org','export.arxiv.org'].includes(u.hostname))return null;const id=u.pathname.match(/^\/(?:abs|pdf|html)\/(\d{4}\.\d{4,5}(?:v\d+)?|[a-z.-]+\/\d{7}(?:v\d+)?)(?:\.pdf)?$/i)?.[1];return id?`https://arxiv.org/html/${id.replace(/\.pdf$/,'')}`:null;}catch{return null;}
}
export function extractImageChoices(raw: string, page: string): ImageChoice[] {
  const {document}=parseHTML(raw);const host=new URL(page).hostname;
  const kind:ImageChoice['kind']=host==='github.com'?'readme':host==='huggingface.co'?'model-card':host==='arxiv.org'?'paper':'article';
  const output:ImageChoice[]=[];
  function add(value: string | null, context='') {
    if(!value||noise.test(value+' '+context))return;
    const repository=new URL(page).pathname.split('/').filter(Boolean).slice(0,2).join('/');
    const base=kind==='readme'&&!/^(?:[a-z]+:|\/)/i.test(value)?`https://raw.githubusercontent.com/${repository}/HEAD/`:page;
    let url=publicImageUrl(value,base);if(!url||/\.svg(?:[?#]|$)/i.test(url))return;
    const u=new URL(url);
    if(u.hostname==='github.com'&&/\/(?:blob|raw)\//.test(u.pathname)){u.hostname='raw.githubusercontent.com';u.pathname=u.pathname.replace(/\/(?:blob|raw)\//,'/');u.search='';url=u.href;}
    if(!output.some(c=>c.url===url))output.push({url,sourceUrl:page,kind});
  }
  if(kind==='readme'||kind==='model-card'||kind==='paper') {
    const selector=kind==='readme'?'article.markdown-body img, .markdown-body img':kind==='paper'?'figure.ltx_figure img, figure img':'.prose img, .markdown img, article img';
    const images=[...document.querySelectorAll(selector)].slice(0,60);
    images.sort((a,b)=>Number(/screen|demo|preview|overview|architecture|teaser|figure.1/i.test(b.getAttribute('src')+' '+b.getAttribute('alt')))-Number(/screen|demo|preview|overview|architecture|teaser|figure.1/i.test(a.getAttribute('src')+' '+a.getAttribute('alt'))));
    for(const image of images){const width=Number(image.getAttribute('width'));if(width>0&&width<240)continue;const canonical=image.getAttribute('data-canonical-src');add(canonical&&publicImageUrl(canonical)?canonical:image.getAttribute('data-src')||image.getAttribute('src'),(image.getAttribute('alt')||'')+' '+(canonical||''));}
  }
  if(kind!=='paper') for(const property of ['og:image:secure_url','og:image','og:image:url','twitter:image','twitter:image:src']) for(const meta of document.querySelectorAll(`meta[property="${property}"],meta[name="${property}"]`))add(meta.getAttribute('content'));
  if(kind==='article')for(const image of document.querySelectorAll('article figure img, article img, .entry-content img, #article-view-content-div img'))add(image.getAttribute('data-src')||image.getAttribute('src'),image.getAttribute('alt')||'');
  return output.slice(0,5);
}

export function rasterInfo(bytes: Buffer, type: string): {width:number;height:number;type:string;extension:string}|null {
  let width=0,height=0,extension='';
  if(type==='image/png'&&bytes.length>=33&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.toString('ascii',12,16)==='IHDR'){width=bytes.readUInt32BE(16);height=bytes.readUInt32BE(20);extension='png';}
  else if(type==='image/jpeg'&&bytes.length>4&&bytes[0]===255&&bytes[1]===216){
    let p=2;while(p+4<bytes.length){if(bytes[p++]!==255)break;while(bytes[p]===255)p++;const marker=bytes[p++];if(marker===217||marker===218)break;if(marker===1||marker>=208&&marker<=215)continue;const length=bytes.readUInt16BE(p);if(length<2||p+length>bytes.length)break;if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)&&length>=7){height=bytes.readUInt16BE(p+3);width=bytes.readUInt16BE(p+5);extension='jpg';break;}p+=length;}
  } else if(type==='image/gif'&&bytes.length>=13&&/^GIF8[79]a$/.test(bytes.toString('ascii',0,6))){width=bytes.readUInt16LE(6);height=bytes.readUInt16LE(8);extension='gif';}
  else if(type==='image/webp'&&bytes.length>=30&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'){
    const tag=bytes.toString('ascii',12,16);
    if(tag==='VP8X'){width=1+bytes.readUIntLE(24,3);height=1+bytes.readUIntLE(27,3);extension='webp';}
    else if(tag==='VP8 '&&bytes[23]===157&&bytes[24]===1&&bytes[25]===42){width=bytes.readUInt16LE(26)&16383;height=bytes.readUInt16LE(28)&16383;extension='webp';}
    else if(tag==='VP8L'&&bytes[20]===47){const bits=bytes.readUInt32LE(21);width=(bits&16383)+1;height=((bits>>>14)&16383)+1;extension='webp';}
  }
  return extension&&width>=240&&height>=120&&width<=12000&&height<=12000&&width*height<=40_000_000&&width/height>=.35&&width/height<=6?{width,height,type,extension}:null;
}
