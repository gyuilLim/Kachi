import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DELETE, GET, PATCH, POST } from '../app/api/repos/route.ts';
import { setBriefingLanguage } from '../lib/i18n/briefing.ts';
import { closeLocalDatabase, getSqlite } from '../lib/pigeon/local-database.ts';
import { validateRepoBrief, type RepoBrief } from '../lib/repos/curation.ts';
import { ReposService } from '../lib/repos/service.ts';
import { isPrerelease, parseRepoFeed, type fetchRepoFeed } from '../lib/repos/sources.ts';
import { followRepo, listRepos, repoName, unfollowRepo, updateRepo } from '../lib/repos/store.ts';
import type { RepoEntry, RepoStory } from '../lib/repos/types.ts';
import { ProcessFailure } from '../lib/research/process-error.ts';
import { getSaved, saveItem } from '../lib/saved/store.ts';
import { validateSave } from '../lib/saved/validation.ts';

const at = (hoursAgo: number) => new Date(Date.now() - hoursAgo * 3_600_000).toISOString();
const release = (version: string, hoursAgo: number, notes = 'Adds a new option and fixes a crash on reload.'): RepoEntry => ({ title: version, version, url: 'https://github.com/example/tool/releases/tag/' + version, publishedAt: at(hoursAgo), notes });
const commit = (sha: string, hoursAgo: number): RepoEntry => ({ title: 'Fix ' + sha, version: null, url: 'https://github.com/example/tool/commit/' + sha, publishedAt: at(hoursAgo), notes: 'Fix ' + sha });
const brief: RepoBrief = { summary: '새 옵션을 추가하고 오류를 고쳤어요.', points: ['새 옵션을 추가했어요.'], caveat: null, impact: 'features' };
async function fixture(work: () => Promise<void>) {
  const data = process.env.KACHI_DATA_DIR, disabled = process.env.KACHI_DISABLE_BACKGROUND, directory = mkdtempSync(join(tmpdir(), 'kachi-repos-'));
  process.env.KACHI_DATA_DIR = directory; delete process.env.KACHI_DISABLE_BACKGROUND;
  try { await work(); } finally {
    setBriefingLanguage('ko'); closeLocalDatabase(); rmSync(directory, { recursive: true, force: true });
    if (data === undefined) delete process.env.KACHI_DATA_DIR; else process.env.KACHI_DATA_DIR = data;
    if (disabled === undefined) delete process.env.KACHI_DISABLE_BACKGROUND; else process.env.KACHI_DISABLE_BACKGROUND = disabled;
  }
}
function setup(runner?: (kind: RepoStory['kind'], entries: RepoEntry[], language: string) => Promise<RepoBrief>) {
  const state = { releases: [] as RepoEntry[], commits: [] as RepoEntry[], offline: false, calls: [] as string[] };
  const fetcher: typeof fetchRepoFeed = async (repo, kind) => { if (state.offline) throw new Error('offline'); return { repo, entries: structuredClone(state[kind]) }; };
  const service = new ReposService(fetcher, async (_repo, kind, entries, _signal, language) => { state.calls.push(kind + ':' + entries.map(entry => entry.version || entry.title).join(',')); return runner ? runner(kind, entries, language!) : brief; });
  // Pretend the last check was long enough ago.
  const check = async () => { for (const { id } of listRepos()) (service as unknown as { attempted: Map<string, number> }).attempted.set(id, 0); service.get(); await service.idle(); return service.get(); };
  return { state, service, check };
}
const atom = (kind: 'releases' | 'commits', entries: string, repo = 'Example/Tool') => `<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/"><link type="text/html" rel="alternate" href="https://github.com/${repo}/${kind}"/><link type="application/atom+xml" rel="self" href="https://github.com/${repo}/${kind}.atom"/><title>Feed</title>${entries}</feed>`;
const entry = (path: string, title: string, content: string) => `<entry><updated>2026-12-30T10:00:00Z</updated><link rel="alternate" type="text/html" href="https://github.com/Example/Tool/${path}"/><title>${title}</title><content type="html">${content}</content></entry>`;

