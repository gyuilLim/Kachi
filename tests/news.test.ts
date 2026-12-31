import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {getSqlite,closeLocalDatabase} from '../lib/pigeon/local-database.ts';
import {newsSources,parseNewsFeed,extractNewsBody,wireOrigin} from '../lib/news/sources.ts';
import {balanceNews,buildNewsEvents,NewsCurator,validateNewsBrief,validateNewsEvents,validateNewsSelection,type NewsBundle,type NewsRunners,type EventDraft} from '../lib/news/curation.ts';
import {NewsFeedService} from '../lib/news/feed.ts';
import {POST} from '../app/api/news/route.ts';
import type {NewsArticle,NewsArticleBrief,NewsEvent,NewsRegion} from '../lib/news/types.ts';
import {ProcessFailure} from '../lib/research/process-error.ts';
import {newsCurationMessage} from '../lib/news/status.ts';

const now=new Date();
const article=(id='a',region:NewsRegion='korea'):NewsArticle=>({id,source:region==='korea'?'yna':'bbc',sourceName:region==='korea'?'연합뉴스':'BBC World',publisher:region==='korea'?'연합뉴스':'BBC',origin:region==='korea'?'연합뉴스':'BBC',region,role:'report',title:'기준금리 변경 발표',url:region==='korea'?`https://www.yna.co.kr/view/${id}`:`https://www.bbc.com/news/articles/${id}`,publishedAt:now.toISOString(),excerpt:'중앙은행이 기준금리를 변경했다고 발표했어요. 추가 조치는 아직 정해지지 않았어요.',coverage:'feed',rank:1});
const brief=(item=article()):NewsArticleBrief=>({keep:true,title:'중앙은행 기준금리 변경 발표',summary:item.excerpt,context:'대출과 예금 금리에 영향을 줄 수 있다는 보도예요.',caveat:'추가 조치는 아직 정해지지 않았어요.',category:'economy',region:item.region,importance:2});
const bundle=(item=article()):NewsBundle=>({article:item,brief:brief(item)});
const draft=(items:NewsBundle[],previousId:string|null=null):EventDraft=>({articleIds:items.map(item=>item.article.id),previousId,title:'중앙은행 기준금리 변경 발표',region:items[0].brief.region,category:'economy',importance:2,summary:{text:items[0].brief.summary!,sourceIds:[items[0].article.id]},impact:{text:items[0].brief.context!,sourceIds:[items[0].article.id]},developments:null,differences:null,uncertainty:{text:'추가 조치는 아직 확정되지 않았어요.',sourceIds:[items[0].article.id]}});
const runners=(overrides:Partial<NewsRunners>={}):NewsRunners=>({select:async items=>items.filter(item=>item.role==='report').slice(0,24).map(item=>item.id),enrich:async items=>items,summarize:async items=>items.map(item=>({id:item.id,brief:brief(item)})),synthesize:async(items,previous)=>items.map(item=>draft([item],previous.find(event=>event.reports.some(report=>report.id===item.article.id))?.id||null)),...overrides});
async function fixture(work:()=>Promise<void>){const old=process.env.KACHI_DATA_DIR;const directory=mkdtempSync(join(tmpdir(),'pigeon-news-'));process.env.KACHI_DATA_DIR=directory;try{await work();}finally{closeLocalDatabase();if(old===undefined)delete process.env.KACHI_DATA_DIR;else process.env.KACHI_DATA_DIR=old;rmSync(directory,{recursive:true,force:true});}}

test('news RSS supports Korean dc:date, plain text and seven-day freshness',()=>{
  const raw='<rss xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><item><title>기준금리 변경</title><link>https://www.khan.co.kr/article/123/?utm_source=rss</link><description><![CDATA[<p>기준금리를 변경했어요.</p><script>evil()</script>]]></description><dc:date>2026-11-26T20:00:00+09:00</dc:date></item><item><title>[사설] 의견</title><link>https://www.khan.co.kr/article/124</link><dc:date>2026-11-26T20:00:00+09:00</dc:date></item><item><title>오래된 뉴스</title><link>https://www.khan.co.kr/article/125</link><dc:date>2026-10-01T20:00:00+09:00</dc:date></item></channel></rss>';
  const items=parseNewsFeed(newsSources[1],raw,Date.parse('2026-11-26T12:00:00Z'));
  assert.equal(items.length,1);assert.equal(items[0].publishedAt,'2026-11-26T11:00:00.000Z');assert.equal(items[0].excerpt,'기준금리를 변경했어요.');assert.equal(items[0].url,'https://www.khan.co.kr/article/123/');
});

