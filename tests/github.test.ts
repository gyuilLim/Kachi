import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseCount, parseTrending } from '../lib/github/parser.ts';
import { reviewedSummary } from '../lib/github/reviewed.ts';
import { localizeGithubFeed } from '../lib/github/localize.ts';
import { getGithubFeed as getSourceFeed } from '../lib/github/feed.ts';
import { closeLocalDatabase, getSqlite } from '../lib/pigeon/local-database.ts';
import { GET, POST } from '../app/api/github/route.ts';
import type { GithubFeed } from '../lib/github/types.ts';
const getGithubFeed = (period: 'daily' | 'weekly', refresh = false) => getSourceFeed(period, refresh, null);

const row = (repo = 'sample/tool', description = 'A small development tool.') => `<article class="Box-row"><h2><a href="/${repo}"> ${repo.replace('/', ' / ')} </a></h2><p>${description}</p><div class="f6"><span itemprop="programmingLanguage">TypeScript</span><a href="/${repo}/stargazers">12,345</a><a href="/${repo}/forks">210</a><span class="float-sm-right">456 stars today</span></div></article>`;
const html = `<html><body><main>${row()}</main></body></html>`;

test('GitHub totals and period growth are parsed separately without inventing missing counts', () => {
  const projects = parseTrending(html);
  assert.equal(projects[0].fullName, 'sample/tool');
  assert.equal(projects[0].stars, 12345); assert.equal(projects[0].forks, 210); assert.equal(projects[0].starsGained, 456);
  assert.equal(projects[0].language, 'TypeScript'); assert.equal(projects[0].summary.kind, 'source');
  const missing = parseTrending('<article class="Box-row"><h2><a href="/sample/minimal">Minimal</a></h2></article>')[0];
  assert.equal(missing.starsGained, null); assert.equal(missing.stars, null); assert.equal(missing.language, null);
  assert.equal(parseCount('0'), 0); assert.equal(parseCount('1.2k'), 1200); assert.equal(parseCount('2.4m'), 2400000); assert.equal(parseCount('unknown'), null);
});

test('weekly counts and GitHub ranking are preserved instead of sorting by cumulative stars', () => {
  const projects = parseTrending(`${row('small/rising').replace('456 stars today', '1,200 stars this week')}${row('big/established')}`);
  assert.equal(projects[0].starsGained, 1200);
  assert.deepEqual(projects.map(p => [p.fullName, p.rank]), [['small/rising', 1], ['big/established', 2]]);
});

test('only repository links are accepted and duplicates do not create fake ranks', () => {
  const invalid = ['https://evil.example/a/b', '/sample/../secret', '/sample/..', '/sample/tool?next=evil'];
  const broken = invalid.map(href => `<article class="Box-row"><h2><a href="${href}">bad</a></h2></article>`).join('');
  const projects = parseTrending(broken + row() + row('SAMPLE/TOOL') + row('other/project'));
  assert.deepEqual(projects.map(p => p.rank), [1, 2]);
  assert.equal(projects[0].url, 'https://github.com/sample/tool');
  assert.throws(() => parseTrending('<html>Please sign in</html>'));
});

test('a reviewed Korean brief is invalidated when the upstream project introduction changes', () => {
  const description = 'Node Version Manager - POSIX-compliant bash script to manage multiple active node.js versions.';
  assert.equal(reviewedSummary('nvm-sh/nvm', description)?.kind, 'reviewed');
  assert.equal(reviewedSummary('nvm-sh/nvm', description + ' Changed.'), null);
  assert.equal(reviewedSummary('unknown/new', description), null);
});

test('translated introductions remain separate from README reviews and never survive a source change', () => {
  const projects = parseTrending(row('ChromeDevTools/chrome-devtools-mcp', 'Chrome DevTools for coding agents'));
  const feed: GithubFeed = { period: 'daily', fetchedAt: new Date().toISOString(), sourceUrl: 'https://github.com/trending?since=daily', projects, stale: false, warning: null };
  const localized = localizeGithubFeed(feed);
  assert.equal(localized.projects[0].summary.kind, 'translated');
  assert.equal(localized.projects[0].summary.reviewedAt, null);
  assert.match(localized.projects[0].summary.text, /개발자 도구/);
  assert.equal(localized.projects[0].summary.translation?.translatedAt, '2026-11-14');
  assert.equal(localized.projects[0].description, projects[0].description);
  assert.deepEqual(localizeGithubFeed(localized), localized);
  const changed = localizeGithubFeed({ ...localized, projects: [{ ...localized.projects[0], description: 'A different project introduction.' }] });
  assert.equal(changed.projects[0].summary.kind, 'source');
  assert.equal(changed.projects[0].summary.translation, undefined);
  assert.equal(changed.projects[0].summary.text, 'A different project introduction.');
});

