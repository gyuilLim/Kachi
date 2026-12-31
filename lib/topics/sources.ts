import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { canonicalIssueUrl, digest, plainText, readPublic } from '../issues/sources.ts';
import type { Topic, TopicEvidence, TopicSourceKind, TopicSourceStatus } from './types.ts';

const value = (input: unknown): string => typeof input === 'string' ? input : input && typeof input === 'object' && '#text' in input ? String(input['#text']) : '';
const rows = <T>(input: T | T[] | undefined): T[] => input === undefined ? [] : Array.isArray(input) ? input : [input];
const quoted = (word: string) => '"' + word.replace(/["\\\r\n]/g, ' ').trim() + '"';
export function topicSourceUrl(topic: Topic, kind: TopicSourceKind, now = Date.now()) {
  const since = new Date(now - 7 * 86400_000).toISOString().slice(0, 10);
  if (kind === 'news') {
    const url = new URL('https://news.google.com/rss/search');
    url.search = new URLSearchParams({ q: '(' + topic.keywords.map(quoted).join(' OR ') + ') when:7d', hl: 'en-US', gl: 'US', ceid: 'US:en' }).toString(); return url.href;
  }
  if (kind === 'research') {
    const url = new URL('https://export.arxiv.org/api/query');
    url.search = new URLSearchParams({ search_query: topic.keywords.map(word => 'all:' + quoted(word)).join(' OR '), start: '0', max_results: '12', sortBy: 'submittedDate', sortOrder: 'descending' }).toString(); return url.href;
  }
  const url = new URL('https://api.github.com/search/repositories');
  url.search = new URLSearchParams({ q: topic.keywords.map(quoted).join(' OR ') + ` pushed:>=${since} archived:false`, sort: 'stars', order: 'desc', per_page: '12' }).toString(); return url.href;
}
export function pendingTopicSources(topic: Topic): TopicSourceStatus[] {
  return topic.sources.map(kind => ({ kind, name: kind === 'news' ? 'Google News' : kind === 'research' ? 'arXiv' : 'GitHub', url: topicSourceUrl(topic, kind), status: 'pending', count: 0 }));
}
function evidence(kind: TopicSourceKind, title: unknown, link: unknown, date: unknown, excerpt: unknown, publisher: string, coverage: TopicEvidence['coverage'], now: number): TopicEvidence | null {
  const url = canonicalIssueUrl(link), heading = plainText(value(title)).slice(0, 300), timestamp = Date.parse(value(date));
  if (!url || !heading || !Number.isFinite(timestamp) || timestamp > now + 300_000 || timestamp < now - 7 * 86400_000) return null;
  if (kind === 'news' && new URL(url).hostname !== 'news.google.com') return null;
  if (kind === 'research' && !['arxiv.org', 'export.arxiv.org'].includes(new URL(url).hostname)) return null;
  if (kind === 'github' && new URL(url).hostname !== 'github.com') return null;
  return { id: digest(kind + '\0' + url).slice(0, 24), kind, title: heading, url, publishedAt: new Date(timestamp).toISOString(), excerpt: plainText(value(excerpt)).slice(0, 3500), publisher, coverage };
}
export function parseTopicSource(kind: TopicSourceKind, raw: string, now = Date.now()): TopicEvidence[] {
  const found: TopicEvidence[] = [];
  if (kind === 'github') {
    const parsed = JSON.parse(raw) as { items?: Array<Record<string, unknown>>; incomplete_results?: boolean };
    if (!Array.isArray(parsed.items) || parsed.items.length > 100) throw new Error('Invalid repository search');
    for (const item of parsed.items.slice(0, 12)) {
      const next = evidence(kind, item.full_name, item.html_url, item.pushed_at, item.description || item.full_name, 'GitHub', 'metadata', now);
      if (next) found.push(next);
    }
  } else {
    if (/<!DOCTYPE|<!ENTITY/i.test(raw) || XMLValidator.validate(raw) !== true) throw new Error('Invalid topic feed');
    const parsed = new XMLParser({ ignoreAttributes: false, processEntities: false, removeNSPrefix: true }).parse(raw);
    const entries = kind === 'news' ? parsed.rss?.channel?.item : parsed.feed?.entry;
    if (!(kind === 'news' ? parsed.rss?.channel : parsed.feed)) throw new Error('Missing topic feed');
    if (rows(entries).length > 300) throw new Error('Topic feed is too large');
    for (const item of rows<Record<string, unknown>>(entries).slice(0, 12)) {
      const link = kind === 'news' ? item.link : value(item.id).replace(/^http:/, 'https:');
      const next = evidence(kind, item.title, link, kind === 'news' ? item.pubDate : item.published, kind === 'news' ? item.title : item.summary, kind === 'news' ? plainText(value(item.source)).slice(0, 160) || 'Google News' : 'arXiv', kind === 'news' ? 'headline' : 'abstract', now);
      if (next) found.push(next);
    }
  }
  return [...new Map(found.map(item => [item.id, item])).values()];
}
let arxivQueue = Promise.resolve();
let arxivLastRequest = 0;
export async function fetchTopicSource(topic: Topic, kind: TopicSourceKind, signal: AbortSignal): Promise<TopicEvidence[]> {
  const url = topicSourceUrl(topic, kind);
  const read = async () => { signal.throwIfAborted(); return parseTopicSource(kind, await readPublic(url, [new URL(url).hostname], signal, kind === 'github' ? 'application/vnd.github+json' : undefined)); };
  if (kind !== 'research') return read();
  // arXiv asks clients to space requests; share one queue across all topics.
  const task = arxivQueue.then(async () => {
    const delay = Math.max(0, arxivLastRequest + 3100 - Date.now());
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    signal.throwIfAborted(); arxivLastRequest = Date.now(); return read();
  });
  arxivQueue = task.then(() => {}, () => {}); return task;
}
