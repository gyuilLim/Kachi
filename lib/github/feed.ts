import { getSqlite } from '../pigeon/local-database.ts';
import { HttpError } from '../pigeon/server.ts';
import { parseTrending } from './parser.ts';
import { localizeGithubFeed } from './localize.ts';
import type { GithubFeed, TrendingPeriod } from './types.ts';
import { githubTranslations, type GithubTranslations } from './auto-translations.ts';

const requests = new Map<TrendingPeriod, Promise<GithubFeed>>();
const maxAge = 15 * 60_000;
const minimumRefreshAge = 60_000;

function cachedFeed(period: TrendingPeriod): GithubFeed | null {
  const row = getSqlite().prepare('SELECT data FROM github_cache WHERE key = ?').get(`feed:${period}`);
  try {
    const feed = row ? JSON.parse(String(row.data)) as GithubFeed : null;
    return feed?.period === period && Array.isArray(feed.projects) && feed.projects.length && Number.isFinite(Date.parse(feed.fetchedAt)) ? localizeGithubFeed(feed) : null;
  } catch { return null; }
}

async function readPage(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('GitHub 응답이 비어 있어요.');
  const chunks: Uint8Array[] = []; let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read(); if (done) break;
      size += value.length;
      if (size > 2_000_000) throw new Error('GitHub 응답 크기가 예상보다 커요.');
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  const buffer = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.length; }
  return new TextDecoder().decode(buffer);
}

async function sourceFeed(period: TrendingPeriod, refresh = false): Promise<GithubFeed> {
  if (!['daily', 'weekly'].includes(period)) throw new HttpError(400, '오늘 또는 이번 주를 선택해주세요.');
  const cached = cachedFeed(period);
  if (cached && Date.now() - Date.parse(cached.fetchedAt) < (refresh ? minimumRefreshAge : maxAge)) return cached;
  const pending = requests.get(period); if (pending) return pending;
  const request = (async () => {
    try {
      const sourceUrl = `https://github.com/trending?since=${period}`;
      const response = await fetch(sourceUrl, { redirect: 'error', signal: AbortSignal.timeout(12_000), headers: { 'User-Agent': 'CarrierPigeon/1.0 (personal GitHub trending reader)', Accept: 'text/html' } });
      if (!response.ok) { await response.body?.cancel(); throw new Error(`GitHub 응답 오류 (${response.status})`); }
      const projects = parseTrending(await readPage(response));
      const feed = localizeGithubFeed({ period, fetchedAt: new Date().toISOString(), sourceUrl, projects, stale: false, warning: null });
      getSqlite().prepare('INSERT INTO github_cache (key, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at').run(`feed:${period}`, JSON.stringify(feed), feed.fetchedAt);
      return feed;
    } catch (error) {
      if (cached) return { ...cached, stale: true, warning: 'GitHub에 연결하지 못해 마지막으로 확인한 목록을 보여주고 있어요. 확인 시각을 참고해주세요.' };
      throw new HttpError(502, error instanceof Error && error.name !== 'TimeoutError' ? error.message : 'GitHub 응답이 늦어지고 있어요. 잠시 후 다시 확인해주세요.');
    } finally { requests.delete(period); }
  })();
  requests.set(period, request);
  return request;
}

export async function getGithubFeed(period: TrendingPeriod, refresh = false, translations: GithubTranslations | null = githubTranslations()): Promise<GithubFeed> {
  const feed = await sourceFeed(period, refresh);
  return translations ? translations.localize(feed, refresh) : feed;
}