test('new Korean translations apply to cached feeds without refetching or changing ranking and timestamps', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'pigeon-github-translation-'));
  const originalDirectory = process.env.KACHI_DATA_DIR; process.env.KACHI_DATA_DIR = directory;
  const originalFetch = globalThis.fetch;
  try {
    const projects = parseTrending(row('ChromeDevTools/chrome-devtools-mcp', 'Chrome DevTools for coding agents') + row('unknown/project'));
    const feed: GithubFeed = { period: 'daily', fetchedAt: new Date().toISOString(), sourceUrl: 'https://github.com/trending?since=daily', projects, stale: false, warning: null };
    getSqlite().prepare('INSERT INTO github_cache (key, data, updated_at) VALUES (?, ?, ?)').run('feed:daily', JSON.stringify(feed), feed.fetchedAt);
    globalThis.fetch = async () => { throw new Error('A cached translation must not refetch'); };
    const result = await getGithubFeed('daily');
    assert.equal(result.fetchedAt, feed.fetchedAt);
    assert.equal(result.stale, false);
    assert.equal(result.projects[0].summary.kind, 'translated');
    assert.match(result.projects[0].summary.text, /개발자 도구/);
    assert.deepEqual(result.projects.map(p => [p.fullName,p.rank,p.stars,p.starsGained]), projects.map(p => [p.fullName,p.rank,p.stars,p.starsGained]));
    assert.equal(result.projects[1].summary.kind, 'source');
  } finally {
    globalThis.fetch = originalFetch; closeLocalDatabase();
    if (originalDirectory === undefined) delete process.env.KACHI_DATA_DIR; else process.env.KACHI_DATA_DIR = originalDirectory;
    rmSync(directory, { recursive: true, force: true });
  }
});

test('feed requests share work, persist across reopening, throttle refresh, and retain prior data on upstream failure', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'pigeon-github-'));
  const originalDirectory = process.env.KACHI_DATA_DIR; process.env.KACHI_DATA_DIR = directory;
  const originalFetch = globalThis.fetch; let calls = 0;
  let release: () => void = () => {};
  const ready = new Promise<void>(resolve => { release = resolve; });
  try {
    globalThis.fetch = async (input) => {
      calls++; assert.equal(String(input), 'https://github.com/trending?since=daily');
      await ready; return new Response(html, { headers: { 'Content-Type': 'text/html' } });
    };
    const a = getGithubFeed('daily'); const b = getGithubFeed('daily'); release();
    const [first, second] = await Promise.all([a,b]); assert.deepEqual(first, second); assert.equal(calls, 1);
    assert.equal(first.projects[0].summary.text, 'A small development tool.');
    assert.equal((await getGithubFeed('daily', true)).fetchedAt, first.fetchedAt); assert.equal(calls, 1);
    closeLocalDatabase(); assert.equal((await getGithubFeed('daily')).projects[0].fullName, 'sample/tool'); assert.equal(calls, 1);
    const stale: GithubFeed = { ...first, fetchedAt: new Date(Date.now() - 3600000).toISOString() };
    getSqlite().prepare('UPDATE github_cache SET data = ? WHERE key = ?').run(JSON.stringify(stale), 'feed:daily');
    globalThis.fetch = async () => { calls++; return new Response('Wrong format', { status: 200 }); };
    const fallback = await getGithubFeed('daily');
    assert.equal(fallback.stale, true); assert.equal(fallback.fetchedAt, stale.fetchedAt); assert.ok(fallback.warning);
    assert.equal(fallback.projects.length, 1);
    assert.equal(JSON.parse(String(getSqlite().prepare('SELECT data FROM github_cache WHERE key = ?').get('feed:daily')!.data)).fetchedAt, stale.fetchedAt);
    await assert.rejects(getGithubFeed('weekly'), error => (error as { status?: number }).status === 502);
    assert.equal(getSqlite().prepare('SELECT data FROM github_cache WHERE key = ?').get('feed:weekly'), undefined);
  } finally {
    globalThis.fetch = originalFetch; closeLocalDatabase();
    if (originalDirectory === undefined) delete process.env.KACHI_DATA_DIR; else process.env.KACHI_DATA_DIR = originalDirectory;
    rmSync(directory, { recursive: true, force: true });
  }
});

test('the public feed endpoint rejects unsupported periods and other-site refresh requests', async () => {
  assert.equal((await GET(new Request('http://127.0.0.1:8914/api/github?period=monthly'))).status, 400);
  const request = new Request('http://127.0.0.1:8914/api/github', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://other.example' }, body: JSON.stringify({ period: 'daily' }) });
  assert.equal((await POST(request)).status, 403);
});
