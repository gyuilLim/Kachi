import englishMessages from '../i18n/messages.en.json' with { type: 'json' };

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
  const english = request && new URL(request.url).searchParams.get('lang') === 'en';
  if (error instanceof HttpError) return json({ error: english ? (englishMessages as Record<string,string>)[error.message] || 'The request could not be completed. Please try again.' : error.message }, error.status);
  if (error instanceof Error && error.name === 'ZodError') return json({ error: english ? 'Please check the input.' : '입력 내용을 확인해주세요.' }, 400);
  console.error('Kachi request failed:', error instanceof Error ? error.message : 'unknown error');
  return json({ error: english ? 'The request could not be completed. Your saved data is preserved.' : '요청을 처리하지 못했어요. 저장된 데이터는 유지돼요.' }, 500);
}
export async function body(request: Request) {
  const raw = await request.text(); if (raw.length > 24_000) throw new HttpError(413, '입력이 너무 길어요.');
  try { return JSON.parse(raw); } catch { throw new HttpError(400, '입력 형식이 올바르지 않아요.'); }
}
