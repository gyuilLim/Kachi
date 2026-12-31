import { parseHTML } from 'linkedom';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { canonicalIssueUrl, digest, plainText, readPublic } from '../issues/sources.ts';
import { getSqlite } from '../pigeon/local-database.ts';
import type { NewsArticle, NewsSource, NewsSourceStatus } from './types.ts';

export const newsSources: NewsSource[] = [
  { id: 'yna', name: '연합뉴스', region: 'korea', role: 'report', url: 'https://www.yna.co.kr/rss/news.xml', hosts: ['www.yna.co.kr','www.yna.kr'], limit: 60 },
  { id: 'khan', name: '경향신문', region: 'korea', role: 'report', url: 'https://www.khan.co.kr/rss/rssdata/total_news.xml', hosts: ['www.khan.co.kr'], limit: 30 },
  { id: 'bbc', name: 'BBC World', region: 'world', role: 'report', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', hosts: ['feeds.bbci.co.uk','www.bbc.co.uk','www.bbc.com','bbc.com'], limit: 25 },
  { id: 'guardian', name: 'The Guardian', region: 'world', role: 'report', url: 'https://www.theguardian.com/world/rss', hosts: ['www.theguardian.com'], limit: 25 },
  { id: 'aljazeera', name: 'Al Jazeera', region: 'world', role: 'report', url: 'https://www.aljazeera.com/xml/rss/all.xml', hosts: ['www.aljazeera.com'], limit: 25 },
  { id: 'google-kr', name: 'Google 뉴스 · 한국', region: 'korea', role: 'discovery', url: 'https://news.google.com/rss?hl=ko&gl=KR&ceid=KR:ko', hosts: ['news.google.com'], limit: 18 },
  { id: 'google-world', name: 'Google 뉴스 · 세계', region: 'world', role: 'discovery', url: 'https://news.google.com/rss/headlines/section/topic/WORLD?hl=en-US&gl=US&ceid=US:en', hosts: ['news.google.com'], limit: 18 },
];
const value = (input: unknown): string => typeof input === 'string' ? input : typeof input === 'object' && input !== null && '#text' in input ? String(input['#text']) : '';
export function wireOrigin(publisher: string, byline = '') {
  if (/\breuters\b|로이터/i.test(byline)) return 'Reuters';
  if (/associated press|\bAP\b|AP통신/i.test(byline)) return 'AP';
  if (/\bAFP\b/i.test(byline)) return 'AFP';
  if (/연합뉴스/.test(publisher) || /^연합뉴스$/.test(byline.trim())) return '연합뉴스';
  return publisher;
}
export function parseNewsFeed(spec: NewsSource, raw: string, now = Date.now()): NewsArticle[] {
  if (/<!DOCTYPE|<!ENTITY/i.test(raw) || XMLValidator.validate(raw) !== true) throw new Error('Invalid news RSS');
  const parsed = new XMLParser({ ignoreAttributes: false, processEntities: false, removeNSPrefix: true }).parse(raw);
  if (!parsed.rss?.channel) throw new Error('Missing news RSS channel');
  const entries = parsed.rss.channel.item === undefined ? [] : Array.isArray(parsed.rss.channel.item) ? parsed.rss.channel.item : [parsed.rss.channel.item];
  if (entries.length > 500) throw new Error('News feed size is unexpected');
  const articles = new Map<string, NewsArticle>();
  for (const [index, entry] of entries.entries()) {
    const url = canonicalIssueUrl(value(entry.link));
    const title = plainText(value(entry.title)).slice(0, 300);
    let timestamp = value(entry.pubDate || entry.date || entry.published || entry.updated);
    if (/^\d{4}-\d\d-\d\d \d\d:\d\d(?::\d\d)?$/.test(timestamp)) timestamp = timestamp.replace(' ', 'T') + '+09:00';
    if (!url || !spec.hosts.includes(new URL(url).hostname) || !title || !Number.isFinite(Date.parse(timestamp))) continue;
    const publishedAt = new Date(timestamp).toISOString();
    if (Date.parse(publishedAt) > now + 300_000 || Date.parse(publishedAt) < now - 7 * 86_400_000 || /^\[(?:사설|칼럼|부고|인사|동정|게시판)\]|\bopinion\s*[:|]|\beditorial\s*[:|]/i.test(title)) continue;
    const publisher = plainText(value(entry.source)) || spec.name;
    const id = digest(url).slice(0, 24);
    articles.set(id, { id, source: spec.id, sourceName: spec.name, publisher, origin: wireOrigin(publisher, value(entry.creator || entry.author)), region: spec.region, role: spec.role, title, url, publishedAt, excerpt: plainText(value(entry.description || entry.summary || entry['encoded'])).slice(0, 4000), coverage: 'feed', rank: index + 1 });
  }
  return [...articles.values()].slice(0, spec.limit);
}
export async function fetchNewsSource(spec: NewsSource, signal: AbortSignal) {
  return parseNewsFeed(spec, await readPublic(spec.url, spec.hosts, signal));
}
export function extractNewsBody(html: string, source: NewsArticle['source']) {
  const { document } = parseHTML(html);
  const selectors: Partial<Record<NewsArticle['source'], string>> = {
    yna: '.story-news.article, .story-news', khan: '#articleBody, .art_body, .article-body',
    bbc: 'article', guardian: '.article-body-commercial-selector, #maincontent', aljazeera: '.wysiwyg, .article__content',
  };
  const selector = selectors[source]; if (!selector) return '';
  const body = document.querySelector(selector); if (!body) return '';
  body.querySelectorAll('script,style,nav,footer,header,aside,form,figure,.related-posts,.ad-container,.comments').forEach(node => node.remove());
  return plainText(body.innerHTML).slice(0, 6500);
}
export async function enrichNewsArticles(articles: NewsArticle[], signal: AbortSignal): Promise<NewsArticle[]> {
  const output = [...articles]; let position = 0;
  await Promise.all(Array.from({ length: Math.min(4, output.length) }, async () => {
    while (position < output.length && !signal.aborted) {
      const index = position++; const item = output[index];
      const spec = newsSources.find(source => source.id === item.source);
      if (!spec || spec.role !== 'report' || item.role !== 'report') continue;
      const key = 'news:article:v1:' + digest(item.url + '\0' + item.publishedAt + '\0' + item.excerpt);
      try {
        const cached = getSqlite().prepare('SELECT data,updated_at FROM github_cache WHERE key=?').get(key);
        let text = cached && Date.now() - Date.parse(String(cached.updated_at)) < 900_000 ? String(cached.data) : '';
        if (!text) {
          text = extractNewsBody(await readPublic(item.url, spec.hosts, signal), item.source);
          if (text.length > item.excerpt.length) getSqlite().prepare('INSERT OR REPLACE INTO github_cache(key,data,updated_at) VALUES(?,?,?)').run(key, text, new Date().toISOString());
        }
        if (text.length > item.excerpt.length) output[index] = { ...item, excerpt: text, coverage: 'article' };
      } catch { /* A restricted article keeps its explicitly labeled RSS evidence. */ }
    }
  }));
  return output;
}
export function newsSourceStatus(spec: NewsSource): NewsSourceStatus { return { id: spec.id, name: spec.name, url: spec.url, region: spec.region, role: spec.role, status: 'pending', checkedAt: null, count: 0 }; }
