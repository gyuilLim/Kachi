import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { closeLocalDatabase, getSqlite } from '../lib/pigeon/local-database.ts';
import { getSaved, listSaved, removeSaved, saveItem } from '../lib/saved/store.ts';
import { savedId, snapshotInput, type SaveInput } from '../lib/saved/types.ts';
import { SAVED_BODY_LIMIT, validateSave } from '../lib/saved/validation.ts';
import { GET, POST, DELETE } from '../app/api/saved/route.ts';

const now = '2026-12-31T01:00:00.000Z', url = 'https://example.com/source';
const project = (): SaveInput & { kind: 'github' } => ({ kind: 'github', period: 'daily', item: { fullName: 'Owner/Project', name: 'Project', owner: 'Owner', url: 'https://github.com/Owner/Project', rank: 1, description: 'Original introduction', language: 'TypeScript', stars: 100, forks: 2, starsGained: 10, summary: { text: '이 프로젝트는 문서를 읽고 근거와 함께 내용을 정리하는 도구예요.', useCase: '관심 자료를 정리할 때 써요.', points: ['출처를 확인할 수 있어요.'], kind: 'reviewed', reviewedAt: now, sourceUrl: url }, emphasis: { status: 'completed', texts: [{ text: '관심 자료를 정리할 때 써요.', phrases: ['관심 자료'] }] } } });
const samples = (): SaveInput[] => [project(),
  { kind: 'models', item: { id: 'model1', name: 'Example Model', maker: 'Example', evidence: [{ id: 'm1', source: 'openai', kind: 'announcement', title: '공식 발표', url, date: now, dateLabel: '발표일', excerpt: '보관할 필요 없는 원문 발췌' }], task: null, context: 128000, inputPrice: null, outputPrice: null, license: null, apiUrl: null, weightsUrl: null, firstSeenAt: now, brief: { summary: '문서를 처리하는 모델이에요.', useCase: '문서 요약에 사용해요.', changes: null, caveat: null, sourceIds: ['m1'] }, briefingStatus: 'completed' } },
  { kind: 'issues', item: { id: 'issue1', title: 'AI 실험 결과', summary: '연구진이 실험 결과를 발표했어요.', talkingPoint: '실제 평가 조건을 확인해요.', caveats: ['추가 검증이 필요해요.'], category: 'experiment', publishedAt: now, updatedAt: now, reports: [{ id: 'i1', source: 'aitimes', sourceName: 'AI타임스', title: '실험 결과 발표', originalTitle: 'Original title', url, publishedAt: now, summary: '실험을 발표했어요.', caveat: null, coverage: 'feed' }] } },
  { kind: 'news', item: { id: 'news1', title: '주요 뉴스', region: 'korea', category: 'society', importance: 3, summary: { text: '새 정책이 발표됐어요.', sourceIds: ['n1'] }, impact: { text: '일상에 영향을 줄 수 있어요.', sourceIds: ['n1'] }, developments: null, differences: null, uncertainty: null, publishedAt: now, updatedAt: now, reports: [{ id: 'n1', sourceName: '연합뉴스', publisher: '연합뉴스', origin: '연합뉴스', title: '정책 발표', originalTitle: '정책 발표', url, publishedAt: now, summary: '정책 내용이 발표됐어요.', caveat: null, coverage: 'article' }] } },
];
async function fixture(work: () => void | Promise<void>) {
  const previous = process.env.KACHI_DATA_DIR, dir = mkdtempSync(join(tmpdir(), 'kachi-saved-'));
  process.env.KACHI_DATA_DIR = dir;
  try { await work(); } finally { closeLocalDatabase(); if (previous === undefined) delete process.env.KACHI_DATA_DIR; else process.env.KACHI_DATA_DIR = previous; rmSync(dir, { recursive: true, force: true }); }
}
const request = (method: string, data?: unknown, origin = 'http://127.0.0.1:8914', id = '') => new Request(`http://127.0.0.1:8914/api/saved${id ? '?id=' + encodeURIComponent(id) : ''}`, { method, headers: { origin, 'Content-Type': 'application/json' }, ...(data === undefined ? {} : { body: JSON.stringify(data) }) });

