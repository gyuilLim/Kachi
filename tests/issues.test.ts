import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { canonicalIssueUrl, extractArticle, fetchIssueSource, issueSources, parseIssueFeed } from '../lib/issues/sources.ts';
import { buildIssues, IssueCurator, validateIssueBrief, validateIssueGroups, type CuratedArticle, type IssueRunners } from '../lib/issues/curation.ts';
import { IssueFeedService } from '../lib/issues/feed.ts';
import { getSqlite, closeLocalDatabase } from '../lib/pigeon/local-database.ts';
import { POST } from '../app/api/issues/route.ts';
import type { ArticleBrief, IssueArticle } from '../lib/issues/types.ts';

const now = new Date();
const article = (id = 'a', source: IssueArticle['source'] = 'aitimes'): IssueArticle => ({ id, source, sourceName: source, title: 'AI 수능 만점 실험', url: source === 'aitimes' ? `https://www.aitimes.com/news/articleView.html?idxno=${id}` : `https://the-decoder.com/${id}/`, publishedAt: now.toISOString(), excerpt: 'AI가 수능 시험에서 만점을 받았다고 연구자가 발표했다. 검색 도구는 사용하지 않았다.', coverage: 'article' });
const brief = (summary = 'AI가 수능 시험에서 만점을 받았다는 실험 결과가 공개됐어요.'): ArticleBrief => ({ decision: 'issue', title: 'AI 수능 만점 실험 공개', summary, talkingPoint: '검색 없이 문제를 푼 방식과 재현 가능성이 대화할 만한 부분이에요.', caveat: '시험 과목과 반복 횟수는 원문에서 확인해야 해요.', category: 'performance', interest: 3 });
const excluded = (decision: 'skip' | 'model-release'): ArticleBrief => ({ decision, title: null, summary: null, talkingPoint: null, caveat: null, category: null, interest: 0 });
async function fixture(work: () => Promise<void>) {
  const previous = process.env.KACHI_DATA_DIR; const directory = mkdtempSync(join(tmpdir(), 'pigeon-issues-test-')); process.env.KACHI_DATA_DIR = directory;
  try { await work(); } finally { closeLocalDatabase(); if (previous === undefined) delete process.env.KACHI_DATA_DIR; else process.env.KACHI_DATA_DIR = previous; rmSync(directory, { recursive: true, force: true }); }
}
const runners = (options: Partial<IssueRunners> = {}): IssueRunners => ({ summarize: async articles => articles.map(item => ({ id: item.id, brief: brief() })), group: async articles => articles.map(item => [item.article.id]), ...options });

test('RSS normalizes Korean timestamps, strips markup and rejects old/future/non-AI candidates', () => {
  const xml = '<rss><channel><item><title>AI 수능 만점 실험</title><link>https://www.aitimes.com/news/articleView.html?idxno=1&amp;utm_source=test</link><description><![CDATA[<p>AI 시험 <strong>만점</strong></p><script>evil()</script>]]></description><pubDate>2026-11-20 14:30:00</pubDate></item><item><title>새 동네 축제</title><link>https://www.aitimes.com/news/articleView.html?idxno=2</link><description>지역 축제 이야기</description><pubDate>2026-11-20 13:00:00</pubDate></item><item><title>AI 옛날 기록</title><link>https://www.aitimes.com/news/articleView.html?idxno=3</link><pubDate>2026-10-01 14:00:00</pubDate></item><item><title>AI 미래 기사</title><link>https://www.aitimes.com/news/articleView.html?idxno=4</link><pubDate>2026-12-01 14:00:00</pubDate></item></channel></rss>';
  const entries = parseIssueFeed(issueSources[0], xml, Date.parse('2026-11-20T07:00:00Z'));
  assert.equal(entries.length, 1); assert.equal(entries[0].publishedAt, '2026-11-20T05:30:00.000Z'); assert.equal(entries[0].excerpt, 'AI 시험 만점'); assert.equal(entries[0].url, 'https://www.aitimes.com/news/articleView.html?idxno=1');
  assert.equal(entries[0].coverage, 'feed');
});

