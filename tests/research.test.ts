import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { normalizeResearch, validateSynthesis } from '../lib/research/validate.ts';
import { ResearchService, shutdownResearch } from '../lib/research/service.ts';
import { processEnvironment, runProcess } from '../lib/research/runtime.ts';
import { getSqlite, closeLocalDatabase } from '../lib/pigeon/local-database.ts';
import { parseTrending } from '../lib/github/parser.ts';
import { GET, POST } from '../app/api/research/route.ts';
import type { ResearchResult, ResearchSynthesis } from '../lib/research/types.ts';

const now = new Date().toISOString();
function report(): ResearchResult {
  return normalizeResearch({ schema_version: '1.4', generated_at: now, window_days: 30, source_status: { hackernews: 'ok', github: 'no-results', reddit: 'unreachable', grounding: 'ok' }, results: [{ title: 'A firsthand report', url: 'https://example.com/report', source: 'hackernews', published_at: now, summary: 'I used the project.' }] }, 'sample/tool');
}
function summary(): ResearchSynthesis {
  return { overview: { text: '사용 경험을 확인했어요.', sourceIds: ['S1'] }, changes: [], experiences: [{ text: '직접 사용한 후기가 있어요.', sourceIds: ['S1'] }], caveats: [], attention: { text: '직접 원인은 확인하지 못했어요.', sourceIds: [], confirmed: false }, sources: [{ id: 'S1', title: '직접 사용한 후기', kind: 'firsthand' }] };
}
function completed(): ResearchResult {
  const result = report(); result.synthesis = summary(); result.coverage = [{ source: 'hackernews', status: 'ok' }]; return result;
}
async function fixture(work: () => Promise<void>) {
  const old = process.env.KACHI_DATA_DIR; const directory = mkdtempSync(join(tmpdir(), 'pigeon-research-'));
  process.env.KACHI_DATA_DIR = directory;
  try {
    const projects = parseTrending(Array.from({ length: 7 }, (_, i) => `<article class="Box-row"><h2><a href="/sample/tool${i || ''}">Tool</a></h2><p>Development project.</p></article>`).join(''));
    getSqlite().prepare('INSERT INTO github_cache (key, data, updated_at) VALUES (?, ?, ?)').run('feed:daily', JSON.stringify({ period: 'daily', fetchedAt: now, projects }), now);
    await work();
  } finally { closeLocalDatabase(); if (old === undefined) delete process.env.KACHI_DATA_DIR; else process.env.KACHI_DATA_DIR = old; rmSync(directory, { recursive: true, force: true }); }
}
const available = () => ({ available: true, reason: null });

test('research excludes stale, private and duplicate links while retaining undated background and honest coverage', () => {
  const input = { schema_version: '1.4', generated_at: now, window_days: 30, source_status: { github: 'no-results', reddit: 'unreachable' }, results: [
    { title: 'Old', url: 'https://example.com/old', source: 'github', published_at: '2020-01-01' },
    { title: 'Private', url: 'https://192.168.1.1/key', source: 'github' },
    { title: 'Script', url: 'javascript:alert(1)', source: 'github' },
    { title: 'Docs', url: 'https://docs.example.com/intro', source: 'grounding' },
    { title: 'Duplicate', url: 'https://docs.example.com/intro', source: 'grounding' },
  ] };
  const result = normalizeResearch(input, 'sample/tool');
  assert.equal(result.evidence.length, 1); assert.equal(result.evidence[0].dateKnown, false);
  assert.equal(result.coverage.find(c => c.source === 'reddit')?.status, 'unreachable');
  assert.equal(result.coverage.find(c => c.source === 'github')?.status, 'no-results');
  assert.equal(result.coverage.find(c => c.source === 'x')?.status, 'not-enabled');
  assert.throws(() => normalizeResearch({ ...input, schema_version: 'changed' }, 'sample/tool'));
});

test('Korean synthesis rejects invented citations, uncited facts, fake firsthand classification and unsupported causality', () => {
  const evidence = report().evidence;
  assert.deepEqual(validateSynthesis(summary(), evidence), summary());
  const invented = summary(); invented.overview.sourceIds = ['S999']; assert.throws(() => validateSynthesis(invented, evidence));
  const missing = summary(); missing.overview.sourceIds = []; assert.throws(() => validateSynthesis(missing, evidence));
  const foreign = summary(); foreign.overview.text = 'Not translated'; assert.throws(() => validateSynthesis(foreign, evidence));
  const promotion = summary(); promotion.sources[0].kind = 'promotion'; assert.throws(() => validateSynthesis(promotion, evidence));
  const cause = summary(); cause.attention.confirmed = true; assert.throws(() => validateSynthesis(cause, evidence));
  const duplicate = summary(); duplicate.sources.push(duplicate.sources[0]); assert.throws(() => validateSynthesis(duplicate, evidence));
  const title = summary(); title.sources[0].title = '未翻译'; assert.throws(() => validateSynthesis(title, evidence));
});

test('research queue deduplicates running work, reuses saved results and survives database reopening', async () => fixture(async () => {
  let calls = 0;
  const service = new ResearchService(async (_project, _id, signal, stage) => { calls++; stage('검사 중'); await delay(20, undefined, { signal }); return completed(); }, available);
  try {
    const first = service.start('sample/tool'); const same = service.start('SAMPLE/TOOL', true);
    assert.equal(first.run?.id, same.run?.id); assert.equal(calls, 1);
    await delay(40); assert.equal(service.state('sample/tool').run?.status, 'completed');
    assert.equal(service.start('sample/tool').run?.id, first.run?.id); assert.equal(calls, 1);
    assert.throws(() => service.start('sample/tool', true), /1분/);
    await service.shutdown(); closeLocalDatabase();
    assert.equal(service.state('sample/tool').run?.result?.synthesis?.overview.text, '사용 경험을 확인했어요.');
  } finally { await service.shutdown(); }
}));