test('Google headlines are discovery signals and cannot be selected as factual sources',()=>{
  const spec=newsSources.find(source=>source.id==='google-kr')!;
  const items=parseNewsFeed(spec,`<rss><channel><item><title>주요 뉴스 - 신문사</title><link>https://news.google.com/rss/articles/abc</link><source url="https://example.com">신문사</source><pubDate>${now.toISOString()}</pubDate><description>관련 보도</description></item></channel></rss>`);
  assert.equal(items[0].publisher,'신문사');assert.equal(items[0].role,'discovery');
  assert.throws(()=>validateNewsSelection([items[0].id],[...items,article()]));assert.throws(()=>validateNewsSelection(['unknown'],[article()]));assert.throws(()=>validateNewsSelection(['a','a'],[article()]));
});

test('foreign/private links, future dates and XML entities are rejected',()=>{
  assert.throws(()=>parseNewsFeed(newsSources[0],'<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///etc/passwd">]><rss/>'));
  assert.throws(()=>parseNewsFeed(newsSources[0],'<rss>'));
  const raw=`<rss><channel><item><title>외부 기사</title><link>https://evil.example/story</link><pubDate>${now.toISOString()}</pubDate></item><item><title>미래 기사</title><link>https://www.yna.co.kr/view/future</link><pubDate>${new Date(now.getTime()+86_400_000).toISOString()}</pubDate></item></channel></rss>`;
  assert.deepEqual(parseNewsFeed(newsSources[0],raw),[]);
});

test('wire origin and body extraction avoid treating identical agency reprints as independent',()=>{
  assert.equal(wireOrigin('신문A','Reuters'),'Reuters');assert.equal(wireOrigin('신문B','Reuters'),'Reuters');assert.equal(wireOrigin('신문C','Associated Press'),'AP');
  assert.equal(extractNewsBody('<article><header>공유 메뉴</header><p>사건이 발생했다고 발표했어요.</p><script>evil()</script><aside>광고</aside></article>','bbc'),'사건이 발생했다고 발표했어요.');
  assert.equal(extractNewsBody('<article>다른 구조</article>','google-world'),'');
});

test('Korean news validation rejects untranslated and incomplete briefs',()=>{
  assert.throws(()=>validateNewsBrief({...brief(),title:'English only'}));assert.throws(()=>validateNewsBrief({...brief(),summary:'中文内容'}));assert.throws(()=>validateNewsBrief({...brief(),context:null}));
  assert.equal(validateNewsBrief({...brief(),keep:false,title:null,summary:null,context:null,category:null,importance:0}).keep,false);
});

test('event synthesis requires exact article coverage and citations from that event',()=>{
  const a=bundle();const b=bundle(article('b','world'));
  assert.throws(()=>validateNewsEvents([{...draft([a]),summary:{text:'기사 요약이에요.',sourceIds:['invented']}}],[a],[]));
  assert.throws(()=>validateNewsEvents([draft([a])],[a,b],[]));assert.throws(()=>validateNewsEvents([draft([a]),draft([a])],[a],[]));
  assert.throws(()=>validateNewsEvents([{...draft([a]),previousId:'invented'}],[a],[]));
  const separate=[draft([a]),{...draft([b]),summary:{text:'다른 사건의 내용이에요.',sourceIds:['a']}}];assert.throws(()=>validateNewsEvents(separate,[a,b],[]));
});

test('new developments require a previous event and materially changed source content',()=>{
  const item=bundle();const old=buildNewsEvents([draft([item])],[item],[])[0];
  const proposed={...draft([item],old.id),developments:{text:'새로운 내용이라고 주장했어요.',sourceIds:['a']}};
  assert.equal(validateNewsEvents([proposed],[item],[old])[0].developments,null);
  const changed={...item,brief:{...item.brief,summary:'추가 조치가 확정됐다는 새 보도예요.'}};
  assert.ok(validateNewsEvents([{...proposed,developments:{text:'추가 조치가 확정됐다는 보도가 나왔어요.',sourceIds:['a']}}],[changed],[old])[0].developments);
  assert.equal(validateNewsEvents([{...proposed,previousId:null}],[changed],[old])[0].developments,null);
});

test('differences cannot be fabricated from two reprints of one wire origin',()=>{
  const a=bundle();const b=bundle({...article('b','world'),origin:'연합뉴스'});
  const event={...draft([a,b]),differences:{text:'두 보도의 설명 범위가 달라요.',sourceIds:['a','b']}};
  assert.equal(validateNewsEvents([event],[a,b],[])[0].differences,null);
  assert.ok(validateNewsEvents([event],[a,{...b,article:{...b.article,origin:'BBC'}}],[])[0].differences);
});