test('repository names come from addresses or owner/name, never from other sites', () => {
  for (const value of ['example/tool', ' https://github.com/example/tool ', 'github.com/example/tool.git', 'http://www.github.com/example/tool/releases?page=2#top']) assert.equal(repoName(value), 'example/tool', value);
  for (const value of ['', 'example', 'example/tool/extra', 'https://gitlab.com/example/tool', 'https://github.com/example', 'example/..', 'https://github.com.evil.test/example/tool']) assert.equal(repoName(value), null, value);
  for (const version of ['v2.0.0-rc1', '16.6.0-canary.42', 'v1.0.0-beta.2', '3.0a-dev', 'nightly']) assert.ok(isPrerelease(version), version);
  for (const version of ['v2.11.9', '2027-01-01', 'release-5', 'v1.2.3-lts', 'previewer']) assert.ok(!isPrerelease(version), version);
});

test('feeds keep links, versions and list structure, and drop personal data and foreign links', () => {
  const html = '&lt;h2&gt;Breaking&lt;/h2&gt;&lt;ul&gt;&lt;li&gt;Removed &lt;code&gt;old&lt;/code&gt; &amp;amp; renamed&lt;/li&gt;&lt;li&gt;Second&lt;/li&gt;&lt;/ul&gt;&lt;script&gt;alert(1)&lt;/script&gt;';
  const parsed = parseRepoFeed('releases', atom('releases', entry('releases/tag/v1%2B2', 'Release 1', html) + entry('releases/tag/v0', 'Old', '').replace('github.com/Example', 'github.com/Other')));
  assert.equal(parsed.repo, 'Example/Tool'); assert.equal(parsed.entries.length, 1);
  assert.equal(parsed.entries[0].version, 'v1+2'); assert.equal(parsed.entries[0].notes, 'Breaking\nRemoved old & renamed\nSecond');
  const commits = parseRepoFeed('commits', atom('commits', entry('commit/' + 'a'.repeat(40), 'Fix reload', '&lt;pre&gt;Fix reload\n\nDetails.\nSigned-off-by: Someone &amp;lt;someone@example.com&amp;gt;\nAsk me@example.com&lt;/pre&gt;')));
  assert.match(commits.entries[0].notes, /Details\./); assert.doesNotMatch(commits.entries[0].notes, /example\.com|Signed-off/); assert.equal(commits.entries[0].version, null);
  assert.throws(() => parseRepoFeed('releases', '<!DOCTYPE x><feed/>')); assert.throws(() => parseRepoFeed('releases', '<html></html>'));
  assert.throws(() => parseRepoFeed('releases', atom('releases', '').replaceAll('https://github.com/', 'https://evil.test/')));
});

test('only new or edited releases are summarized, and pre-releases are optional', () => fixture(async () => {
  const { state, service, check } = setup(); const repo = followRepo({ repo: 'example/tool', commits: false, prereleases: false });
  state.releases = [release('v3.0.0-rc1', 1), release('v2.3.0', 10), release('v2.2.0', 20), release('v2.1.0', 30), release('v2.0.0', 40)];
  try {
    const first = await check();
    assert.deepEqual(first.items.map(item => item.name), ['tool v2.3.0', 'tool v2.2.0', 'tool v2.1.0']); assert.equal(first.statuses[0].status, 'ok'); assert.equal(first.items[0].impact, 'features');
    assert.ok(!('hash' in first.items[0]));
    await check(); assert.equal(state.calls.length, 3);
    state.releases.splice(1, 0, release('v2.4.0', 2)); state.releases[2] = { ...state.releases[2], notes: 'Corrected notes for this release.' };
    const second = await check(); assert.deepEqual(state.calls.slice(3), ['release:v2.4.0', 'release:v2.3.0']); assert.equal(second.items.length, 4);
    updateRepo(repo.id, { commits: false, prereleases: true }); service.invalidate(repo.id);
    assert.equal((await check()).items[0].version, 'v3.0.0-rc1');
    updateRepo(repo.id, { commits: false, prereleases: false }); service.invalidate(repo.id);
    assert.equal((await check()).items[0].version, 'v2.4.0');
  } finally { await service.shutdown(); }
}));

