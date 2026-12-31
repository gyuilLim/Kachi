import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { parseHTML } from 'linkedom';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { getSqlite } from '../pigeon/local-database.ts';
import type { IssueArticle, IssueSourceId, IssueSourceStatus } from './types.ts';

export type IssueSource = { id: IssueSourceId; name: string; url: string; hosts: string[] };
export const issueSources: IssueSource[] = [
  { id: 'aitimes', name: 'AI타임스', url: 'https://www.aitimes.com/rss/allArticle.xml', hosts: ['www.aitimes.com'] },
  { id: 'decoder', name: 'The Decoder', url: 'https://the-decoder.com/feed/', hosts: ['the-decoder.com'] },
  { id: 'geeknews', name: 'GeekNews', url: 'https://news.hada.io/rss/news', hosts: ['news.hada.io', 'feeds.feedburner.com'] },
];
export const digest = (text: string) => createHash('sha256').update(text).digest('hex');
const rows = <T>(value: T | T[] | undefined): T[] => value === undefined ? [] : Array.isArray(value) ? value : [value];
const value = (text: unknown): string => typeof text === 'string' ? text : typeof text === 'object' && text !== null && '#text' in text ? String(text['#text']) : '';
export function plainText(input: string) {
  let output = input;
  // Atom encodes its HTML as XML text; RSS CDATA already contains HTML.
  for (let pass = 0; pass < 2; pass++) {
    const { document } = parseHTML(`<div>${output}</div>`);
    document.querySelectorAll('script,style,nav,footer,aside,form').forEach(node => node.remove());
    document.querySelectorAll('p,li,h1,h2,h3,br').forEach(node => { node.append(' '); });
    output = document.documentElement?.textContent?.replace(/\s+/g, ' ').trim() || '';
    if (!/<\/?(?:div|p|ul|ol|li|a|strong|em|br|span|script|style|h[1-6])\b/i.test(output)) break;
  }
  return output;
}
export function canonicalIssueUrl(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  try {
    const url = new URL(input.replace(/&amp;/g, '&'));
    if (url.protocol !== 'https:' || url.username || url.password || url.port || isIP(url.hostname) || !url.hostname.includes('.') || /(?:^|\.)(?:localhost|local|internal|test)$/.test(url.hostname)) return null;
    for (const key of [...url.searchParams.keys()]) if (/^utm_|^fbclid$|^gclid$/i.test(key)) url.searchParams.delete(key);
    url.hash = ''; url.searchParams.sort(); return url.href;
  } catch { return null; }
}
function date(input: unknown, source: IssueSourceId): string | null {
  let text = value(input);
  if (source === 'aitimes' && /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(text)) text = text.replace(' ', 'T') + '+09:00';
  return text && Number.isFinite(Date.parse(text)) ? new Date(text).toISOString() : null;
}
const ai = /\bAI\b|\bLLMs?\b|\bGPT\b|OpenAI|Anthropic|Claude|Codex|Gemini|DeepSeek|Qwen|ChatGPT|DeepMind|neural|machine learning|language model|인공지능|생성형|에이전트|챗봇|언어모델|언어 모델|제미나이|클로드|딥시크|큐원|챗지피티|오픈AI/i;
export function articlePriority(article: IssueArticle) {
  return /수능|만점|올림피아드|benchmark|실험|취약|탈옥|사고|유출|환각|논쟁|오류|시험|기록|에이전트|agent|experiment|vulnerab|failure|hallucinat|exam|record|surveillance/i.test(article.title) ? 2 : 0;
}
export function parseIssueFeed(spec: IssueSource, raw: string, now = Date.now()): IssueArticle[] {
  if (/<!DOCTYPE|<!ENTITY/i.test(raw) || XMLValidator.validate(raw) !== true) throw new Error('Invalid issue feed');
  const parsed = new XMLParser({ ignoreAttributes: false, processEntities: false, removeNSPrefix: true }).parse(raw);
  const atom = parsed.feed;
  if (!atom && !parsed.rss?.channel) throw new Error('Missing issue feed');
  const entries = atom ? rows(atom.entry) : rows(parsed.rss.channel.item);
  if (entries.length > 300) throw new Error('Unexpected issue feed size');
  const found = new Map<string, IssueArticle>();
  for (const entry of entries) {
    const link = atom ? rows(entry.link).find((item: { '@_rel'?: string }) => !item['@_rel'] || item['@_rel'] === 'alternate')?.['@_href'] || value(entry.id) : value(entry.link);
    const url = canonicalIssueUrl(link);
    const title = plainText(value(entry.title)).slice(0, 300);
    const publishedAt = date(atom ? entry.published || entry.updated : entry.pubDate, spec.id);
    const excerpt = plainText(value(atom ? entry.content || entry.summary : entry.description)).slice(0, 4500);
    if (!url || !spec.hosts.includes(new URL(url).hostname) || !title || !publishedAt || Date.parse(publishedAt) > now + 300_000 || Date.parse(publishedAt) < now - 7 * 86_400_000 || !ai.test(title + ' ' + excerpt)) continue;
    const id = digest(url).slice(0, 24);
    found.set(id, { id, source: spec.id, sourceName: spec.name, title, url, publishedAt, excerpt, coverage: 'feed' });
  }
  return [...found.values()].sort((a, b) => articlePriority(b) - articlePriority(a) || Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, spec.id === 'aitimes' ? 18 : 12);
}

