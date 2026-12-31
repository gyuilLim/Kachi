import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { closeLocalDatabase, getSqlite } from '../lib/pigeon/local-database.ts';
import { topicInput, writeTopic, listTopics, getTopic, deleteTopic } from '../lib/topics/store.ts';
import { parseTopicSource, topicSourceUrl } from '../lib/topics/sources.ts';
import { validateTopicBrief } from '../lib/topics/curation.ts';
import { TopicsService } from '../lib/topics/service.ts';
import { saveItem, getSaved } from '../lib/saved/store.ts';
import { validateSave } from '../lib/saved/validation.ts';
import { POST, GET, PATCH, DELETE } from '../app/api/topics/route.ts';
import { GET as getFeed } from '../app/api/topics/feed/route.ts';
import { ProcessFailure } from '../lib/research/process-error.ts';
import type { Topic, TopicEvidence, TopicInput } from '../lib/topics/types.ts';

const config: TopicInput = { name: 'Robotics', description: 'Product launches and practical research results.', keywords: ['robotics', 'humanoid'], sources: ['news', 'research', 'github'] };
const now = Date.parse('2026-12-31T12:00:00Z');
const source = (id = 'a'): TopicEvidence => ({ id, kind: 'research', title: 'A practical robotics experiment', url: 'https://arxiv.org/abs/2612.12345', publisher: 'arXiv', publishedAt: '2026-12-30T10:00:00Z', excerpt: 'An abstract describing a controlled experiment.', coverage: 'abstract' });
const answer = (id = 'a') => ({ items: [{ title: '로봇 실험 결과', summary: '연구진이 제어 실험 결과를 초록에 소개했어요.', why: '실용적인 로봇 제어 연구를 살펴볼 자료예요.', caveat: '초록 기준이며 논문 전체와 동료 심사는 확인하지 않았어요.', sourceIds: [id] }] });
async function fixture(work: () => void | Promise<void>) {
  const previous = process.env.KACHI_DATA_DIR, disabled = process.env.KACHI_DISABLE_BACKGROUND;
  const directory = mkdtempSync(join(tmpdir(), 'kachi-topics-')); process.env.KACHI_DATA_DIR = directory;
  try { await work(); } finally {
    closeLocalDatabase();
    if (previous === undefined) delete process.env.KACHI_DATA_DIR; else process.env.KACHI_DATA_DIR = previous;
    if (disabled === undefined) delete process.env.KACHI_DISABLE_BACKGROUND; else process.env.KACHI_DISABLE_BACKGROUND = disabled;
    rmSync(directory, { recursive: true, force: true });
  }
}
const request = (method: string, input?: unknown, id = '', origin = 'http://127.0.0.1:3000') => new Request('http://127.0.0.1:3000/api/topics' + (id ? '?id=' + id : ''), { method, headers: { 'Content-Type': 'application/json', origin }, ...(input === undefined ? {} : { body: JSON.stringify(input) }) });

