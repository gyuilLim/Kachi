import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { validRepo } from '../github/readme.ts';
import { canonicalIssueUrl, plainText, readPublic } from '../issues/sources.ts';
import type { RepoEntry } from './types.ts';

const value = (input: unknown): string => typeof input === 'string' ? input : input && typeof input === 'object' && '#text' in input ? String(input['#text']) : '';
const rows = <T>(input: T | T[] | undefined): T[] => input === undefined ? [] : Array.isArray(input) ? input : [input];
export const isPrerelease = (version: string) => /(?:^|[-._\d])(?:alpha|beta|canary|dev|insiders?|next|nightly|pre|preview|rc|snapshot)(?:$|[-._\d])/i.test(version);
// Commit trailers hold personal email addresses, which the model does not need.
const withoutPeople = (text: string) => text.replace(/^[ \t]*(?:signed-off-by|co-authored-by|reviewed-by|acked-by|tested-by|reported-by|cc):.*$/gim, '').replace(/<?[\w.+-]+@[\w-]+(?:\.[\w-]+)+>?/g, '');
// Keep line breaks: release notes are mostly lists.
const notes = (html: string) => html.split(/(?=<(?:li|p|h[1-6]|br|tr)\b)/i).map(part => plainText(part)).filter(Boolean).join('\n');

export type RepoFeedKind = 'releases' | 'commits';
// These public feeds need no token and do not count toward the GitHub API limit of 60 requests an hour.
export const repoFeedUrl = (repo: string, kind: RepoFeedKind) => `https://github.com/${repo}/${kind}.atom`;
export function parseRepoFeed(kind: RepoFeedKind, raw: string, now = Date.now()): { repo: string; entries: RepoEntry[] } {
  if (/<!DOCTYPE|<!ENTITY/i.test(raw) || XMLValidator.validate(raw) !== true) throw new Error('Invalid repository feed');
  const feed = new XMLParser({ ignoreAttributes: false, processEntities: false, htmlEntities: false, removeNSPrefix: true }).parse(raw).feed;
  const link = (entry: { link?: unknown }) => canonicalIssueUrl(rows(entry?.link as Record<string, unknown> | Record<string, unknown>[] | undefined).find(item => item?.['@_rel'] === 'alternate')?.['@_href']);
  const home = feed && link(feed), repo = home ? new URL(home).pathname.split('/').slice(1, 3).join('/') : '';
  if (!home || new URL(home).hostname !== 'github.com' || !validRepo(repo)) throw new Error('Unexpected repository feed');
  const prefix = `https://github.com/${repo}/${kind === 'releases' ? 'releases/tag/' : 'commit/'}`.toLowerCase();
  const entries: RepoEntry[] = [];
  for (const entry of rows<Record<string, unknown>>(feed.entry).slice(0, 30)) {
    const url = link(entry), published = Date.parse(value(entry.updated)), title = plainText(value(entry.title)).slice(0, 300);
    if (!url?.toLowerCase().startsWith(prefix) || !title || !Number.isFinite(published) || published > now + 300_000) continue;
    const html = plainEntities(value(entry.content));
    entries.push({ title, url, publishedAt: new Date(published).toISOString(), version: kind === 'releases' ? decodeURIComponent(url.slice(prefix.length)).slice(0, 120) : null,
      notes: kind === 'releases' ? withoutPeople(notes(html)).slice(0, 16_000).trim() : withoutPeople(html.replace(/<[^>]+>/g, '')).replace(/\n{2,}/g, '\n').slice(0, 900).trim() });
  }
  return { repo, entries: entries.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)) };
}
// Atom stores its HTML escaped once.
function plainEntities(text: string) {
  return text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}
export async function fetchRepoFeed(repo: string, kind: RepoFeedKind, signal: AbortSignal) {
  if (!validRepo(repo)) throw new Error('Invalid repository');
  return parseRepoFeed(kind, await readPublic(repoFeedUrl(repo, kind), ['github.com'], signal, 'application/atom+xml'));
}
