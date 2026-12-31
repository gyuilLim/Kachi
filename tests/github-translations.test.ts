import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GithubTranslations } from '../lib/github/auto-translations.ts';
import { parseTrending } from '../lib/github/parser.ts';
import { getGithubFeed } from '../lib/github/feed.ts';
import { getSqlite, closeLocalDatabase } from '../lib/pigeon/local-database.ts';
import type { GithubFeed } from '../lib/github/types.ts';

function feed(description = '英文介绍。A small development tool.'): GithubFeed {
  return { period: 'daily', fetchedAt: new Date().toISOString(), sourceUrl: 'https://github.com/trending?since=daily', stale: false, warning: null, projects: parseTrending(`<article class="Box-row"><h2><a href="/sample/new">New</a></h2><p>${description}</p><a href="/sample/new/stargazers">123</a><span>12 stars today</span></article>`) };
}
async function fixture(work: () => Promise<void>) {
  const old = process.env.KACHI_DATA_DIR; const directory = mkdtempSync(join(tmpdir(), 'pigeon-auto-translation-'));
  process.env.KACHI_DATA_DIR = directory;
  try { await work(); }
  finally { closeLocalDatabase(); if (old === undefined) delete process.env.KACHI_DATA_DIR; else process.env.KACHI_DATA_DIR = old; rmSync(directory, { recursive: true, force: true }); }
}

test('new feed entries translate once, are shared across periods, and persist after reopening SQLite', async () => fixture(async () => {
  let calls = 0;
  const translations = new GithubTranslations(async items => { calls++; return items.map(item => ({ id: item.id, text: '작은 개발 도구예요.' })); });
  try {
    const source = feed(); const pending = translations.localize(source);
    assert.equal(pending.translationPending, 1); assert.equal(pending.projects[0].summary.translationStatus, 'pending');
    assert.ok(!pending.projects[0].summary.text.includes('英文'));
    translations.localize({ ...source, period: 'weekly' }); await translations.flush();
    const done = translations.localize(source);
    assert.equal(calls, 1); assert.equal(done.translationPending, 0); assert.equal(done.projects[0].summary.text, '작은 개발 도구예요.');
    assert.equal(done.projects[0].description, source.projects[0].description);
    assert.equal(done.fetchedAt, source.fetchedAt); assert.equal(done.projects[0].stars, 123); assert.equal(done.projects[0].starsGained, 12);
    closeLocalDatabase(); assert.equal(translations.localize(source).projects[0].summary.translation?.text, '작은 개발 도구예요.');
    const changed = translations.localize(feed('A different video editor.'));
    assert.equal(changed.translationPending, 1); assert.equal(changed.projects[0].summary.translation, undefined);
  } finally { await translations.shutdown(); }
}));

test('cached source feeds automatically receive completed translations without refreshing GitHub', async () => fixture(async () => {
  const translations = new GithubTranslations(async items => items.map(item => ({ id: item.id, text: '새 프로젝트 소개를 번역했어요.' })));
  try {
    const source = feed(); getSqlite().prepare('INSERT INTO github_cache (key,data,updated_at) VALUES (?,?,?)').run('feed:daily', JSON.stringify(source), source.fetchedAt);
    assert.equal((await getGithubFeed('daily', false, translations)).translationPending, 1);
    await translations.flush();
    const done = await getGithubFeed('daily', false, translations);
    assert.equal(done.projects[0].summary.kind, 'translated'); assert.equal(done.projects[0].summary.text, '새 프로젝트 소개를 번역했어요.');
    assert.equal(done.fetchedAt, source.fetchedAt);
  } finally { await translations.shutdown(); }
}));

test('untranslated or mismatched model output fails honestly and is not retried on every page request', async () => fixture(async () => {
  let calls = 0;
  const translations = new GithubTranslations(async items => { calls++; return items.map(item => ({ id: item.id, text: '仍然是中文' })); });
  try {
    const source = feed(); translations.localize(source); await translations.flush();
    const failed = translations.localize(source);
    assert.equal(failed.translationPending, 0); assert.equal(failed.translationFailed, 1);
    assert.equal(failed.projects[0].summary.translationStatus, 'failed'); assert.equal(failed.projects[0].summary.translation, undefined);
    translations.localize(source, true); await translations.flush(); assert.equal(calls, 1);
  } finally { await translations.shutdown(); }
  const wrong = new GithubTranslations(async () => [{ id: 'invented-id', text: '다른 프로젝트 번역이에요.' }]);
  const different = feed('Different original with mismatched output.');
  try { wrong.localize(different); await wrong.flush(); assert.equal(wrong.localize(different).translationFailed, 1); }
  finally { await wrong.shutdown(); }
}));

test('reviewed summaries, existing verified translations, Korean introductions and empty descriptions do not trigger translation', async () => fixture(async () => {
  let calls = 0;
  const translations = new GithubTranslations(async () => { calls++; return []; });
  try {
    for (const source of [feed('이미 한국어로 작성된 개발 도구 소개예요.'), feed(''), { ...feed(), projects: parseTrending('<article class="Box-row"><h2><a href="/ChromeDevTools/chrome-devtools-mcp">MCP</a></h2><p>Chrome DevTools for coding agents</p></article>') }]) {
      assert.equal(translations.localize(source).translationPending, 0);
    }
    await translations.flush(); assert.equal(calls, 0);
  } finally { await translations.shutdown(); }
}));