test('topic definitions survive restart, enforce unique names and leave unrelated caches intact', () => fixture(() => {
  const topic = writeTopic(config); closeLocalDatabase(); assert.deepEqual(getTopic(topic.id), topic);
  assert.throws(() => writeTopic({ ...config, name: ' robotics ' }));
  assert.equal(listTopics().length, 1);
  getSqlite().prepare('INSERT INTO github_cache(key,data,updated_at) VALUES(?,?,?)').run('other-feed', '{}', topic.createdAt);
  const edited = writeTopic({ ...config, description: 'Updated focus' }, topic.id);
  assert.equal(edited.createdAt, topic.createdAt); assert.equal(edited.description, 'Updated focus');
  deleteTopic(topic.id); assert.equal(listTopics().length, 0); assert.ok(getSqlite().prepare('SELECT key FROM github_cache WHERE key=?').get('other-feed'));
}));
test('topic validation bounds source selection, query size and number of topics', () => fixture(() => {
  assert.throws(() => topicInput.parse({ ...config, keywords: Array(5).fill('word') }));
  assert.throws(() => topicInput.parse({ ...config, keywords: ['x'.repeat(61)] }));
  assert.throws(() => topicInput.parse({ ...config, sources: [] }));
  assert.throws(() => topicInput.parse({ ...config, sources: ['private-url'], command: 'run tools' }));
  for (let i = 0; i < 8; i++) writeTopic({ ...config, name: 'Topic ' + i });
  assert.throws(() => writeTopic({ ...config, name: 'Ninth topic' }));
}));
test('topic sources use fixed public endpoints and safely encode user keywords', () => fixture(() => {
  const topic = writeTopic({ ...config, keywords: ['robotics " OR private:secret', 'climate & energy'] });
  for (const kind of config.sources) {
    const url = new URL(topicSourceUrl(topic, kind, now));
    assert.ok(['news.google.com', 'export.arxiv.org', 'api.github.com'].includes(url.hostname)); assert.equal(url.protocol, 'https:');
    assert.ok(!url.username); assert.ok(url.search.includes('%26'));
  }
  assert.match(new URL(topicSourceUrl(topic, 'github', now)).searchParams.get('q')!, /pushed:>=2026-12-24/);
}));
test('headline, abstract and repository parsers retain honest evidence coverage and reject stale or foreign sources', () => {
  const news = '<rss><channel><item><title>Robot announced</title><link>https://news.google.com/rss/articles/one</link><pubDate>Wed, 30 Dec 2026 10:00:00 GMT</pubDate><source>Example Publisher</source><description>Invented article body must not be used</description></item></channel></rss>';
  const n = parseTopicSource('news', news, now); assert.equal(n.length, 1); assert.equal(n[0].coverage, 'headline'); assert.equal(n[0].excerpt, 'Robot announced'); assert.equal(n[0].publisher, 'Example Publisher');
  assert.deepEqual(parseTopicSource('news', news.replace('news.google.com', 'private.example'), now), []);
  assert.deepEqual(parseTopicSource('news', news.replace('30 Dec', '01 Dec'), now), []);
  assert.throws(() => parseTopicSource('news', '<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///private">]>' + news, now));
  const paper = '<feed><entry><id>http://arxiv.org/abs/2612.12345v1</id><title>Robot control</title><published>2026-12-30T01:00:00Z</published><summary>A controlled experiment.</summary></entry></feed>';
  const a = parseTopicSource('research', paper, now); assert.equal(a[0].coverage, 'abstract'); assert.equal(a[0].url, 'https://arxiv.org/abs/2612.12345v1');
  const g = parseTopicSource('github', JSON.stringify({ items: [{ full_name: 'example/robot', html_url: 'https://github.com/example/robot', description: 'Robot control tools', pushed_at: '2026-12-30T01:00:00Z' }] }), now);
  assert.equal(g[0].coverage, 'metadata'); assert.equal(g[0].excerpt, 'Robot control tools');
});
test('topic curation rejects invented citations and duplicate source use while deriving dates from evidence', () => fixture(() => {
  const topic = writeTopic(config), stories = validateTopicBrief(answer(), topic, [source()]);
  assert.equal(stories[0].topicId, topic.id); assert.equal(stories[0].publishedAt, source().publishedAt);
  assert.equal(stories[0].sources[0].url, source().url);
  assert.throws(() => validateTopicBrief(answer('unknown'), topic, [source()]));
  const duplicate = answer(); duplicate.items.push(duplicate.items[0]); assert.throws(() => validateTopicBrief(duplicate, topic, [source()]));
  assert.deepEqual(validateTopicBrief({ items: [] }, topic, [source()]), []);
}));
test('topic collection curates, persists on restart and preserves previous stories on model failure', () => fixture(async () => {
  delete process.env.KACHI_DISABLE_BACKGROUND;
  const topic = writeTopic({ ...config, sources: ['research'] }); let count = 0;
  const service = new TopicsService(async () => [source()], async (t, evidence) => { count++; return validateTopicBrief(answer(), t, evidence); });
  try { service.get(topic.id); await service.idle(); assert.equal(service.get(topic.id).items.length, 1); assert.equal(count, 1); }
  finally { await service.shutdown(); }
  closeLocalDatabase();
  const failing = new TopicsService(async () => [{ ...source(), excerpt: 'A changed abstract' }], async () => { throw new ProcessFailure('auth'); });
  try {
    assert.equal(failing.get(topic.id).items.length, 1);
    // A manual retry is throttled by last-attempt time, without clearing the saved briefing.
    const row = getSqlite().prepare('SELECT data FROM github_cache WHERE key=?').get('topics:feed:' + topic.id)!;
    const snapshot = JSON.parse(String(row.data)); snapshot.checkedAt = new Date(Date.now() - 900_001).toISOString();
    getSqlite().prepare('UPDATE github_cache SET data=? WHERE key=?').run(JSON.stringify(snapshot), 'topics:feed:' + topic.id);
    failing.get(topic.id, true); await failing.idle(); const feed = failing.get(topic.id);
    assert.equal(feed.error, 'auth'); assert.equal(feed.items.length, 1); assert.equal(feed.items[0].title, answer().items[0].title);
  } finally { await failing.shutdown(); }
}));
test('deleting or editing a topic during collection cannot resurrect obsolete stories', () => fixture(async () => {
  delete process.env.KACHI_DISABLE_BACKGROUND;
  const topic = writeTopic({ ...config, sources: ['research'] }); let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  const service = new TopicsService(async () => { await wait; return [source()]; }, async (t, evidence) => validateTopicBrief(answer(), t, evidence));
  try {
    service.get(topic.id); writeTopic({ ...config, name: 'New focus' }, topic.id); release(); await service.idle();
    assert.equal(getSqlite().prepare('SELECT key FROM github_cache WHERE key=?').get('topics:feed:' + topic.id), undefined);
    deleteTopic(topic.id); service.invalidate(topic.id); assert.throws(() => service.get(topic.id));
  } finally { release(); await service.shutdown(); }
}));
test('deleting a topic keeps independently saved stories and strips hidden source excerpts', () => fixture(() => {
  const topic = writeTopic(config), story = validateTopicBrief(answer(), topic, [source()])[0];
  const saved = saveItem(validateSave({ kind: 'topics', item: story })); deleteTopic(topic.id); closeLocalDatabase();
  const reopened = getSaved(saved.id); assert.equal(reopened?.kind, 'topics');
  if (reopened?.kind !== 'topics') throw new Error('Topic story missing');
  assert.equal(reopened.item.topicName, 'Robotics'); assert.equal(reopened.item.sources[0].excerpt, ''); assert.equal(reopened.item.sources[0].url, source().url);
}));
test('topic API supports create/edit/delete and rejects cross-origin changes, invalid input and missing ids', () => fixture(async () => {
  process.env.KACHI_DISABLE_BACKGROUND = '1';
  const create = await POST(request('POST', config)); assert.equal(create.status, 201);
  const { topic } = await create.json() as { topic: Topic };
  assert.equal((await GET(request('GET'))).status, 200);
  assert.equal((await PATCH(request('PATCH', { ...config, description: 'Changed' }, topic.id))).status, 200);
  assert.equal((await POST(request('POST', config, '', 'https://other.example'))).status, 403);
  assert.equal((await POST(request('POST', { ...config, sources: [] }))).status, 400);
  assert.equal((await getFeed(new Request('http://127.0.0.1:3000/api/topics/feed?id=' + topic.id))).status, 200);
  assert.equal((await DELETE(request('DELETE', undefined, topic.id, 'https://other.example'))).status, 403);
  assert.equal((await DELETE(request('DELETE', undefined, topic.id))).status, 200);
  assert.equal((await getFeed(new Request('http://127.0.0.1:3000/api/topics/feed?id=' + topic.id))).status, 404);
  assert.equal((await PATCH(request('PATCH', config, 'invalid'))).status, 400);
}));