test('commits are summarized at most once a day and only when new', () => fixture(async () => {
  const { state, service, check } = setup(); const repo = followRepo({ repo: 'example/tool', commits: true, prereleases: false });
  state.commits = [commit('b', 5), commit('a', 50), commit('old', 24 * 30)];
  try {
    const first = await check(); assert.deepEqual(state.calls, ['commits:Fix b,Fix a']); assert.equal(first.items[0].kind, 'commits'); assert.equal(first.items[0].sources.length, 2);
    state.commits.unshift(commit('c', 1)); await check(); assert.equal(state.calls.length, 1);
    const key = 'repos:feed:' + repo.id, saved = JSON.parse(String(getSqlite().prepare('SELECT data FROM github_cache WHERE key=?').get(key)!.data));
    getSqlite().prepare('UPDATE github_cache SET data=? WHERE key=?').run(JSON.stringify({ ...saved, commitsAt: at(25) }), key);
    const next = await check(); assert.equal(state.calls[1], 'commits:Fix c'); assert.equal(next.items.length, 2);
    updateRepo(repo.id, { commits: false, prereleases: false }); service.invalidate(repo.id); assert.equal((await check()).items.length, 0);
  } finally { await service.shutdown(); }
}));

test('a failed summary does not block others, retries are bounded and outages keep earlier updates', () => fixture(async () => {
  let failure: Error | null = new ProcessFailure('invalid-output');
  const { state, service, check } = setup(async (_kind, entries) => { if (failure && entries[0].version === 'v2.0.0') throw failure; return brief; });
  followRepo({ repo: 'example/tool', commits: false, prereleases: false }); state.releases = [release('v2.0.0', 1), release('v1.0.0', 2), release('v0.9.0', 3, '')];
  try {
    const first = await check(); assert.deepEqual(first.items.map(item => item.status), ['failed', 'completed', 'completed']);
    assert.match(first.items[2].summary, /릴리스 노트가 없어요/); assert.ok(!state.calls.includes('release:v0.9.0'));
    for (let i = 0; i < 5; i++) await check(); assert.equal(state.calls.filter(call => call === 'release:v2.0.0').length, 3);
    failure = new ProcessFailure('rate-limit'); state.releases[0] = release('v2.0.0', 1, 'Edited notes with more detail.');
    const limited = await check(); assert.equal(limited.error, 'rate-limit'); assert.equal(limited.items.length, 3);
    failure = null; const recovered = await check(); assert.equal(recovered.error, null); assert.equal(recovered.items[0].status, 'completed');
    state.offline = true; const offline = await check(); assert.equal(offline.statuses[0].status, 'failed'); assert.equal(offline.items.length, 3);
  } finally { await service.shutdown(); }
}));

