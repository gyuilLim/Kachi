import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { configureAI, parseConfig } from '../lib/ai/settings.ts';
import { providers, defaults, type Provider } from '../lib/ai/providers.ts';
import { generate, models } from '../lib/ai/http.ts';
import { structured } from '../lib/ai/structured.ts';
import { closeLocalDatabase } from '../lib/pigeon/local-database.ts';

const sample = {
  provider: 'custom' as const,
  model: 'example',
  key: 'fake-secret',
  base: 'http://127.0.0.1:1234/v1',
};
const signal = new AbortController().signal;
const completion = (text: string) => Response.json({ choices: [{ message: { content: text } }] });

test('API adapters send the selected protocol and decode a JSON object', async (t) => {
  let provider: Provider = 'openai';
  let received: { url: string; headers: Headers; body: Record<string, unknown> } | undefined;
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    received = { url, headers: new Headers(options.headers), body: JSON.parse(String(options.body)) };
    const text = '{"ok":true}';
    if (provider === 'anthropic') return Response.json({ content: [{ type: 'text', text }] });
    if (provider === 'gemini') return Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
    return completion('```json\n' + text + '\n```');
  });
  for (provider of Object.keys(providers) as Provider[]) {
    if (provider === 'codex') continue;
    const base = defaults[provider] || sample.base;
    assert.deepEqual(await generate({ ...sample, provider, base }, 'task', {}, signal), { ok: true });
    assert.ok(received);
    const { url, headers, body } = received;
    assert.ok(!url.includes(sample.key) && !JSON.stringify(body).includes(sample.key));
    if (provider === 'gemini') {
      assert.equal(headers.get('x-goog-api-key'), sample.key);
      assert.equal(url, base + '/models/example:generateContent');
    } else if (provider === 'anthropic') {
      assert.equal(headers.get('x-api-key'), sample.key);
      assert.equal(url, base + '/messages');
      assert.equal(body.max_tokens, 32000);
    } else {
      assert.equal(headers.get('authorization'), 'Bearer ' + sample.key);
      assert.equal(url, base + '/chat/completions');
    }
  }
});

test('local model discovery and malformed, unauthorized, oversized or throttled responses', async (t) => {
  let response = Response.json({ models: [{ name: 'small' }] });
  t.mock.method(globalThis, 'fetch', async () => response);
  assert.deepEqual(await models({ ...sample, provider: 'ollama' }, signal), ['small']);
  response = Response.json({ data: [{ id: 'local' }] });
  assert.deepEqual(await models({ ...sample, provider: 'lmstudio' }, signal), ['local']);
  for (const [code, bad] of [
    ['invalid-output', completion('[]')],
    ['invalid-output', completion('broken')],
    ['auth', new Response(sample.key, { status: 401 })],
    ['rate-limit', new Response('', { status: 429 })],
    ['output-limit', new Response('x'.repeat(2000001))],
  ] as const) {
    response = bad;
    await assert.rejects(generate(sample, 'task', {}, signal), { code });
  }
});
test('key reuse is bound to provider and base, remote plaintext and inline secrets are rejected', () => {
  const data = { ...sample, action: 'save' as const, reuse: true, key: '' };
  assert.equal(parseConfig(data, sample, false).key, sample.key);
  assert.throws(() => parseConfig({ ...data, base: 'https://other.example/v1' }, sample, false));
  assert.throws(() => parseConfig({ ...data, provider: 'openai' }, sample, false));
  for (const base of [
    'http://example.org/v1',
    'https://example.org/v1?key=abc',
    'https://user:pwd@example.org',
  ]) {
    assert.throws(() => parseConfig({ ...data, base, reuse: false }, null, false));
  }
});
test('remote writes require admin and same origin; verified choice persists without echoing the key', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'kachi-settings-'));
  const old = process.env.KACHI_DATA_DIR,
    cli = process.env.KACHI_CODEX_BIN;
  process.env.KACHI_DATA_DIR = dir;
  process.env.KACHI_CODEX_BIN = 'no-codex-test';
  let calls = 0,
    starts = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls++;
    return completion('{"ok":true}');
  });
  try {
    const routes = configureAI('100.64.0.1', false, () => starts++);
    const admin = readFileSync(join(dir, 'ai-admin.key'), 'utf8');
    const send = (action: string, token: string, origin = 'http://localhost') =>
      routes.POST(
        new Request('http://localhost/api/ai', {
          method: 'POST',
          headers: { origin, 'content-type': 'application/json', 'x-kachi': 'settings' },
          body: JSON.stringify({ ...sample, reuse: false, action, admin: token }),
        }),
      );
    assert.equal((await send('test', '')).status, 403);
    assert.equal((await send('save', admin, 'https://other.test')).status, 403);
    assert.equal(calls, 0);
    assert.equal((await send('test', admin)).status, 200);
    assert.equal(starts, 0);
    assert.equal((await send('save', admin)).status, 200);
    assert.equal(calls, 1);
    assert.equal(starts, 1);
    closeLocalDatabase();
    const restarted = configureAI('100.64.0.1', false, () => starts++);
    const status = await (await restarted.GET()).text();
    assert.ok(!status.includes(sample.key) && !status.includes(admin));
    assert.equal(JSON.parse(status).provider, 'custom');
    assert.deepEqual(await structured('test', {}, {}, signal), { ok: true });
    assert.equal(calls, 2);
    assert.equal(starts, 2);
  } finally {
    closeLocalDatabase();
    rmSync(dir, { recursive: true, force: true });
    if (old === undefined) delete process.env.KACHI_DATA_DIR;
    else process.env.KACHI_DATA_DIR = old;
    if (cli === undefined) delete process.env.KACHI_CODEX_BIN;
    else process.env.KACHI_CODEX_BIN = cli;
  }
});
