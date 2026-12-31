import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fetchReadme,parseReadme,readmeSections,validRepo,type ReadmeDocument} from '../lib/github/readme.ts';
import {GithubReadmeBriefs,validateReadmeBrief,type ReadmeBrief} from '../lib/github/readme-briefs.ts';
import {getSqlite,closeLocalDatabase} from '../lib/pigeon/local-database.ts';
import {parseTrending} from '../lib/github/parser.ts';
import type {GithubFeed} from '../lib/github/types.ts';

const markdown='# Example\nA command line application that reads local documents and produces searchable reports. It stores user settings without training a model.\n\n## Features\nSearch uploaded documents. Generate a report. Schedule recurring report tasks.\n\n## Installation\nPython 3.12 and a model provider API key are required. Linux and macOS are supported.\n\n## Usage\nChoose a provider, select a document folder and request a report.\n\n## Limitations\nOnly text documents are supported. Browser access is not included.';
const metadata=(md=markdown)=>({html_url:'https://github.com/example/tool/blob/main/README.md',sha:'a'.repeat(40),encoding:'base64',content:Buffer.from(md).toString('base64')});
const doc=()=>parseReadme('example/tool',metadata());
const feed=(description='The agent that grows with you'):GithubFeed=>({period:'daily',fetchedAt:new Date().toISOString(),sourceUrl:'https://github.com/trending',projects:parseTrending(`<article class="Box-row"><h2><a href="/example/tool">tool</a></h2><p>${description}</p></article>`),stale:false,warning:null});
const brief=(d=doc()):ReadmeBrief=>{const claim=(text:string)=>({text,sourceIds:[d.sections[0].id]});return{sufficient:true,shortText:'문서에서 필요한 내용을 검색하고 보고서를 만드는 명령줄 도구예요.',overview:claim('로컬 문서에서 필요한 내용을 검색하고 보고서를 만드는 명령줄 프로그램이에요. 사용자가 문서 폴더와 사용할 언어 모델을 지정하면 문서를 읽고 검색 결과를 바탕으로 보고서를 작성해요. 사용자 설정을 저장하며 모델 자체를 다시 학습하는 기능과는 구분돼요. 반복 보고서 작업을 예약하는 데도 쓸 수 있어요.'),useCase:claim('여러 문서에서 필요한 내용을 찾아 주기적으로 보고서를 만드는 사람이 사용할 수 있어요.'),features:[claim('업로드한 문서에서 필요한 내용을 검색해요.'),claim('검색한 문서를 바탕으로 보고서를 만들어요.')],workflow:claim('모델 제공자를 선택하고 문서 폴더를 지정한 뒤 보고서 작성을 요청해요.'),examples:[claim('예를 들어 프로젝트 문서에서 변경 내용을 모아 보고서를 작성할 수 있어요.')],requirements:[claim('Python 3.12와 모델 제공자의 API 키가 필요해요.')],caveats:[claim('텍스트 문서만 지원하고 브라우저 접근 기능은 제공하지 않아요.')]};};
async function fixture(work:()=>Promise<void>){const old=process.env.KACHI_DATA_DIR;const path=mkdtempSync(join(tmpdir(),'pigeon-readme-'));process.env.KACHI_DATA_DIR=path;try{await work();}finally{closeLocalDatabase();if(old===undefined)delete process.env.KACHI_DATA_DIR;else process.env.KACHI_DATA_DIR=old;rmSync(path,{recursive:true,force:true});}}
const expireSource=()=>{const db=getSqlite();const row=db.prepare('SELECT data FROM github_cache WHERE key=?').get('github:readme:source:v1:example/tool')!;const snapshot=JSON.parse(String(row.data));snapshot.attemptedAt=Date.now()-4_000_000;db.prepare('UPDATE github_cache SET data=? WHERE key=?').run(JSON.stringify(snapshot),'github:readme:source:v1:example/tool');};

