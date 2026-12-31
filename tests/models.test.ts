import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { parseModelSource, mergeModelCandidates, safeModelUrl, type SourceSpec } from '../lib/models/sources.ts';
import { ModelBriefs, validateModelBrief } from '../lib/models/briefs.ts';
import { ModelFeedService } from '../lib/models/feed.ts';
import { closeLocalDatabase, getSqlite } from '../lib/pigeon/local-database.ts';
import { POST } from '../app/api/models/route.ts';
import type { ModelCandidate } from '../lib/models/types.ts';

const now = new Date().toISOString();
const router: SourceSpec = { id: 'router-test', name: 'Router', url: 'https://openrouter.ai/api/v1/models', format: 'openrouter' };
const opper: SourceSpec = { id: 'opper-test', name: 'Opper', url: 'https://opper.click/model-releases/feed.json', format: 'opper' };
const hf: SourceSpec = { id: 'hf:test', name: 'HF', url: 'https://huggingface.co/api/models?author=Qwen', format: 'huggingface', maker: 'Qwen' };
const rawRouter = (suffix = '') => JSON.stringify({ data: [{ id: 'qwen/qwen-3.8' + suffix, name: 'Qwen: Qwen 3.8', created: Date.now() / 1000, description: 'A model for coding tasks.', context_length: 32768, pricing: { prompt: '0.000001', completion: '0.000003' } }] });
const item = () => parseModelSource(router, rawRouter())[0];
const brief = (model: ModelCandidate) => ({ summary: '코드 작성을 돕는 언어 모델이에요.', useCase: '프로그래밍 작업에 쓸 수 있어요.', changes: null, caveat: '제공사의 소개를 바탕으로 정리했어요.', sourceIds: [model.evidence[0].id] });
async function fixture(work: () => Promise<void>) {
  const old = process.env.KACHI_DATA_DIR; const dir = mkdtempSync(join(tmpdir(), 'pigeon-models-test-')); process.env.KACHI_DATA_DIR = dir;
  try { await work(); } finally { closeLocalDatabase(); if (old === undefined) delete process.env.KACHI_DATA_DIR; else process.env.KACHI_DATA_DIR = old; rmSync(dir, { recursive: true, force: true }); }
}

test('model sources distinguish API listing, third-party release reports and repository creation dates', () => {
  const api = item(); assert.equal(api.evidence[0].kind, 'api-listed'); assert.equal(api.inputPrice, 1); assert.equal(api.outputPrice, 3); assert.equal(api.context, 32768);
  const reported = parseModelSource(opper, JSON.stringify({ items: [{ title: 'Qwen 3.8', url: 'https://opper.ai/qwen/qwen-3.8', date_published: now, content_text: 'Released today.', _opper: { maker: 'qwen', model: 'qwen-3.8', model_name: 'Qwen 3.8' } }] }))[0];
  assert.equal(reported.evidence[0].kind, 'release-reported'); assert.equal(reported.id, api.id);
  const repository = parseModelSource(hf, JSON.stringify([{ id: 'Qwen/Qwen-3.8', createdAt: now, pipeline_tag: 'text-generation', cardData: { license: 'apache-2.0' } }]))[0];
  assert.equal(repository.evidence[0].kind, 'repository'); assert.match(repository.evidence[0].dateLabel, /출시일 아님/); assert.equal(repository.license, 'apache-2.0');
  const merged = mergeModelCandidates([api, reported, repository]); assert.equal(merged.length, 1); assert.equal(merged[0].evidence.length, 3); assert.equal(merged[0].weightsUrl, 'https://huggingface.co/Qwen/Qwen-3.8');
});

test('batch routes and quantized copies do not become separate model announcements', () => {
  assert.equal(parseModelSource(router, rawRouter(':batch')).length, 0);
  assert.equal(parseModelSource(router, rawRouter(':free')).length, 0);
  const rows = ['Qwen/Qwen-3.8-FP8', 'Qwen/Qwen-3.8-GGUF', 'Qwen/Qwen-3.8', 'untrusted/Qwen-3.8'].map(id => ({ id, createdAt: now }));
  assert.deepEqual(parseModelSource(hf, JSON.stringify(rows)).map(m => m.name), ['Qwen-3.8']);
});

