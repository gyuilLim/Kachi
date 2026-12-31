import {parseHTML} from 'linkedom';
import {readAsset,type AssetReader} from '../images/network.ts';

export interface ReadmeSection {id:string;title:string;text:string;url:string}
export interface ReadmeDocument {repo:string;sha:string;url:string;checkedAt:string;sections:ReadmeSection[];truncated:boolean}
export const validRepo=(repo:string)=>/^[a-zA-Z0-9][a-zA-Z0-9-]{0,38}\/[a-zA-Z0-9_.-]+$/.test(repo)&&!['.','..'].includes(repo.split('/')[1]);
function prose(input:string):string {
  const raw=input.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/!\[[^\]]*\]\([^\n]*?\)/g,'').replace(/!\[[^\]]*\]\[[^\]]*\]/g,'').replace(/\[([^\]]+)\]\([^\n]*?\)/g,'$1').replace(/\[([^\]]+)\]\[[^\]]*\]/g,'$1');
  const {document}=parseHTML('<div>'+raw+'</div>');document.querySelectorAll('img,svg,script,style,iframe').forEach(n=>n.remove());document.querySelectorAll('p,li,br,div').forEach(n=>n.append('\n'));
  return(document.documentElement?.textContent||'').replace(/\r/g,'').replace(/\*\*|__/g,'').replace(/\n{3,}/g,'\n\n').trim();
}
export function readmeSections(markdown:string,url:string):{sections:ReadmeSection[];truncated:boolean}{
  const lines=markdown.replace(/\r\n/g,'\n').split('\n');const chunks:Array<{title:string;body:string[];anchor:string}>=[];const anchors=new Map<string,number>();let fence=false;
  let current={title:'README',body:[] as string[],anchor:''};
  for(const line of lines){
    if(/^\s*(```|~~~)/.test(line))fence=!fence;
    const heading=!fence?line.match(/^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/):null;
    if(heading){if(current.body.length)chunks.push(current);const title=prose(heading[1]).slice(0,160);let anchor=title.toLowerCase().replace(/[^\p{L}\p{N}_\s-]/gu,'').replace(/\s/g,'-');const n=anchors.get(anchor)||0;anchors.set(anchor,n+1);if(n)anchor+='-'+n;current={title,body:[],anchor};}
    else current.body.push(line);
  }
  if(current.body.length)chunks.push(current);
  const all=chunks.map((chunk,i)=>({id:'r'+i,title:chunk.title,text:prose(chunk.body.join('\n')),url:url+(chunk.anchor?'#'+encodeURIComponent(chunk.anchor):'')})).filter(s=>s.text.length>=12&&!/^(?:table of contents|contents|toc|目录|contributors?|sponsors?|star history|acknowledg)/i.test(s.title));
  const important=/overview|feature|getting started|quick.?start|install|usage|how|example|workflow|require|prereq|platform|limitation|security|license|配置|安装|使用|特点|简介|소개|기능|사용|설치|조건/i;
  const selected=[...all].sort((a,b)=>Number(b===all[0])*4+Number(important.test(b.title))*2-Number(a===all[0])*4-Number(important.test(a.title))*2);let budget=24000;
  const sections=selected.slice(0,32).flatMap(s=>{const text=s.text.slice(0,Math.min(s===all[0]?6000:3000,budget));budget-=text.length;return text.length>=12?[{...s,text}]:[];}).sort((a,b)=>Number(a.id.slice(1))-Number(b.id.slice(1)));
  return{sections,truncated:all.length>sections.length||all.some(s=>sections.find(x=>x.id===s.id)?.text.length!==s.text.length)};
}
export function parseReadme(repo:string,input:unknown):ReadmeDocument {
  if(!validRepo(repo)||!input||typeof input!=='object')throw new Error('Invalid README metadata');
  const data=input as Record<string,unknown>;const url=typeof data.html_url==='string'?new URL(data.html_url):null;
  if(!url||url.protocol!=='https:'||url.hostname!=='github.com'||url.username||url.password||url.port||!url.pathname.toLowerCase().startsWith('/'+repo.toLowerCase()+'/blob/')||data.encoding!=='base64'||typeof data.content!=='string'||typeof data.sha!=='string'||!/^[a-f0-9]{40}$/.test(data.sha))throw new Error('Invalid README source');
  const encoded=data.content.replace(/\s/g,'');if(encoded.length>800000||!/[A-Za-z0-9+/]/.test(encoded)||!/^[A-Za-z0-9+/]*={0,2}$/.test(encoded))throw new Error('Unexpected README content');
  const bytes=Buffer.from(encoded,'base64');if(bytes.length>600000||bytes.includes(0))throw new Error('Invalid README text');url.hash='';url.search='';
  return{repo,sha:data.sha,url:url.href,checkedAt:new Date().toISOString(),...readmeSections(bytes.toString('utf8'),url.href)};
}
export async function fetchReadme(repo:string,signal:AbortSignal,reader:AssetReader=readAsset):Promise<ReadmeDocument>{
  if(!validRepo(repo))throw new Error('Invalid repository');
  const url=`https://api.github.com/repos/${repo}/readme`;const result=await reader(url,signal,1_200_000,new Set(['api.github.com']),'application/vnd.github+json');
  if(new URL(result.url).hostname!=='api.github.com'||!result.type.includes('json'))throw new Error('Unexpected README response');
  return parseReadme(repo,JSON.parse(result.bytes.toString('utf8')));
}
