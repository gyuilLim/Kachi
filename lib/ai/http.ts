import { ProcessFailure } from '../research/process-error.ts';
import type { Configuration } from './providers.ts';

async function request(url: string, config: Configuration, signal: AbortSignal, payload?: object) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (config.provider === 'anthropic') {
    headers['anthropic-version'] = '2023-06-01';
    headers['x-api-key'] = config.key;
  } else if (config.provider === 'gemini') headers['x-goog-api-key'] = config.key;
  else if (config.key) headers.Authorization = 'Bearer ' + config.key;
  try {
    const response = await fetch(url, {
      method: payload ? 'POST' : 'GET',
      headers,
      redirect: 'error',
      signal,
      body: payload ? JSON.stringify(payload) : undefined,
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new ProcessFailure(
        [401, 403].includes(response.status)
          ? 'auth'
          : response.status === 429
            ? 'rate-limit'
            : response.status >= 500
              ? 'unavailable'
              : 'failed',
      );
    }
    if (!response.body) throw new ProcessFailure('invalid-output');
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      if ((size += chunk.length) > 2_000_000) throw new ProcessFailure('output-limit');
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch (error) {
    if (signal.aborted)
      throw new ProcessFailure(signal.reason?.name === 'TimeoutError' ? 'timeout' : 'cancelled');
    if (error instanceof ProcessFailure) throw error;
    throw new ProcessFailure(error instanceof SyntaxError ? 'invalid-output' : 'unavailable');
  }
}

export async function models(config: Configuration, signal: AbortSignal): Promise<string[]> {
  const ollama = config.provider === 'ollama';
  const result = await request(
    ollama ? config.base.replace(/\/v1$/, '') + '/api/tags' : config.base + '/models',
    config,
    signal,
  );
  const items = ollama ? result?.models : result?.data;
  if (!Array.isArray(items)) throw new ProcessFailure('invalid-output');
  return items
    .map((item) => (ollama ? item?.name : item?.id))
    .filter((name) => typeof name === 'string' && name.length <= 200)
    .slice(0, 500);
}

export async function generate(
  config: Configuration,
  instructions: string,
  schema: object,
  signal: AbortSignal,
) {
  const { provider, base, model } = config;
  const text =
    'Output a JSON object following this JSON schema: ' + JSON.stringify(schema) + '\n' + instructions;
  const messages = [{ role: 'user', content: text }];
  let value: unknown;
  if (provider === 'anthropic') {
    const result = await request(base + '/messages', config, signal, {
      model,
      // Grouping a full news cycle, including any thinking, does not fit in 8192.
      max_tokens: 32000,
      messages,
    });
    value = Array.isArray(result?.content)
      ? result.content.find((item: { type: string }) => item?.type === 'text')?.text
      : null;
  } else if (provider === 'gemini') {
    const result = await request(
      base + '/models/' + encodeURIComponent(model) + ':generateContent',
      config,
      signal,
      {
        contents: [{ role: 'user', parts: [{ text }] }],
        generationConfig: { responseMimeType: 'application/json' },
      },
    );
    const parts = result?.candidates?.[0]?.content?.parts;
    value = Array.isArray(parts)
      ? parts
          .filter((p: { thought?: boolean }) => !p?.thought)
          .map((p: { text?: string }) => p?.text)
          .join('')
      : null;
  } else {
    const output = ['openai', 'ollama', 'lmstudio'].includes(provider)
      ? { response_format: { type: 'json_schema', json_schema: { name: 'briefing', schema, strict: true } } }
      : ['custom', 'openrouter'].includes(provider)
        ? {}
        : { response_format: { type: 'json_object' } };
    const result = await request(base + '/chat/completions', config, signal, {
      model,
      messages,
      stream: false,
      ...output,
    });
    value = result?.choices?.[0]?.message?.content;
  }
  try {
    if (typeof value !== 'string') throw new Error();
    const parsed = JSON.parse(value.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    return parsed as Record<string, unknown>;
  } catch {
    throw new ProcessFailure('invalid-output');
  }
}
