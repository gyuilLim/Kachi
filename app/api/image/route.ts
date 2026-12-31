import {failure,requireUser} from '../../../lib/pigeon/server.ts';
import {storedImage} from '../../../lib/images/service.ts';
export async function GET(request:Request){
  try {
    await requireUser(request);const params=new URL(request.url).searchParams;
    if([...params.keys()].some(k=>k!=='id')||params.getAll('id').length!==1)return new Response(null,{status:400});
    const id=params.get('id')||'';if(!/^[a-f0-9]{40}$/.test(id))return new Response(null,{status:400});
    const image=await storedImage(id);if(!image)return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
    const headers={'Content-Type':image.type,'Cache-Control':'private, max-age=604800, immutable','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'",ETag:`"${id}"`};
    return request.headers.get('if-none-match')===`"${id}"`?new Response(null,{status:304,headers}):new Response(new Uint8Array(image.bytes),{headers});
  }catch(error){return failure(error);}
}
