import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type Server } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import { HttpAgent } from '@ag-ui/client';
import { EventSchema, RunAgentInputSchema } from '@ag-ui/core/schemas';
import { researchEventStream } from '../lib/research/ag-ui.ts';
import { ResearchService, shutdownResearch } from '../lib/research/service.ts';
import { getSqlite, closeLocalDatabase } from '../lib/pigeon/local-database.ts';
import { sendResponse } from '../lib/pigeon/http-response.ts';
import { POST } from '../app/api/research/agent/route.ts';
import { parseTrending } from '../lib/github/parser.ts';
import type { ResearchResult, ResearchState } from '../lib/research/types.ts';

const available = () => ({ available: true, reason: null });
const result = (): ResearchResult => ({ engineVersion: 'test', generatedAt: new Date().toISOString(), windowDays: 30, evidence: [{ id: 'S1', url: 'https://example.com/research', title: '공개 근거', source: 'github', publishedAt: null, dateKnown: false, excerpt: 'SEARCH_EXCERPT_STAYS_ON_SERVER', engagement: {} }], coverage: [{ source: 'github', status: 'ok' }], synthesis: { overview: { text: '검증한 한국어 요약이에요.', sourceIds: ['S1'] }, changes: [], experiences: [], caveats: [], attention: { text: '직접 원인은 확인하지 못했어요.', sourceIds: [], confirmed: false }, sources: [{ id: 'S1', title: '공개 근거', kind: 'official' }] }, warning: null });

async function fixture(work: () => Promise<void>) {
  const old = process.env.KACHI_DATA_DIR;
  const directory = mkdtempSync(join(tmpdir(), 'pigeon-ag-ui-')); process.env.KACHI_DATA_DIR = directory;
  try {
    const projects = parseTrending('<article class="Box-row"><h2><a href="/sample/tool">Tool</a></h2><p>A development project.</p></article>');
    getSqlite().prepare('INSERT INTO github_cache (key,data,updated_at) VALUES (?,?,?)').run('feed:daily', JSON.stringify({ projects }), new Date().toISOString());
    await work();
  } finally { closeLocalDatabase(); if (old === undefined) delete process.env.KACHI_DATA_DIR; else process.env.KACHI_DATA_DIR = old; rmSync(directory, { recursive: true, force: true }); }
}
async function events(response: Response) {
  const text = await response.text();
  return text.split('\n\n').filter(line => line.startsWith('data:')).map(line => EventSchema.parse(JSON.parse(line.slice(5))));
}
async function until(condition: () => boolean) {
  for (let i = 0; i < 100; i++) { if (condition()) return; await delay(10); }
  assert.fail('Expected state did not arrive');
}
async function serve(service: ResearchService): Promise<{ server: Server; url: string }> {
  const server = createServer(async (incoming, outgoing) => {
    const abort = new AbortController(); outgoing.once('close', () => abort.abort());
    try {
      const chunks: Buffer[] = []; for await (const chunk of incoming) chunks.push(Buffer.from(chunk));
      const input = RunAgentInputSchema.parse(JSON.parse(Buffer.concat(chunks).toString()));
      await sendResponse(researchEventStream(service, 'sample/tool', input.threadId, input.runId, abort.signal), outgoing, abort.signal);
    } catch { if (!outgoing.destroyed) outgoing.destroy(); }
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address(); assert.ok(address && typeof address !== 'string');
  return { server, url: `http://127.0.0.1:${address.port}` };
}
async function close(server: Server) {
  server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve()));
}

test('idle AG-UI observation is schema-valid, immediately finishes and never starts research', async () => fixture(async () => {
  let called = 0;
  const service = new ResearchService(async () => { called++; return result(); }, available);
  try {
    const response = researchEventStream(service, 'sample/tool', 'thread', 'stream', new AbortController().signal);
    assert.match(response.headers.get('content-type')!, /^text\/event-stream/);
    const output = await events(response);
    assert.deepEqual(output.map(event => event.type), ['RUN_STARTED', 'STATE_SNAPSHOT', 'RUN_FINISHED']);
    assert.equal(called, 0); assert.equal(service.observerCount, 0);
  } finally { await service.shutdown(); }
}));