test('all four saved content types survive SQLite reopen and deletion of source feed caches', () => fixture(() => {
  const expected = samples().map(input => saveItem(validateSave(input)));
  getSqlite().prepare('DELETE FROM github_cache').run(); closeLocalDatabase();
  assert.equal(listSaved().length, 4);
  for (const saved of expected) assert.deepEqual(getSaved(saved.id), saved);
  assert.equal(getSaved('github:owner/project')?.kind, 'github');
  const news = getSaved('news:news1'); assert.equal(news?.kind === 'news' && news.item.summary.text, '새 정책이 발표됐어요.');
}));
test('repeat save is idempotent across GitHub periods, casing and changed summaries', () => fixture(() => {
  const first = saveItem(project()), changed = project(); changed.period = 'weekly'; changed.item.fullName = 'owner/project'; changed.item.summary.text = '바뀐 설명';
  assert.equal(savedId(changed), first.id); assert.deepEqual(saveItem(changed), first); assert.equal(listSaved().length, 1);
  removeSaved(first.id); removeSaved(first.id); assert.equal(getSaved(first.id), null);
  assert.equal((saveItem(changed) as SaveInput & { kind: 'github' }).item.summary.text, '바뀐 설명');
}));
test('snapshot retains highlights and references while discarding hidden source excerpts and pending images', () => fixture(() => {
  const inputs = samples(), model = validateSave(inputs[1]); assert.equal(model.kind === 'models' && model.item.evidence[0].excerpt, '');
  assert.deepEqual(saveItem(project()).item.emphasis, project().item.emphasis);
  const pendingImage = project(); pendingImage.item.fullName = 'Owner/Pending'; pendingImage.item.imageStatus = 'pending';
  assert.equal(saveItem(pendingImage).item.imageStatus, 'missing');
  const source = inputs[1]; snapshotInput(source); assert.equal(source.kind === 'models' && source.item.evidence[0].excerpt, '보관할 필요 없는 원문 발췌');
  const pending = project(); pending.item.emphasis = { status: 'pending', texts: [] };
  assert.equal(snapshotInput(pending).item.emphasis, undefined);
  const index = listSaved()[0]; assert.ok(!('item' in index)); assert.ok(!('snapshot' in index));
}));
test('runtime validation rejects incomplete content, dangerous links and foreign image requests', () => {
  assert.throws(() => validateSave({ kind: 'other', item: {} }));
  assert.throws(() => validateSave({ kind: 'github', period: 'daily', item: { name: 'Incomplete' } }));
  for (const bad of ['javascript:alert(1)', 'data:text/html,test', 'https://name:password@example.com']) { const input = project(); input.item.url = bad; assert.throws(() => validateSave(input)); }
  const input = project(); input.item.image = { url: 'https://example.com/tracker.png', sourceUrl: url, sourceName: 'source', kind: 'readme', width: 800, height: 600 }; assert.throws(() => validateSave(input));
});
test('save API supports large Korean snapshots, summary index, detail lookup and removal', () => fixture(async () => {
  const input = project(); input.item.description = '가'.repeat(11000);
  assert.ok(Buffer.byteLength(JSON.stringify(input)) > 24000);
  const response = await POST(request('POST', input)); assert.equal(response.status, 200);
  const saved = (await response.json() as { item: { id: string } }).item;
  const index = await GET(request('GET')); assert.equal((await index.json() as { items: unknown[] }).items.length, 1);
  assert.equal((await GET(request('GET', undefined, undefined, saved.id))).status, 200);
  assert.equal((await DELETE(request('DELETE', undefined, undefined, saved.id))).status, 200);
  assert.equal((await GET(request('GET', undefined, undefined, saved.id))).status, 404);
}));
test('failed save and cross-origin modifications leave previous scraps intact', () => fixture(async () => {
  const first = saveItem(project());
  assert.equal((await POST(request('POST', project(), 'https://other.example'))).status, 403);
  assert.equal((await DELETE(request('DELETE', undefined, 'https://other.example', first.id))).status, 403);
  assert.equal((await POST(request('POST', { kind: 'news', item: {} }))).status, 400);
  assert.equal((await POST(new Request('http://127.0.0.1:8914/api/saved', { method: 'POST', body: '{invalid' }))).status, 400);
  assert.equal((await POST(new Request('http://127.0.0.1:8914/api/saved', { method: 'POST', body: ' '.repeat(SAVED_BODY_LIMIT + 1) }))).status, 413);
  assert.deepEqual(getSaved(first.id), first); assert.equal(listSaved().length, 1);
}));