test('event selection balances Korea and world, excludes expired items and preserves event identity',()=>{
  const make=(id:string,region:NewsRegion):NewsEvent=>buildNewsEvents([draft([bundle(article(id,region))])],[bundle(article(id,region))],[])[0];
  const input=[...Array.from({length:10},(_,i)=>make('k'+i,'korea')),...Array.from({length:8},(_,i)=>make('w'+i,'world'))];
  const balanced=balanceNews(input);assert.equal(balanced.length,12);assert.equal(balanced.filter(item=>item.region==='korea').length,6);assert.equal(balanced.filter(item=>item.region==='world').length,6);
  assert.deepEqual(balanceNews([{...input[0],updatedAt:new Date(now.getTime()-8*86_400_000).toISOString()}]),[]);
  const old=make('original','korea');const next=bundle(article('new-report'));
  assert.equal(buildNewsEvents([draft([next],old.id)],[next],[old])[0].id,old.id);
});

test('news curation caches across restart, ignores rank-only changes and refreshes changed facts',async()=>fixture(async()=>{
  let summaries=0;let syntheses=0;
  const impl=runners({summarize:async items=>{summaries+=items.length;return items.map(item=>({id:item.id,brief:brief(item)}));},synthesize:async(items,previous)=>{syntheses++;return items.map(item=>draft([item],previous.find(event=>event.reports.some(report=>report.id===item.article.id))?.id||null));}});
  const curator=new NewsCurator(impl);
  try{
    const items=[article(),article('b','world')];curator.update(items);await curator.flush();assert.equal(curator.get().items.length,2);assert.equal(summaries,2);assert.equal(syntheses,1);
    closeLocalDatabase();assert.equal(curator.update(items).curating,false);
    const ordered=items.map(item=>({...item,rank:item.rank+1}));curator.update(ordered);await curator.flush();assert.equal(summaries,2);assert.equal(syntheses,1);
    const before=curator.get().items.find(item=>item.region==='korea')!.id;
    curator.update(ordered.map(item=>item.id==='a'?{...item,excerpt:'추가 조치를 시행하기로 했다는 새 보도가 나왔어요.'}:item));await curator.flush();assert.equal(summaries,3);assert.equal(syntheses,2);assert.equal(curator.get().items.find(item=>item.region==='korea')!.id,before);
  }finally{await curator.shutdown();}
}));

test('unknown citations retain the previous briefing and failures do not rerun on every page read',async()=>fixture(async()=>{
  let bad=false;let calls=0;
  const curator=new NewsCurator(runners({synthesize:async(items,previous)=>{calls++;return items.map(item=>({...draft([item],previous[0]?.id||null),summary:{text:item.brief.summary!,sourceIds:[bad?'unknown':item.article.id]}}));}}));
  try{
    curator.update([article()]);await curator.flush();const before=curator.get().items;
    bad=true;const changed=[{...article(),excerpt:'사건에 새로운 사실이 추가됐다는 보도예요.'}];curator.update(changed);await curator.flush();assert.equal(curator.get().curationFailed,true);assert.deepEqual(curator.get().items,before);
    assert.equal(curator.update(changed).curating,false);assert.equal(calls,2);
  }finally{await curator.shutdown();}
}));

test('AI-centered article decisions are excluded from general-news results',async()=>fixture(async()=>{
  const curator=new NewsCurator(runners({summarize:async items=>items.map(item=>({id:item.id,brief:item.id==='ai'?{...brief(item),keep:false,title:null,summary:null,context:null,category:null,importance:0}:brief(item)}))}));
  try{curator.update([article(),article('ai')]);await curator.flush();assert.equal(curator.get().items.length,1);assert.ok(!curator.get().items[0].reports.some(report=>report.id==='ai'));}finally{await curator.shutdown();}
}));

test('source collection shares requests, keeps old data on failure and stores news independently',async()=>fixture(async()=>{
  let calls=0;let fail=false;const curator=new NewsCurator(runners());
  const service=new NewsFeedService(async()=>{calls++;if(fail)throw new Error('private error');return[article()];},curator,[newsSources[0]]);
  try{
    await Promise.all([service.collect(),service.collect()]);assert.equal(calls,1);await curator.flush();assert.equal(service.get().items.length,1);
    service.get(true);assert.equal(calls,1);closeLocalDatabase();assert.equal(service.get().items.length,1);
    fail=true;await service.collect();const old=service.get();assert.equal(old.sources[0].status,'stale');assert.equal(old.items.length,1);assert.ok(!JSON.stringify(old).includes('private error'));
    assert.ok(getSqlite().prepare('SELECT data FROM github_cache WHERE key=?').get('news:view:v1'));assert.equal(getSqlite().prepare('SELECT data FROM github_cache WHERE key=?').get('issues:view:v1'),undefined);
  }finally{await service.shutdown();}
}));