test('bounded research queue cancels waiting work and aborts only its active runner', async () => fixture(async () => {
  const called: string[] = [];
  const service = new ResearchService(async (project, _id, signal) => { called.push(project.fullName); await delay(5000, undefined, { signal }); return completed(); }, available);
  try {
    const running = service.start('sample/tool');
    const queued = service.start('sample/tool1');
    for (let i = 2; i <= 4; i++) service.start(`sample/tool${i}`);
    assert.throws(() => service.start('sample/tool5'), /가득/);
    assert.throws(() => service.start('unknown/repository'), /현재 GitHub/);
    assert.throws(() => service.cancel('sample/tool', queued.run!.id), /상태가 바뀌/);
    service.cancel('sample/tool1', queued.run!.id);
    assert.equal(service.state('sample/tool1').run?.status, 'cancelled');
    service.cancel('sample/tool', running.run!.id); await delay(20);
    assert.equal(service.state('sample/tool').run?.status, 'cancelled'); assert.equal(called.includes('sample/tool1'), false);
    assert.equal(called[1], 'sample/tool2');
  } finally { await service.shutdown(); }
}));

test('empty and partial research stay explicit; failed retries preserve earlier evidence', async () => fixture(async () => {
  let fail = false;
  const service = new ResearchService(async () => { if (fail) throw new Error('private provider details'); return report(); }, available);
  try {
    service.start('sample/tool'); await delay(10);
    const old = service.latest('sample/tool')!; assert.equal(old.status, 'partial'); assert.equal(old.result?.evidence.length, 1);
    old.createdAt = new Date(Date.now() - 70_000).toISOString();
    getSqlite().prepare('UPDATE research_runs SET data=? WHERE id=?').run(JSON.stringify(old), old.id);
    fail = true; service.start('sample/tool', true); await delay(10);
    const last = service.latest('sample/tool')!;
    assert.equal(last.status, 'failed'); assert.equal(last.result?.evidence.length, 1); assert.ok(!last.error?.includes('private provider'));
  } finally { await service.shutdown(); }
}));

test('interrupted research is recovered as failed instead of silently hanging after restart', async () => fixture(async () => {
  const run = { id: 'interrupted', repo: 'sample/tool', status: 'running', stage: '수집 중', createdAt: now, updatedAt: now, result: null };
  getSqlite().prepare('INSERT INTO research_runs (id, repo, data, updated_at) VALUES (?, ?, ?, ?)').run(run.id, run.repo, JSON.stringify(run), now);
  const service = new ResearchService(async () => completed(), available);
  try { assert.equal(service.latest('sample/tool')?.status, 'failed'); assert.match(service.latest('sample/tool')?.error || '', /다시 시작/); }
  finally { await service.shutdown(); }
}));

test('no evidence produces a partial result without making up a summary', async () => fixture(async () => {
  const service = new ResearchService(async () => ({ ...report(), evidence: [], synthesis: null }), available);
  try {
    service.start('sample/tool'); await delay(10);
    assert.equal(service.latest('sample/tool')?.status, 'partial');
    assert.equal(service.latest('sample/tool')?.result?.evidence.length, 0);
    assert.equal(service.latest('sample/tool')?.result?.synthesis, null);
  } finally { await service.shutdown(); }
}));

test('research API refuses cross-origin requests and arbitrary topics, URLs or process arguments', async () => fixture(async () => {
  try {
    const cross = await POST(new Request('http://127.0.0.1:8914/api/research', { method: 'POST', headers: { origin: 'https://evil.example' }, body: JSON.stringify({ action: 'start', repo: 'sample/tool' }) }));
    assert.equal(cross.status, 403);
    const bad = await POST(new Request('http://127.0.0.1:8914/api/research', { method: 'POST', body: JSON.stringify({ action: 'start', repo: 'sample/tool', command: 'sh' }) })); assert.equal(bad.status, 400);
    const url = await GET(new Request('http://127.0.0.1:8914/api/research?repo=https://evil.example/x')); assert.equal(url.status, 400);
    const valid = await GET(new Request('http://127.0.0.1:8914/api/research?repo=sample/tool')); assert.equal(valid.status, 200);
    assert.equal((await valid.json() as { run: unknown }).run, null);
  } finally { await shutdownResearch(); }
}));

test('research subprocess handles UTF-8 and its abort signal without inheriting API keys', async () => {
  process.env.KACHI_RESEARCH_TEST_SECRET = 'never-export';
  assert.equal(processEnvironment().KACHI_RESEARCH_TEST_SECRET, undefined); delete process.env.KACHI_RESEARCH_TEST_SECRET;
  const text = await runProcess(process.execPath, ['-e', "process.stdout.write('한국어 확인')"], '', tmpdir(), processEnvironment(), new AbortController().signal, 2000);
  assert.equal(text, '한국어 확인');
  const abort = new AbortController();
  const child = runProcess(process.execPath, ['-e', 'setInterval(()=>{},1000)'], '', tmpdir(), processEnvironment(), abort.signal, 2000);
  const rejected = assert.rejects(child, /중지/); abort.abort(); await rejected;
});