test('official RSS filters unrelated company news and merges matching model announcements', () => {
  const spec: SourceSpec = { id: 'qwen-news', name: 'Qwen', url: 'https://qwen.ai/rss.xml', format: 'rss', maker: 'Qwen' };
  const xml = `<rss><channel><item><title>Introducing Qwen 3.8</title><link>https://qwen.ai/blog/qwen38</link><pubDate>${new Date().toUTCString()}</pubDate><description>Built for coding.</description></item><item><title>Announcing our new office</title><link>https://qwen.ai/blog/office</link></item><item><title>Introducing Qwen 9</title><link>https://evil.example/forged</link></item></channel></rss>`;
  const official = parseModelSource(spec, xml); assert.equal(official.length, 1); assert.equal(official[0].evidence[0].kind, 'announcement');
  const merged = mergeModelCandidates([item(), ...official]); assert.equal(merged.length, 1); assert.equal(merged[0].evidence.length, 2);
  assert.throws(() => parseModelSource(spec, '<html>Temporary error</html>'));
});

test('official Anthropic article dates are read from the article instead of the site header', () => {
  const spec: SourceSpec = { id: 'anthropic-test', name: 'Anthropic', url: 'https://www.anthropic.com/news', format: 'anthropic', maker: 'Anthropic' };
  const news = parseModelSource(spec, `<header><time>Jan 1, 2020</time></header><article><time datetime="${now}">${now}</time><a href="/claude-sonnet-9"><h3>Introducing Claude Sonnet 9</h3><p>A coding model.</p></a></article>`);
  assert.equal(news.length, 1); assert.equal(news[0].evidence[0].date, now); assert.equal(news[0].evidence[0].url, 'https://www.anthropic.com/claude-sonnet-9');
});

test('a 5.2 announcement never becomes evidence for the similarly named 5 model', () => {
  const spec: SourceSpec = { id: 'anthropic-test', name: 'Anthropic', url: 'https://www.anthropic.com/news', format: 'anthropic', maker: 'Anthropic' };
  const official = parseModelSource(spec, `<article><time datetime="${now}"></time><a href="/claude-fable-5-2"><h3>Introducing Claude Fable 5.2</h3></a></article>`);
  const data = { data: [5, 5.2].map(version => ({ id: `anthropic/claude-fable-${version}`, name: `Anthropic: Claude Fable ${version}`, created: Date.now() / 1000 })) };
  const merged = mergeModelCandidates([...parseModelSource(router, JSON.stringify(data)), ...official]);
  assert.equal(merged.find(model => model.name === 'Claude Fable 5')!.evidence.length, 1);
  assert.equal(merged.find(model => model.name === 'Claude Fable 5.2')!.evidence.length, 2);
});

test('old and future events are not shown as recent releases, while older repository context can supplement new API events', () => {
  const old = item(); old.id = 'old/model'; old.evidence[0].date = '2020-01-01T00:00:00.000Z';
  const future = item(); future.id = 'future/model'; future.evidence[0].date = new Date(Date.now() + 10 * 86400000).toISOString();
  assert.equal(mergeModelCandidates([old, future]).length, 0);
  const repository = { ...old, id: item().id, weightsUrl: 'https://huggingface.co/Qwen/Qwen-3.8', evidence: [{ ...old.evidence[0], id: 'old-repo', kind: 'repository' as const, url: 'https://huggingface.co/Qwen/Qwen-3.8' }] };
  assert.equal(mergeModelCandidates([item(), repository])[0].weightsUrl, repository.weightsUrl);
  for (const url of ['javascript:alert(1)', 'https://127.0.0.1/path', 'https://localhost/path', 'https://user:password@example.com/', 'https://server.internal/']) assert.equal(safeModelUrl(url), null);
});