test('GeekNews Atom links remain community links and duplicate tracking URLs collapse', () => {
  const entry = (tracking: string) => `<entry><title>AI 에이전트 실험</title><link rel="alternate" href="https://news.hada.io/topic?id=12${tracking}"/><published>${now.toISOString()}</published><content type="html">&lt;p&gt;검색 없이 작업한 AI 결과&lt;/p&gt;</content></entry>`;
  const entries = parseIssueFeed(issueSources[2], `<feed xmlns="http://www.w3.org/2005/Atom">${entry('&amp;utm_source=rss')}${entry('')}</feed>`);
  assert.equal(entries.length, 1); assert.equal(entries[0].url, 'https://news.hada.io/topic?id=12'); assert.equal(entries[0].excerpt, '검색 없이 작업한 AI 결과');
});

test('untrusted feed URLs, external redirects and XML entities never become arbitrary network requests', async () => {
  for (const url of ['http://example.com','https://127.0.0.1/x','https://[::1]/','https://user:pass@example.com','https://example.local/','https://example.com:444/']) assert.equal(canonicalIssueUrl(url), null);
  assert.throws(() => parseIssueFeed(issueSources[0], '<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///etc/passwd">]><rss/>'));
  assert.throws(() => parseIssueFeed(issueSources[0], '<rss>'));
  const fetcher = globalThis.fetch; let calls = 0;
  globalThis.fetch = (async () => { calls++; return new Response(null, { status: 302, headers: { location: 'https://127.0.0.1/secret' } }); }) as typeof fetch;
  try { await assert.rejects(fetchIssueSource(issueSources[0], new AbortController().signal)); assert.equal(calls, 1); }
  finally { globalThis.fetch = fetcher; }
});

test('article extraction only uses the intended body and never executes source scripts', () => {
  const raw = '<html><nav>AI navigation text</nav><div id="article-view-content-div"><p>AI 실험 결과를 확인했어요.</p><script>untrusted()</script><footer>광고</footer></div></html>';
  assert.equal(extractArticle(raw, 'aitimes'), 'AI 실험 결과를 확인했어요.');
  assert.equal(extractArticle('<article>unsupported page</article>', 'decoder'), '');
});

test('restricted article pages retain the labeled RSS excerpt instead of dropping the source', async () => fixture(async () => {
  const fetcher = globalThis.fetch; let calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    return calls === 1 ? new Response(`<rss><channel><item><title>AI 수능 시험 실험</title><link>https://www.aitimes.com/news/articleView.html?idxno=55</link><description>AI 시험 결과를 공개했어요.</description><pubDate>${now.toISOString()}</pubDate></item></channel></rss>`) : new Response('restricted', { status: 403 });
  }) as typeof fetch;
  try { const items = await fetchIssueSource(issueSources[0], new AbortController().signal); assert.equal(items.length, 1); assert.equal(items[0].coverage, 'feed'); assert.equal(items[0].excerpt, 'AI 시험 결과를 공개했어요.'); }
  finally { globalThis.fetch = fetcher; }
}));

test('issue brief validation requires Korean substantive content instead of raw English or incomplete claims', () => {
  assert.throws(() => validateIssueBrief({ ...brief(), title: 'An AI experiment' }));
  assert.throws(() => validateIssueBrief({ ...brief(), summary: '中文解释' }));
  assert.throws(() => validateIssueBrief({ ...brief(), talkingPoint: null }));
  assert.deepEqual(validateIssueBrief(excluded('model-release')), excluded('model-release'));
});

test('event grouping preserves source-specific conditions and stable selection ids as coverage grows', () => {
  const a: CuratedArticle = { article: article('b'), brief: brief() }; const b: CuratedArticle = { article: article('a','decoder'), brief: { ...brief(), caveat: '이 보도는 일부 과목만 다뤄요.' } };
  const before = buildIssues([['b']], [a]); const after = buildIssues([['b','a']], [a,b], before);
  assert.equal(after.length, 1); assert.equal(after[0].id, before[0].id); assert.equal(after[0].reports.length, 2); assert.equal(after[0].caveats.length, 2);
  assert.equal(after[0].reports[0].originalTitle, a.article.title);
  assert.throws(() => validateIssueGroups([['b','invented']], [a,b])); assert.throws(() => validateIssueGroups([['b','b']], [a,b])); assert.throws(() => validateIssueGroups([['b']], [a,b]));
});

