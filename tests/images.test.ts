import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {publicImageUrl,publicV4,readAsset,type AssetReader} from '../lib/images/network.ts';
import {extractImageChoices,paperPage,rasterInfo,sourcePage} from '../lib/images/extract.ts';
import {RepresentativeImages,storedImage} from '../lib/images/service.ts';
import {GET} from '../app/api/image/route.ts';
import {getSqlite,closeLocalDatabase} from '../lib/pigeon/local-database.ts';

// Header fixtures verify filtering. The separate browser checks use real,
// fully decoded source images; these bytes never ship as product imagery.
function png(width=800,height=450){const b=Buffer.alloc(40);Buffer.from([137,80,78,71,13,10,26,10]).copy(b);b.write('IHDR',12);b.writeUInt32BE(width,16);b.writeUInt32BE(height,20);return b;}
async function fixture(work:()=>Promise<void>){const previous=process.env.KACHI_DATA_DIR;const directory=mkdtempSync(join(tmpdir(),'pigeon-images-'));process.env.KACHI_DATA_DIR=directory;try{await work();}finally{closeLocalDatabase();if(previous===undefined)delete process.env.KACHI_DATA_DIR;else process.env.KACHI_DATA_DIR=previous;rmSync(directory,{recursive:true,force:true});}}
const input={title:'테스트 프로젝트',revision:'v1',pages:['https://github.com/example/project']};
const fakeReader:AssetReader=async(url,_signal,limit)=>url.startsWith('https://github.com/')?{bytes:Buffer.from('<article class="markdown-body"><img src="https://cdn.example.com/screenshot.png"></article>'),type:'text/html',url}:{bytes:png(),type:'image/png',url};