test('model brief validation rejects invented sources and untranslated prose and removes unsupported comparisons', () => {
  const model = item(); assert.equal(validateModelBrief(brief(model), model).changes, null);
  assert.throws(() => validateModelBrief({ ...brief(model), sourceIds: ['invented'] }, model));
  assert.throws(() => validateModelBrief({ ...brief(model), summary: 'Only English' }, model));
  assert.throws(() => validateModelBrief({ ...brief(model), summary: '中文 설명' }, model));
  assert.equal(validateModelBrief({ ...brief(model), changes: '이전보다 성능이 좋아졌어요.' }, model).changes, null);
  model.evidence[0].excerpt += ' Compared to the previous model, it costs less.';
  assert.equal(validateModelBrief({ ...brief(model), changes: '이전 모델보다 비용이 낮다고 소개해요.' }, model).changes, '이전 모델보다 비용이 낮다고 소개해요.');
});

test('Korean model briefs deduplicate work, persist and invalidate on changed evidence', async () => fixture(async () => {
  let calls = 0;
  const briefs = new ModelBriefs(async models => { calls++; return models.map(model => ({ id: model.id, brief: brief(model) })); });
  try {
    const model = item(); assert.equal(briefs.localize([model])[0].briefingStatus, 'pending'); briefs.localize([model]); await briefs.flush();
    const done = briefs.localize([model])[0]; assert.equal(calls, 1); assert.ok(done.brief);
    closeLocalDatabase(); assert.equal(briefs.localize([model])[0].firstSeenAt, done.firstSeenAt);
    const changed = structuredClone(model); changed.evidence[0].excerpt = 'Changed facts.';
    assert.equal(briefs.localize([changed])[0].briefingStatus, 'pending');
  } finally { await briefs.shutdown(); }
}));

test('failed model summaries stay explicit and do not retry on every page load', async () => fixture(async () => {
  let calls = 0; const briefs = new ModelBriefs(async () => { calls++; throw new Error('private CLI details'); });
  try {
    const model = item(); briefs.localize([model]); await briefs.flush();
    assert.equal(briefs.localize([model])[0].briefingStatus, 'failed'); await briefs.flush(); assert.equal(calls, 1);
  } finally { await briefs.shutdown(); }
}));

test('source collection is shared, cached across restart and retains prior data after upstream failure', async () => fixture(async () => {
  let calls = 0; let fail = false;
  const briefs = new ModelBriefs(async models => models.map(model => ({ id: model.id, brief: brief(model) })));
  const service = new ModelFeedService(async () => { calls++; await delay(20); if (fail) throw new Error('provider response'); return [item()]; }, briefs, [router]);
  try {
    const initial = service.get(); assert.equal(initial.collecting, true); service.get(true); await service.collect(); await briefs.flush();
    assert.equal(calls, 1); assert.equal(service.get().items[0].briefingStatus, 'completed');
    closeLocalDatabase(); assert.equal(service.get().items.length, 1); assert.equal(calls, 1);
    fail = true; await service.collect();
    const stale = service.get(); assert.equal(stale.items.length, 1); assert.equal(stale.sources[0].status, 'stale');
    assert.ok(!JSON.stringify(stale).includes('provider response'));
    assert.ok(getSqlite().prepare('SELECT data FROM github_cache WHERE key=?').get('models:source:router-test'));
  } finally { await service.shutdown(); }
}));

test('model refresh API rejects other origins and arbitrary source URLs', async () => {
  const request = (body: unknown, origin?: string) => new Request('http://127.0.0.1:8914/api/models', { method: 'POST', headers: origin ? { origin } : {}, body: JSON.stringify(body) });
  assert.equal((await POST(request({}, 'https://evil.example'))).status, 403);
  assert.equal((await POST(request({ url: 'https://evil.example' }))).status, 400);
});
