import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { getSqlite, PROJECT_ROOT } from '../pigeon/local-database.ts';
import { json } from '../pigeon/server.ts';
import { ProcessFailure } from '../research/process-error.ts';
import { defaultBase, editable, local, providers, type Configuration, type Status } from './providers.ts';
import { generate, models } from './http.ts';
import { briefingLanguages, setBriefingLanguage } from '../i18n/briefing.ts';

const codex: Configuration = { provider: 'codex', key: '', model: '', base: '' };
let active: Configuration | null = codex;
export function currentProvider() {
  return active;
}
function loggedIn() {
  return (
    spawnSync(process.env.KACHI_CODEX_BIN || 'codex', ['login', 'status'], { timeout: 5000, stdio: 'ignore' })
      .status === 0
  );
}
const input = z
  .object({
    action: z.enum(['models', 'test', 'save']),
    provider: z.enum(Object.keys(providers) as [keyof typeof providers, ...(keyof typeof providers)[]]),
    model: z.string().trim().max(200),
    base: z.string().trim().max(512),
    key: z
      .string()
      .trim()
      .max(4096)
      .regex(/^[!-~]*$/),
    reuse: z.boolean(),
    admin: z.string().max(128).optional(),
    briefing: z.enum(briefingLanguages).optional(),
  })
  .strict();

export function parseConfig(
  data: z.infer<typeof input>,
  previous: Configuration | null,
  container: boolean,
): Configuration {
  const { provider, model } = data;
  const briefing = data.briefing ?? previous?.briefing ?? 'ko';
  if (provider === 'codex') return { ...codex, briefing };
  const base = editable(provider) ? data.base.replace(/\/+$/, '') : defaultBase(provider, container);
  const url = new URL(base);
  const loopback = [
    '127.0.0.1',
    'localhost',
    '[::1]',
    ...(container ? ['host.docker.internal'] : []),
  ].includes(url.hostname);
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.href.replace(/\/$/, '') !== base ||
    !(url.protocol === 'https:' || (url.protocol === 'http:' && loopback))
  )
    throw new Error();
  if (provider === 'qwen' && (!url.hostname.endsWith('.aliyuncs.com') || url.protocol !== 'https:'))
    throw new Error();
  if (local(provider) && !loopback) throw new Error();
  if (data.action !== 'models' && (!model || /[\x00-\x1f]/.test(model))) throw new Error();
  if (provider === 'gemini' && !/^[\w.-]+$/.test(model)) throw new Error();
  if (data.reuse && (!previous || previous.provider !== provider || previous.base !== base))
    throw new Error();
  const key = data.reuse ? previous!.key : data.key;
  if (!key && !local(provider) && provider !== 'custom') throw new ProcessFailure('auth');
  return { provider, model, base, key, briefing };
}

export function configureAI(host: string, container: boolean, start: () => void) {
  const db = getSqlite();
  db.exec('CREATE TABLE IF NOT EXISTS ai_settings(id INTEGER PRIMARY KEY CHECK(id=1), config TEXT NOT NULL)');
  const row = db.prepare('SELECT config FROM ai_settings WHERE id=1').get();
  let signedIn = loggedIn();
  active = row
    ? JSON.parse(String(row.config))
    : signedIn || db.prepare('SELECT 1 FROM saved_items LIMIT 1').get()
      ? codex
      : null;
  setBriefingLanguage(active?.briefing ?? 'ko');
  const remote = !container && !['127.0.0.1', '::1'].includes(host);
  let secret = '';
  if (remote) {
    const path = resolve(process.env.KACHI_DATA_DIR || resolve(PROJECT_ROOT, 'data'), 'ai-admin.key');
    try {
      writeFileSync(path, randomBytes(24).toString('hex'), { flag: 'wx', mode: 0o600 });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
    secret = readFileSync(path, 'utf8').trim();
    if (!secret) throw new Error('Empty administrator key');
  }
  if (active) start();
  const status = (): Status => {
    const { provider, model, base, key, briefing = 'ko' } = active ?? codex;
    return { provider, model, base, briefing, hasKey: Boolean(key), demo: !active, remote, signedIn, container };
  };
  let busy = false;
  let verified: { config: string; until: number } | undefined;
  return {
    GET: async () => json(status()),
    POST: async (request: Request) => {
      if (
        request.headers.get('origin') !== new URL(request.url).origin ||
        request.headers.get('content-type') !== 'application/json' ||
        request.headers.get('x-kachi') !== 'settings'
      )
        return json({ error: 'origin' }, 403);
      if (busy) return json({ error: 'busy' }, 409);
      busy = true;
      try {
        const data = input.parse(await request.json());
        if (remote && data.admin !== secret) return json({ error: 'admin' }, 403);
        const config = parseConfig(data, active, container);
        const signal = AbortSignal.any([request.signal, AbortSignal.timeout(60000)]);
        if (data.action === 'models') {
          if (!local(config.provider)) throw new Error();
          return json({ models: await models(config, signal) });
        }
        const serialized = JSON.stringify(config);
        // The briefing language does not affect whether the connection works.
        const connection = JSON.stringify({ ...config, briefing: undefined });
        if (config.provider === 'codex') {
          signedIn = loggedIn();
          if (!signedIn) throw new ProcessFailure('auth');
        } else if (data.action === 'test' || verified?.config !== connection || verified.until < Date.now()) {
          const result = await generate(
            config,
            'Return exactly {"ok":true}',
            {
              type: 'object',
              properties: { ok: { type: 'boolean' } },
              required: ['ok'],
              additionalProperties: false,
            },
            signal,
          );
          if (result.ok !== true || Object.keys(result).length !== 1)
            throw new ProcessFailure('invalid-output');
          verified = { config: connection, until: Date.now() + 120000 };
        }
        if (data.action === 'save') {
          request.signal.throwIfAborted();
          db.prepare('INSERT OR REPLACE INTO ai_settings VALUES(1,?)').run(serialized);
          const first = !active;
          active = config;
          setBriefingLanguage(config.briefing ?? 'ko');
          verified = undefined;
          if (first) start();
        }
        return json({ ok: true });
      } catch (error) {
        return json({ error: error instanceof ProcessFailure ? error.code : 'invalid' }, 400);
      } finally {
        busy = false;
      }
    },
  };
}