test('official HttpAgent receives live phases before completion through the real Node HTTP stream', async () => fixture(async () => {
  let called = 0;
  const service = new ResearchService(async (_project, _id, signal, stage) => {
    called++; await delay(60, undefined, { signal });
    stage('자료를 모았어요.', { phase: 'summarizing', result: { ...result(), synthesis: null } });
    await delay(100, undefined, { signal }); stage('출처를 확인해요.', { phase: 'verifying' }); return result();
  }, available);
  const { server, url } = await serve(service);
  try {
    service.start('sample/tool');
    const agent = new HttpAgent({ url, threadId: 'test-thread', debug: false });
    const received: string[] = []; const phases: string[] = []; const snapshots: ResearchState[] = [];
    const execution = agent.runAgent({ forwardedProps: { repo: 'sample/tool' } }, {
      onEvent: ({ event }) => { EventSchema.parse(event); received.push(event.type); },
      onStateChanged: ({ state }) => { if ('run' in state) snapshots.push(structuredClone(state) as ResearchState); },
      onStepStartedEvent: ({ event }) => { phases.push(event.stepName); },
    });
    await until(() => snapshots.length > 0);
    assert.equal(snapshots[0].run?.status, 'running', 'First snapshot must arrive before the engine finishes');
    const completion = await execution;
    assert.equal(called, 1); assert.deepEqual(phases, ['collecting', 'summarizing', 'verifying']);
    assert.ok(snapshots.some(snapshot => snapshot.run?.phase === 'summarizing' && snapshot.run.result?.evidence.length === 1 && !snapshot.run.result.synthesis));
    assert.equal(snapshots.at(-1)?.run?.status, 'completed');
    assert.ok(received.includes('TEXT_MESSAGE_CONTENT')); assert.ok(received.includes('RUN_FINISHED'));
    assert.equal(completion.newMessages[0]?.content, '검증한 한국어 요약이에요.');
    assert.ok(!JSON.stringify(snapshots).includes('SEARCH_EXCERPT_STAYS_ON_SERVER'));
    assert.equal(service.latest('sample/tool')?.result?.evidence[0].excerpt, 'SEARCH_EXCERPT_STAYS_ON_SERVER');
    assert.equal(service.observerCount, 0);
  } finally { await service.shutdown(); await close(server); }
}));

test('disconnecting and reconnecting an official client detaches watchers without cancelling or restarting its job', async () => fixture(async () => {
  let called = 0;
  const service = new ResearchService(async (_project, _id, signal) => { called++; await delay(350, undefined, { signal }); return result(); }, available);
  const { server, url } = await serve(service);
  try {
    const runId = service.start('sample/tool').run!.id;
    const first = new HttpAgent({ url, threadId: 'first', debug: false });
    const pending = first.runAgent({ forwardedProps: { repo: 'sample/tool' } }).catch(() => {});
    await until(() => service.observerCount === 1); first.abortRun(); await pending;
    await until(() => service.observerCount === 0);
    assert.equal(service.latest('sample/tool')?.status, 'running');
    const second = new HttpAgent({ url, threadId: 'second', debug: false });
    await second.runAgent({ forwardedProps: { repo: 'sample/tool' } });
    assert.equal(called, 1); assert.equal(service.latest('sample/tool')?.id, runId); assert.equal(service.latest('sample/tool')?.status, 'completed');
    assert.equal(service.observerCount, 0);
  } finally { await service.shutdown(); await close(server); }
}));

test('a partial result is preserved, and job failure or explicit cancellation ends its AG-UI stream', async () => fixture(async () => {
  let shouldFail = true;
  const service = new ResearchService(async (_project, _id, signal, stage) => {
    stage('수집한 근거를 보관해요.', { phase: 'summarizing', result: { ...result(), synthesis: null } });
    await delay(50, undefined, { signal }); if (shouldFail) throw new Error('provider-internal-secret'); return result();
  }, available);
  try {
    service.start('sample/tool');
    const output = await events(researchEventStream(service, 'sample/tool', 't', 'failure', new AbortController().signal));
    assert.equal(output.at(-1)?.type, 'RUN_ERROR'); assert.ok(!JSON.stringify(output).includes('provider-internal-secret'));
    assert.equal(service.latest('sample/tool')?.result?.evidence.length, 1);
    const run = service.latest('sample/tool')!; run.createdAt = new Date(Date.now() - 70_000).toISOString();
    getSqlite().prepare('UPDATE research_runs SET data=? WHERE id=?').run(JSON.stringify(run), run.id);
    shouldFail = false;
    const next = service.start('sample/tool', true).run!;
    const stream = events(researchEventStream(service, 'sample/tool', 't', 'cancellation', new AbortController().signal));
    service.cancel('sample/tool', next.id);
    const cancelled = await stream;
    assert.equal(cancelled.at(-1)?.type, 'RUN_FINISHED'); assert.ok(JSON.stringify(cancelled).includes('cancelled'));
    assert.equal(service.observerCount, 0);
  } finally { await service.shutdown(); }
}));

test('AG-UI endpoint rejects other origins, invalid protocol bodies, arbitrary topics and unsupported tools', async () => fixture(async () => {
  const input = { threadId: 't', runId: 'r', messages: [], tools: [], context: [], state: {}, forwardedProps: { repo: 'sample/tool' } };
  const request = (value: unknown, origin?: string) => new Request('http://127.0.0.1:8914/api/research/agent', { method: 'POST', headers: origin ? { origin } : {}, body: JSON.stringify(value) });
  try {
    assert.equal((await POST(request(input, 'https://evil.example'))).status, 403);
    assert.equal((await POST(request({ repo: 'sample/tool' }))).status, 400);
    assert.equal((await POST(request({ ...input, forwardedProps: { repo: 'https://evil.example/x' } }))).status, 400);
    assert.equal((await POST(request({ ...input, forwardedProps: { repo: 'sample/tool', command: 'sh' } }))).status, 400);
    assert.equal((await POST(request({ ...input, tools: [{ name: 'shell', description: 'run shell', parameters: {} }] }))).status, 400);
    const response = await POST(request(input)); assert.equal(response.status, 200);
    assert.equal((await events(response)).at(-1)?.type, 'RUN_FINISHED');
  } finally { await shutdownResearch(); }
}));