test('curation caches unchanged articles across restart, excludes model releases and updates only changed text', async () => fixture(async () => {
  let summarized = 0; let grouped = 0;
  const curator = new IssueCurator(runners({ summarize: async articles => { summarized += articles.length; return articles.map(item => ({ id: item.id, brief: item.id === 'release' ? excluded('model-release') : item.id === 'ad' ? excluded('skip') : brief(item.excerpt) })); }, group: async articles => { grouped++; return articles.map(item => [item.article.id]); } }));
  try {
    const input = [article(), article('second'), article('release'), article('ad')];
    assert.equal(curator.update(input).summaryPending, 4); await curator.flush();
    assert.equal(curator.get().items.length, 2); assert.equal(summarized, 4); assert.equal(grouped, 1);
    closeLocalDatabase(); curator.update(input); await curator.flush(); assert.equal(summarized, 4); assert.equal(grouped, 1);
    const oldId = curator.get().items.find(item => item.reports.some(report => report.id === 'a'))!.id;
    const changed = input.map(item => item.id === 'a' ? { ...item, excerpt: 'AI 실험 조건이 바뀌었고 새로운 반복 결과가 추가됐어요.' } : item);
    curator.update(changed); await curator.flush();
    assert.equal(summarized, 5); assert.equal(curator.get().items.find(item => item.reports.some(report => report.id === 'a'))!.id, oldId);
    assert.match(curator.get().items.find(item => item.id === oldId)!.summary, /조건이 바뀌었/);
    const groupingBeforeDateCorrection = grouped;
    curator.update(changed.map(item => item.id === 'a' ? { ...item, publishedAt: new Date(now.getTime() - 86_400_000).toISOString() } : item)); await curator.flush();
    assert.equal(grouped, groupingBeforeDateCorrection + 1); assert.equal(summarized, 6);
  } finally { await curator.shutdown(); }
}));

test('malformed grouping retains the prior briefing and is not retried on every page request', async () => fixture(async () => {
  let bad = false; let groupingCalls = 0;
  const curator = new IssueCurator(runners({ group: async articles => { groupingCalls++; return bad ? [['invented']] : articles.map(item => [item.article.id]); } }));
  try {
    curator.update([article(),article('second')]); await curator.flush(); const previous = curator.get().items;
    bad = true; curator.update([article(),article('second'),article('third')]); await curator.flush();
    assert.deepEqual(curator.get().items, previous); assert.equal(curator.get().groupingFailed, true);
    curator.update([article(),article('second'),article('third')]); assert.equal(curator.get().curating, false); assert.equal(groupingCalls, 2);
  } finally { await curator.shutdown(); }
}));

test('source collection shares work, persists, rejects refresh spam and retains previous articles on failure', async () => fixture(async () => {
  let calls = 0; let fail = false;
  const curator = new IssueCurator(runners());
  const service = new IssueFeedService(async () => { calls++; if (fail) throw new Error('private provider response'); return [article()]; }, curator, [issueSources[0]]);
  try {
    await Promise.all([service.collect(),service.collect()]); assert.equal(calls, 1); await curator.flush();
    assert.equal(service.get().items.length, 1); closeLocalDatabase(); assert.equal(service.get().items.length, 1);
    service.get(true); assert.equal(calls, 1);
    fail = true; await service.collect(); const stale = service.get();
    assert.equal(stale.sources[0].status, 'stale'); assert.equal(stale.items.length, 1); assert.ok(!JSON.stringify(stale).includes('private provider response'));
    assert.ok(getSqlite().prepare('SELECT data FROM github_cache WHERE key=?').get('issues:source:aitimes'));
  } finally { await service.shutdown(); }
}));

test('source-only summary failures remain explicit with a retry cooldown', async () => fixture(async () => {
  let calls = 0;
  const curator = new IssueCurator(runners({ summarize: async () => { calls++; throw new Error('offline'); } }));
  try {
    curator.update([article()]); await curator.flush(); assert.equal(curator.get().summaryFailed, 1); assert.equal(curator.get().items.length, 0);
    assert.equal(curator.update([article()]).curating, false); await curator.flush(); assert.equal(calls, 1);
  } finally { await curator.shutdown(); }
}));

test('AI Briefing refresh rejects cross-origin requests and arbitrary source URLs', async () => {
  const request = (body: unknown, origin?: string) => new Request('http://127.0.0.1:8914/api/issues', { method: 'POST', headers: origin ? { origin } : {}, body: JSON.stringify(body) });
  assert.equal((await POST(request({}, 'https://evil.example'))).status, 403);
  assert.equal((await POST(request({ url: 'https://evil.example' }))).status, 400);
});