test('unfollowing during a check cannot bring updates back, and each language has its own summaries', () => fixture(async () => {
  let release_ = () => {}, started = () => {}; let gate: Promise<void> | null = null;
  const { state, service, check } = setup(async (_kind, _entries, language) => { started(); if (gate) await gate; return language === 'en' ? { ...brief, summary: 'Adds a new option.', points: [] } : brief; });
  state.releases = [release('v1.0.0', 1)]; const repo = followRepo({ repo: 'example/tool', commits: false, prereleases: false });
  try {
    await check(); setBriefingLanguage('en'); assert.equal((await check()).items[0].summary, 'Adds a new option.');
    setBriefingLanguage('ko'); assert.equal(service.get().items[0].summary, brief.summary); await service.idle(); assert.equal(state.calls.length, 2);
    gate = new Promise<void>(resolve => { release_ = resolve; }); const running = new Promise<void>(resolve => { started = resolve; });
    state.releases.unshift(release('v2.0.0', 0)); const checking = check(); await running;
    unfollowRepo(repo.id); service.invalidate(repo.id); release_(); await checking; await service.idle();
    assert.equal(service.get().items.length, 0); assert.equal(getSqlite().prepare("SELECT count(*) n FROM github_cache WHERE key LIKE '%repos:feed:%'").get()!.n, 0);
  } finally { release_(); await service.shutdown(); }
}));

test('summaries must match the briefing language and shape', () => {
  assert.ok(validateRepoBrief(brief)); assert.throws(() => validateRepoBrief(brief, 'en')); assert.throws(() => validateRepoBrief({ ...brief, impact: 'huge' }));
  assert.throws(() => validateRepoBrief({ ...brief, url: 'https://example.com' })); assert.throws(() => validateRepoBrief({ ...brief, points: Array(7).fill(brief.points[0]) }));
});

test('saved updates survive unfollowing', () => fixture(async () => {
  const { state, service, check } = setup(); state.releases = [release('v1.0.0', 1)]; const repo = followRepo({ repo: 'example/tool', commits: false, prereleases: false });
  try {
    const item = (await check()).items[0], saved = saveItem(validateSave({ kind: 'repos', item })); unfollowRepo(repo.id);
    const kept = getSaved(saved.id); assert.ok(kept?.kind === 'repos'); assert.equal(kept.item.summary, brief.summary); assert.equal(kept.item.sources[0].url, state.releases[0].url);
  } finally { await service.shutdown(); }
}));

test('the API follows public repositories once and rejects unreadable, foreign and invalid requests', t => fixture(async () => {
  process.env.KACHI_DISABLE_BACKGROUND = '1';
  t.mock.method(globalThis, 'fetch', async (url: string) => url.toLowerCase() === 'https://github.com/example/tool/releases.atom' ? new Response(atom('releases', '')) : new Response('Not Found', { status: 404 }));
  const send = (method: string, input?: unknown, id = '', origin = 'http://127.0.0.1:3000') => new Request('http://127.0.0.1:3000/api/repos?lang=en' + (id ? '&id=' + id : ''), { method, headers: { 'Content-Type': 'application/json', origin }, ...(input ? { body: JSON.stringify(input) } : {}) });
  const options = { commits: false, prereleases: false };
  assert.equal((await POST(send('POST', { repo: 'example/tool', ...options }, '', 'https://other.test'))).status, 403);
  assert.equal((await POST(send('POST', { repo: 'https://gitlab.com/example/tool', ...options }))).status, 400);
  const missing = await POST(send('POST', { repo: 'example/private', ...options })); assert.equal(missing.status, 422); assert.match((await missing.json() as { error: string }).error, /public/);
  const added = await POST(send('POST', { repo: 'https://github.com/example/tool', ...options })); assert.equal(added.status, 201);
  const { repo } = await added.json() as { repo: { id: string; repo: string } }; assert.equal(repo.repo, 'Example/Tool');
  assert.equal((await POST(send('POST', { repo: 'EXAMPLE/tool', ...options }))).status, 409);
  assert.equal((await PATCH(send('PATCH', { commits: true, prereleases: false }, repo.id))).status, 200); assert.equal(listRepos()[0].commits, true);
  const feed = await (await GET(send('GET'))).json() as { repos: unknown[]; items: unknown[] }; assert.equal(feed.repos.length, 1); assert.equal(feed.items.length, 0);
  assert.equal((await DELETE(send('DELETE', undefined, repo.id))).status, 200); assert.equal((await DELETE(send('DELETE', undefined, repo.id))).status, 404);
}));