test('News Briefing refresh rejects cross-origin instructions and arbitrary source URLs',async()=>{
  const request=(data:unknown,origin?:string)=>new Request('http://127.0.0.1:8914/api/news',{method:'POST',headers:origin?{origin}:{},body:JSON.stringify(data)});
  assert.equal((await POST(request({},'https://evil.example'))).status,403);assert.equal((await POST(request({url:'https://evil.example'}))).status,400);
});

test('authentication failure keeps valid news, reports the cause and manual retry bypasses the failure cooldown',async()=>fixture(async()=>{
 let fail=false;let calls=0;const curator=new NewsCurator(runners({select:async items=>{calls++;if(fail)throw new ProcessFailure('auth');return items.map(x=>x.id);}}));
 try{curator.update([article()]);await curator.flush();const before=curator.get();fail=true;const changed=[{...article(),excerpt:'새로운 조치가 발표됐어요.'}];curator.update(changed);await curator.flush();
  const failed=curator.get();assert.equal(failed.curationError?.code,'auth');assert.equal(failed.curationError?.phase,'selecting');assert.deepEqual(failed.items,before.items);assert.equal(failed.curatedAt,before.curatedAt);assert.equal(curator.update(changed).curating,false);
  fail=false;assert.equal(curator.update(changed,true).curating,true);await curator.flush();assert.equal(curator.get().curationFailed,false);assert.equal(curator.get().curationError,null);assert.equal(calls,3);
 }finally{await curator.shutdown();}
}));
test('expired news is not presented as fresh during auth failure and public status excludes raw diagnostics',async()=>fixture(async()=>{
 const curator=new NewsCurator(runners({select:async()=>{throw new ProcessFailure('auth');}}));
 try{const old=buildNewsEvents([draft([bundle()])],[bundle()],[])[0];getSqlite().prepare('INSERT INTO github_cache(key,data,updated_at) VALUES(?,?,?)').run('news:view:v1',JSON.stringify({inputHash:'old',contentHash:'old',items:[{...old,updatedAt:new Date(Date.now()-8*86400000).toISOString()}],curatedAt:'2026-12-01T00:00:00Z',summaryFailed:0}),new Date().toISOString());curator.update([article()]);await curator.flush();assert.equal(curator.get().items.length,0);assert.equal(curator.get().curationError?.code,'auth');assert.ok(!JSON.stringify(curator.get()).includes('reason'));assert.equal(curator.get().curatedAt,'2026-12-01T00:00:00Z');}finally{await curator.shutdown();}
}));
test('auth failure in summary stage stops later batches and does not poison article caches',async()=>fixture(async()=>{
 let calls=0;const curator=new NewsCurator(runners({summarize:async()=>{calls++;throw new ProcessFailure('auth');}}));
 try{curator.update(Array.from({length:16},(_,i)=>article(String(i))));await curator.flush();assert.equal(calls,1);assert.equal(curator.get().curationError?.phase,'summarizing');assert.equal(curator.get().curationError?.code,'auth');assert.equal(getSqlite().prepare("SELECT COUNT(*) AS n FROM github_cache WHERE key LIKE 'news:brief:v1:%'").get()?.n,0);}finally{await curator.shutdown();}
}));
test('manual retry resumes curation while the source refresh is still in its one-minute cooldown',async()=>fixture(async()=>{
 let fail=true;let fetches=0;const curator=new NewsCurator(runners({select:async items=>{if(fail)throw new ProcessFailure('auth');return items.map(x=>x.id);}}));const service=new NewsFeedService(async()=>{fetches++;return[article()];},curator,[newsSources[0]]);
 try{await service.collect();await curator.flush();assert.equal(service.get().curationError?.code,'auth');fail=false;service.get(true);await curator.flush();assert.equal(fetches,1);assert.equal(service.get().items.length,1);assert.equal(service.get().curationError,null);}finally{await service.shutdown();}
}));
test('news status describes authentication, limits and validation failures with recovery actions',()=>{
 assert.match(newsCurationMessage('auth'),/Codex.*인증/);assert.match(newsCurationMessage('rate-limit'),/사용 한도/);assert.match(newsCurationMessage('timeout'),/재시도/);assert.match(newsCurationMessage('validation'),/출처/);assert.match(newsCurationMessage(undefined),/다시 확인/);
});