test('README fetch validates repository identity, source URLs, encoding and size without following document links',async()=>{
 for(const repo of ['../private','o/..','https://github.com/o/r','o/r?path=x','o/r/x'])assert.equal(validRepo(repo),false);
 for(const data of [{...metadata(),html_url:'https://evil.example/README.md'},{...metadata(),html_url:'https://github.com/other/tool/blob/main/README.md'},{...metadata(),sha:'bad'},{...metadata(),encoding:'none'},{...metadata(),content:'not base64!'}])assert.throws(()=>parseReadme('example/tool',data));
 assert.throws(()=>parseReadme('example/tool',metadata('x'.repeat(600001))));
 const result=await fetchReadme('example/tool',new AbortController().signal,async(url,_signal,limit,hosts,accept)=>{assert.equal(url,'https://api.github.com/repos/example/tool/readme');assert.equal(limit,1200000);assert.deepEqual([...hosts!],['api.github.com']);assert.equal(accept,'application/vnd.github+json');return{bytes:Buffer.from(JSON.stringify(metadata())),type:'application/json',url};});assert.equal(result.sha,'a'.repeat(40));
});
test('README selection keeps real headings and requirements, removes executable HTML and bounds partial excerpts',()=>{
 const d=doc();assert.ok(d.sections.some(s=>s.title==='Installation'&&s.text.includes('Python 3.12')));assert.ok(d.sections.some(s=>s.url.endsWith('#usage')));assert.equal(d.truncated,false);
 const parsed=readmeSections('# Overview\n'+('Long text '.repeat(7000))+'\n## Installation\nRequires a GPU and a private API key.\n## Contributors\nNames should not become project features.\n<script>secret()</script>','https://github.com/o/r/blob/main/README.md');assert.equal(parsed.truncated,true);assert.ok(parsed.sections.reduce((n,s)=>n+s.text.length,0)<=24000);assert.ok(!JSON.stringify(parsed.sections).includes('secret()'));assert.ok(parsed.sections.some(s=>s.title==='Installation'));
});
test('fenced code does not create false README source headings and duplicate headings have distinct anchors',()=>{
 const parsed=readmeSections('# Usage\nSome explanation about using this tool.\n```bash\n# This is a shell comment, not a document heading\necho test\n```\n## Setup\nChoose the runtime and create your settings.\n## Setup\nConfigure a provider and finish setup.','https://github.com/o/r/blob/main/README.md');assert.ok(!parsed.sections.some(s=>s.title.includes('shell comment')));assert.ok(parsed.sections.some(s=>s.url.endsWith('#setup-1')));
});
test('README briefs reject slogans, untranslated text, unknown or duplicate evidence IDs',()=>{
 const d=doc(),b=brief(d);assert.equal(validateReadmeBrief(b,d).sufficient,true);
 assert.throws(()=>validateReadmeBrief({...b,overview:{...b.overview!,text:'당신과 함께 성장하는 에이전트.'}},d));assert.throws(()=>validateReadmeBrief({...b,features:[b.features[0]]},d));assert.throws(()=>validateReadmeBrief({...b,workflow:{text:'English only',sourceIds:['r0']}},d));assert.throws(()=>validateReadmeBrief({...b,useCase:{text:'문서 분석에 사용할 수 있어요.',sourceIds:['unknown']}},d));assert.throws(()=>validateReadmeBrief({...b,overview:{...b.overview!,sourceIds:['r0','r0']}},d));
});
test('new projects receive full README explanations, citations and concise previews across periods and restarts',async()=>fixture(async()=>{
 let fetches=0,runs=0;const service=new GithubReadmeBriefs(async()=>{fetches++;return doc();},async(_project,d)=>{runs++;return brief(d);});
 try{const source=feed();assert.equal(service.annotate(source).readmePending,1);service.annotate({...source,period:'weekly'});await service.idle();const f=service.annotate(source);assert.equal(fetches,1);assert.equal(runs,1);assert.equal(f.projects[0].summary.kind,'readme');assert.ok(f.projects[0].summary.text.length>100);assert.equal(f.projects[0].summary.points.length,2);assert.equal(f.projects[0].summary.readme?.requirements.length,1);assert.equal(f.projects[0].summary.readme?.sources[0].text,'');assert.equal(f.fetchedAt,source.fetchedAt);assert.equal(f.projects[0].rank,source.projects[0].rank);closeLocalDatabase();assert.equal(service.annotate(source).readmePending,0);assert.equal(service.annotate(source).projects[0].summary.shortText,brief().shortText);}finally{await service.shutdown();}
}));
test('changed README content invalidates the brief even when the project tagline is unchanged',async()=>fixture(async()=>{
 let document=doc(),runs=0;const service=new GithubReadmeBriefs(async()=>document,async(_p,d)=>{runs++;return brief(d);});try{service.annotate(feed());await service.idle();expireSource();document={...doc(),sha:'b'.repeat(40)};assert.equal(service.annotate(feed()).projects[0].summary.readmeStatus,'pending');await service.idle();assert.equal(runs,2);assert.equal(service.annotate(feed()).projects[0].summary.readme?.sha,'b'.repeat(40));expireSource();service.annotate(feed());await service.idle();assert.equal(runs,2);}finally{await service.shutdown();}
}));
test('changed project identity never displays an old explanation; latest source failures preserve a consistent previous brief',async()=>fixture(async()=>{
 let fail=false;const service=new GithubReadmeBriefs(async()=>{if(fail)throw Error('private diagnostic');return doc();},async(_p,d)=>brief(d));try{service.annotate(feed());await service.idle();const old=service.annotate(feed());fail=true;expireSource();service.annotate(feed());await service.idle();const retained=service.annotate(feed());assert.equal(retained.projects[0].summary.readmeStatus,'failed');assert.equal(retained.projects[0].summary.text,old.projects[0].summary.text);assert.ok(!JSON.stringify(retained).includes('private diagnostic'));const changed=service.annotate(feed('An unrelated new project description'));assert.notEqual(changed.projects[0].summary.kind,'readme');}finally{await service.shutdown();}
}));
test('failed summaries retain article text, do not retry on every poll and can recover after a manual cooldown',async()=>fixture(async()=>{
 let runs=0,fail=true;const service=new GithubReadmeBriefs(async()=>doc(),async(_p,d)=>{runs++;if(fail)throw Error('temporary');return brief(d);});try{service.annotate(feed());await service.idle();assert.equal(service.annotate(feed()).readmeFailed,1);service.annotate(feed());assert.equal(runs,1);fail=false;getSqlite().prepare("UPDATE github_cache SET data=? WHERE key='github:readme:error:v1:example/tool'").run(JSON.stringify({at:Date.now()-61000,kind:'summary'}));assert.equal(service.annotate(feed(),true).readmePending,1);await service.idle();assert.equal(service.annotate(feed()).projects[0].summary.kind,'readme');}finally{await service.shutdown();}
}));
test('thin READMEs are explicitly marked insufficient instead of inventing capabilities',async()=>fixture(async()=>{
 let runs=0;const service=new GithubReadmeBriefs(async()=>parseReadme('example/tool',metadata('# Tool\nThe agent that grows with you.')),async(_p,d)=>{runs++;return brief(d);});try{service.annotate(feed());await service.idle();const result=service.annotate(feed());assert.equal(result.projects[0].summary.readmeStatus,'insufficient');assert.equal(result.projects[0].summary.kind,'source');assert.equal(runs,0);}finally{await service.shutdown();}
}));
test('shutdown aborts in-flight README work without replacing completed summaries',async()=>fixture(async()=>{
 let aborted=false;const service=new GithubReadmeBriefs(async()=>doc(),async(_p,_d,signal)=>{await new Promise<void>(resolve=>signal.addEventListener('abort',()=>{aborted=true;resolve();},{once:true}));throw Error('cancelled');});service.annotate(feed());await new Promise(resolve=>setImmediate(resolve));await service.shutdown();assert.equal(aborted,true);assert.equal(getSqlite().prepare("SELECT data FROM github_cache WHERE key='github:readme:view:v1:example/tool'").get(),undefined);
}));
