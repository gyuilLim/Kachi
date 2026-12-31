import { message } from '../i18n/catalog.ts';
import { languageOf } from '../i18n/languages.ts';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
export async function requireUser(request?: Request): Promise<string> {
  if (request && request.method !== 'GET') {
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) throw new HttpError(403, '이 페이지에서 다시 시도해주세요.');
    if (request.headers.get('sec-fetch-site') === 'cross-site') throw new HttpError(403, '허용되지 않은 요청이에요.');
  }
  return 'local';
}
export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
}
export function failure(error: unknown, request?: Request) {
  const language = languageOf(request && new URL(request.url).searchParams.get('lang'));
  if (error instanceof HttpError) {
    const translated = message(language, error.message);
    return json({ error: language !== 'ko' && translated === error.message ? message(language, '요청을 처리하지 못했어요.') : translated }, error.status);
  }
  if (error instanceof Error && error.name === 'ZodError') return json({ error: message(language, '입력 내용을 확인해주세요.') }, 400);
  console.error('Kachi request failed:', error instanceof Error ? error.name : 'unknown error');
  return json({ error: message(language, '요청을 처리하지 못했어요.') }, 500);
}
export async function body(request: Request) {
  const raw = await request.text(); if (raw.length > 24_000) throw new HttpError(413, '입력이 너무 길어요.');
  try { return JSON.parse(raw); } catch { throw new HttpError(400, '입력 형식이 올바르지 않아요.'); }
}