export async function readPublic(url: string, hosts: string[], signal: AbortSignal, accept = 'application/rss+xml, application/atom+xml, text/html;q=0.9'): Promise<string> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const safe = canonicalIssueUrl(url);
    if (!safe || !hosts.includes(new URL(safe).hostname)) throw new Error('Issue source is not allowed');
    const response = await fetch(safe, { redirect: 'manual', signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]), headers: { 'User-Agent': 'CarrierPigeon/1.0 (personal AI news reader)', Accept: accept } });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const next = response.headers.get('location'); await response.body?.cancel();
      if (!next) throw new Error('Missing issue redirect'); url = new URL(next, safe).href; continue;
    }
    if (!response.ok) { await response.body?.cancel(); throw new Error('Issue source did not respond'); }
    const reader = response.body?.getReader(); if (!reader) throw new Error('Empty issue response');
    const chunks: Uint8Array[] = []; let size = 0;
    try {
      for (;;) { const part = await reader.read(); if (part.done) break; size += part.value.length; if (size > 3_000_000) throw new Error('Issue source too large'); chunks.push(part.value); }
    } finally { await reader.cancel().catch(() => {}); }
    const bytes = new Uint8Array(size); let position = 0; chunks.forEach(chunk => { bytes.set(chunk, position); position += chunk.length; });
    return new TextDecoder().decode(bytes);
  }
  throw new Error('Too many issue redirects');
}
export function extractArticle(raw: string, source: IssueSourceId): string {
  const { document } = parseHTML(raw);
  const article = document.querySelector(source === 'aitimes' ? '#article-view-content-div' : source === 'decoder' ? '.entry-content' : '.topic_contents');
  if (!article) return '';
  article.querySelectorAll('script,style,nav,footer,aside,form,.related-posts,.sharedaddy').forEach(node => node.remove());
  return plainText(article.innerHTML).slice(0, 6500);
}
export async function fetchIssueSource(spec: IssueSource, signal: AbortSignal): Promise<IssueArticle[]> {
  const articles = parseIssueFeed(spec, await readPublic(spec.url, spec.hosts, signal));
  let position = 0;
  await Promise.all(Array.from({ length: Math.min(3, articles.length) }, async () => {
    while (position < articles.length && !signal.aborted) {
      const index = position++; const article = articles[index];
      // Atom already carries GeekNews' public summary; do not fetch its outbound links.
      if (spec.id === 'geeknews') continue;
      const key = 'issues:article:v1:' + digest(article.url + '\0' + article.excerpt);
      try {
        const row = getSqlite().prepare('SELECT data,updated_at FROM github_cache WHERE key=?').get(key);
        let excerpt = row && Date.now() - Date.parse(String(row.updated_at)) < 15 * 60_000 ? String(row.data) : '';
        if (!excerpt) {
          excerpt = extractArticle(await readPublic(article.url, [new URL(spec.url).hostname], signal), spec.id);
          if (excerpt.length > article.excerpt.length) getSqlite().prepare('INSERT OR REPLACE INTO github_cache(key,data,updated_at) VALUES(?,?,?)').run(key, excerpt, new Date().toISOString());
        }
        if (excerpt.length > article.excerpt.length) articles[index] = { ...article, excerpt, coverage: 'article' };
      } catch { /* A restricted article remains usable as its explicitly labeled RSS excerpt. */ }
    }
  }));
  return articles;
}
export function issueSourceStatus(spec: IssueSource): IssueSourceStatus { return { id: spec.id, name: spec.name, url: spec.url, status: 'pending', checkedAt: null, count: 0 }; }
