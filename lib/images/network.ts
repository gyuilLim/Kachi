import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { request } from 'node:https';

export function publicImageUrl(input: string, base?: string): string | null {
  try {
    const u = new URL(input.replace(/&amp;/g, '&'), base);
    if (u.protocol !== 'https:' || u.username || u.password || u.port || isIP(u.hostname) || !u.hostname.includes('.') || /(?:^|\.)(?:localhost|local|internal|test|invalid|onion)$/.test(u.hostname) || u.href.length > 2500) return null;
    u.hash = ''; return u.href;
  } catch { return null; }
}
// Resolve to public IPv4 only, then pin that address for the TLS request. Never
// hand an untrusted hostname back to a second, unchecked DNS resolution.
export function publicV4(address: string): boolean {
  if (isIP(address) !== 4) return false;
  const [a,b,c] = address.split('.').map(Number);
  return !(a === 0 || a === 10 || a === 127 || a >= 224 || a === 100 && b >= 64 && b <= 127 || a === 169 && b === 254 || a === 172 && b >= 16 && b <= 31 || a === 192 && (b === 168 || b === 0 && (c === 0 || c === 2) || b === 88 && c === 99) || a === 198 && (b === 18 || b === 19 || b === 51 && c === 100) || a === 203 && b === 0 && c === 113);
}
export interface AssetResponse { bytes: Buffer; type: string; url: string }
export type AssetReader = (url: string, signal: AbortSignal, limit: number, allowedHosts?: Set<string>, accept?: string) => Promise<AssetResponse>;
export async function readAsset(input: string, signal: AbortSignal, limit: number, allowedHosts?: Set<string>, accept='text/html, image/png, image/jpeg, image/webp, image/gif;q=0.8'): Promise<AssetResponse> {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(10_000)]);
  let next = input;
  for (let redirect = 0; redirect < 4; redirect++) {
    const safe = publicImageUrl(next); if (!safe) throw new Error('Invalid public image URL');
    const u = new URL(safe);
    if(allowedHosts&&!allowedHosts.has(u.hostname))throw new Error('Unregistered image page redirect');
    const addresses = await new Promise<{address:string;family:number}[]>((resolve,reject) => {
      const abort = () => reject(new Error('Image lookup aborted'));
      deadline.addEventListener('abort',abort,{once:true});
      if (deadline.aborted) abort();
      else lookup(u.hostname,{family:4,all:true}).then(resolve,reject).finally(()=>deadline.removeEventListener('abort',abort));
    });
    if (!addresses.length || addresses.some(a=>!publicV4(a.address))) throw new Error('Private image destination');
    deadline.throwIfAborted();
    const result = await new Promise<AssetResponse & {location?: string}>((resolve,reject) => {
      const req = request(u, { method:'GET', family:4, agent:false, signal:deadline,
        lookup:(_host,_options,callback)=>callback(null,addresses[0].address,4),
        headers:{'User-Agent':'Kachi/1.0 (public source reader)',Accept:accept,'Accept-Encoding':'identity'} }, response => {
        const status = response.statusCode || 0;
        if ([301,302,303,307,308].includes(status)) { const location=response.headers.location;response.destroy();if(location)resolve({bytes:Buffer.alloc(0),type:'',url:safe,location:new URL(location,safe).href});else reject(new Error('Missing image redirect'));return; }
        if (status !== 200 || Number(response.headers['content-length']||0)>limit || !/^(?:identity)?$/.test(String(response.headers['content-encoding']||''))) {response.destroy();reject(new Error('Unavailable image source'));return;}
        let size=0;const chunks:Buffer[]=[];
        response.on('data',(chunk:Buffer)=>{size+=chunk.length;if(size>limit){response.destroy(new Error('Image source too large'));return;}chunks.push(chunk);});
        response.on('end',()=>resolve({bytes:Buffer.concat(chunks),type:String(response.headers['content-type']||'').split(';')[0].trim().toLowerCase(),url:safe}));
        response.on('error',reject);response.on('aborted',()=>reject(new Error('Incomplete image source')));
      });
      req.on('error',reject);req.end();
    });
    if (!result.location) return result;
    next=result.location;
  }
  throw new Error('Too many image redirects');
}