test('image URLs reject credentials, non-HTTPS, IP literals, local suffixes and oversized addresses',()=>{
 for(const u of ['http://cdn.example/x','https://127.1/x','https://[::1]/x','https://user:pass@cdn.example/x','https://cdn.example:444/x','https://printer.local/x','file:///tmp/x','data:image/png,hi','https://host.invalid/x','https://cdn.example/'+ 'x'.repeat(2500)])assert.equal(publicImageUrl(u),null,u);
 assert.equal(publicImageUrl('../figure.png','https://arxiv.org/html/paper/section/'),'https://arxiv.org/html/paper/figure.png');
});
test('private, reserved, link-local, carrier-grade NAT and IPv6 destinations are rejected before HTTPS connection',async()=>{
 for(const address of ['0.0.0.0','10.0.0.3','100.64.0.2','127.0.0.1','169.254.169.254','172.20.0.1','192.168.1.1','192.0.2.1','198.18.1.1','198.51.100.4','203.0.113.8','224.0.0.1','255.255.255.255','::1','::ffff:127.0.0.1'])assert.equal(publicV4(address),false,address);
 assert.equal(publicV4('140.82.112.3'),true);
 await assert.rejects(readAsset('https://127.0.0.1/',new AbortController().signal,1000));
 await assert.rejects(readAsset('https://unregistered.example/',new AbortController().signal,1000,new Set(['github.com'])));
});
test('source metadata is fetched only from registered source pages, never arbitrary outbound links or APIs',()=>{
 assert.equal(sourcePage('https://github.com/example/tool'),'https://github.com/example/tool');assert.equal(sourcePage('https://api.github.com/repos/x/y'),null);assert.equal(sourcePage('https://unregistered.example/blog/post'),null);assert.equal(sourcePage('https://openrouter.ai/api/v1/models'),null);
});
test('README screenshots outrank social cards; badges, SVG logos and tiny images are excluded',()=>{
 const raw='<meta property="og:image" content="https://opengraph.githubassets.com/hash/o/r"><article class="markdown-body"><img src="https://img.shields.io/star.svg"><img src="./logo.svg"><img width="100" src="tiny.png"><img src="https://cdn.example.com/architecture.png"><img src="https://github.com/o/r/blob/main/docs/screenshot.png?raw=true"><img src="https://127.0.0.1/image.png"></article>';
 const choices=extractImageChoices(raw,'https://github.com/o/r');assert.equal(choices.length,2);assert.ok(choices.some(x=>x.url==='https://raw.githubusercontent.com/o/r/main/docs/screenshot.png'));assert.ok(choices.every(x=>x.kind==='readme'));
});
test('article metadata resolves relative URLs and entities without following HTML base tags',()=>{
 const choices=extractImageChoices('<base href="https://evil.example/"><meta property="og:image" content="/media/photo.jpg?a=1&amp;b=2"><meta name="twitter:image" content="https://cdn.example.com/photo.webp">','https://www.theguardian.com/world/article');assert.equal(choices[0].url,'https://www.theguardian.com/media/photo.jpg?a=1&b=2');assert.equal(choices[0].kind,'article');assert.equal(choices[1].url,'https://cdn.example.com/photo.webp');
});
test('support banners and stargazer galleries never replace product screenshots',()=>{
 const raw='<article class="markdown-body"><img src="assets/buy-me-a-coffee-banner.png"><img src="assets/stargazers/carousel.gif"><img alt="Support me on Patreon" src="fund.png"><img src="docs/screenshots/app.png"></article>';
 assert.deepEqual(extractImageChoices(raw,'https://github.com/o/r').map(x=>x.url),['https://raw.githubusercontent.com/o/r/HEAD/docs/screenshots/app.png']);
});
test('arXiv abs/pdf URLs derive only that paper HTML, preserving the cited version',()=>{
 assert.equal(paperPage('https://arxiv.org/abs/2612.24413v2'),'https://arxiv.org/html/2612.24413v2');assert.equal(paperPage('https://arxiv.org/pdf/2612.24413.pdf'),'https://arxiv.org/html/2612.24413');assert.equal(paperPage('https://arxiv.org/abs/../../admin'),null);assert.equal(paperPage('https://evil.example/abs/2612.24413'),null);
 const choices=extractImageChoices('<meta property="og:image" content="/static/logo.png"><figure class="ltx_figure"><img src="x1.png"></figure>','https://arxiv.org/html/2612.24413v1');assert.deepEqual(choices.map(x=>x.url),['https://arxiv.org/html/x1.png']);assert.equal(choices[0].kind,'paper');
});
test('raster filter requires matching MIME/magic and rejects trackers, SVG, extreme dimensions and decompression-sized canvases',()=>{
 assert.deepEqual(rasterInfo(png(),'image/png'),{width:800,height:450,type:'image/png',extension:'png'});
 for(const [b,mime] of [[png(1,1),'image/png'],[png(12001,500),'image/png'],[png(10000,10000),'image/png'],[png(1000,120),'image/png'],[png(),'image/jpeg'],[Buffer.from('<svg onload="alert(1)"></svg>'),'image/svg+xml']] as const)assert.equal(rasterInfo(b,mime),null);
});
test('collection persists one image, deduplicates concurrent demand, serves only local cached IDs and reuses it after restart',async()=>fixture(async()=>{
 let calls=0;const service=new RepresentativeImages(async(...args)=>{calls++;return fakeReader(...args);});
 try{assert.equal(service.annotate(input).imageStatus,'pending');service.annotate(input);await service.idle();const result=service.annotate(input);assert.equal(result.imageStatus,'ready');assert.equal(calls,2);assert.equal(result.image?.sourceUrl,input.pages[0]);assert.match(result.image!.url,/^\/api\/image\?id=[a-f0-9]{40}$/);assert.ok(!JSON.stringify(result).includes('cdn.example'));
 const id=new URL(result.image!.url,'http://localhost').searchParams.get('id')!;assert.equal((await storedImage(id))?.type,'image/png');
 const response=await GET(new Request('http://localhost/api/image?id='+id));assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'image/png');assert.match(response.headers.get('cache-control')!,/private/);assert.equal(response.headers.get('x-content-type-options'),'nosniff');assert.equal((await GET(new Request('http://localhost/api/image?id='+id,{headers:{'if-none-match':`"${id}"`}}))).status,304);
 const restarted=new RepresentativeImages(async()=>{throw Error('Cache should prevent requests');});try{assert.equal(restarted.annotate(input).imageStatus,'ready');}finally{await restarted.shutdown();}
 }finally{await service.shutdown();}
}));
test('changed source content recollects; deleted cache assets recover without returning a broken image',async()=>fixture(async()=>{
 let calls=0;const service=new RepresentativeImages(async(...args)=>{calls++;return fakeReader(...args);});try{service.annotate(input);await service.idle();service.annotate({...input,revision:'v2'});await service.idle();assert.equal(calls,4);
 rmSync(join(process.env.KACHI_DATA_DIR!,'representative-images'),{recursive:true,force:true});const next=service.annotate(input);assert.equal(next.image,null);assert.equal(next.imageStatus,'pending');await service.idle();assert.equal(service.annotate(input).imageStatus,'ready');}finally{await service.shutdown();}
}));
test('missing and failed images do not block prose and have bounded retry intervals',async()=>fixture(async()=>{
 let calls=0;const service=new RepresentativeImages(async url=>{calls++;return{bytes:Buffer.from('<article>No image</article>'),type:'text/html',url};});
 try{service.annotate(input);await service.idle();assert.deepEqual(service.annotate(input),{image:null,imageStatus:'missing'});assert.equal(calls,1);assert.deepEqual(service.annotate({...input,pages:['https://unknown.example/story']}),{image:null,imageStatus:'missing'});}finally{await service.shutdown();}
 const failed=new RepresentativeImages(async()=>{calls++;throw Error('Remote timeout');});try{failed.annotate({...input,revision:'failure'});await failed.idle();assert.equal(failed.annotate({...input,revision:'failure'}).imageStatus,'failed');const previous=calls;failed.annotate({...input,revision:'failure'});assert.equal(calls,previous);}finally{await failed.shutdown();}
}));
test('workers and duplicate pending requests are bounded; shutdown cancels active collection',async()=>fixture(async()=>{
 let active=0,peak=0;const service=new RepresentativeImages(async(_url,signal)=>{active++;peak=Math.max(peak,active);await new Promise<void>(resolve=>signal.addEventListener('abort',()=>{active--;resolve();},{once:true}));throw Error('aborted');});
 for(let i=0;i<10;i++)service.annotate({...input,revision:String(i)});assert.equal(peak,3);await service.shutdown();assert.equal(active,0);
}));
test('image serving rejects traversal, arbitrary proxy URLs, duplicate params and unknown IDs without fetching',async()=>fixture(async()=>{
 for(const query of ['id=../../etc/passwd','url=https://example.com/x','id='+'a'.repeat(40)+'&url=https://example.com/x','id='+'a'.repeat(40)+'&id='+'a'.repeat(40)])assert.equal((await GET(new Request('http://localhost/api/image?'+query))).status,400);
 assert.equal((await GET(new Request('http://localhost/api/image?id='+'a'.repeat(40)))).status,404);
 assert.equal(getSqlite().prepare("SELECT COUNT(*) AS n FROM github_cache WHERE key LIKE 'img:%'").get()?.n,0);
}));
