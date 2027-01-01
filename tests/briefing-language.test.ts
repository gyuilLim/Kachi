import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { configureAI } from '../lib/ai/settings.ts';
import { GithubTranslations } from '../lib/github/auto-translations.ts';
import { localizeGithubFeed } from '../lib/github/localize.ts';
import { sourceSummary } from '../lib/github/parser.ts';
import type { GithubFeed } from '../lib/github/types.ts';
import { briefingKey, briefingLanguage, inBriefingLanguage, setBriefingLanguage } from '../lib/i18n/briefing.ts';
import { ContentTranslations } from '../lib/i18n/service.ts';
import { defaultIssueRunners, IssueCurator, validateIssueBrief } from '../lib/issues/curation.ts';
import type { IssueArticle } from '../lib/issues/types.ts';
import { closeLocalDatabase } from '../lib/pigeon/local-database.ts';

async function fixture(work: () => Promise<void>) {
  const data = process.env.KACHI_DATA_DIR, cli = process.env.KACHI_CODEX_BIN, directory = mkdtempSync(join(tmpdir(), 'kachi-briefing-'));
  process.env.KACHI_DATA_DIR = directory; process.env.KACHI_CODEX_BIN = 'no-codex-test';
  try { await work(); } finally {
    setBriefingLanguage('ko'); closeLocalDatabase(); rmSync(directory, { recursive: true, force: true });
    if (data === undefined) delete process.env.KACHI_DATA_DIR; else process.env.KACHI_DATA_DIR = data;
    if (cli === undefined) delete process.env.KACHI_CODEX_BIN; else process.env.KACHI_CODEX_BIN = cli;
  }
}
const now = new Date().toISOString();
const article = { id: 'a1', source: 'decoder', sourceName: 'The Decoder', title: 'Agent deletes a test database', url: 'https://the-decoder.com/a1', publishedAt: now, excerpt: 'An agent deleted a test database.', coverage: 'article' } as IssueArticle;
const english = { decision: 'issue', title: 'Agent deletes a test database', summary: 'An agent deleted a test database during a trial.', talkingPoint: 'It shows why permissions matter.', caveat: null, category: 'incident', interest: 2 };
const korean = { ...english, title: '에이전트가 시험용 데이터베이스를 삭제', summary: '에이전트가 시험 중 데이터베이스를 삭제했어요.', talkingPoint: '권한 설정이 왜 중요한지 보여줘요.' };
const feed = (description: string): GithubFeed => ({ period: 'daily', fetchedAt: now, sourceUrl: 'https://github.com/trending', stale: false, warning: null, projects: [{ fullName: 'example/tool', owner: 'example', name: 'tool', url: 'https://github.com/example/tool', rank: 1, description, language: null, stars: 1, forks: 1, starsGained: 1, summary: sourceSummary('example/tool', description) }] });

test('Korean keeps its rules and cache keys; English accepts only English prose', () => {
  assert.equal(briefingLanguage(), 'ko');
  assert.equal(briefingKey('news:view:v1', 'ko'), 'news:view:v1'); assert.equal(briefingKey('news:view:v1', 'en'), 'en:news:view:v1');
  assert.ok(inBriefingLanguage('도구 설명', 'ko')); assert.ok(!inBriefingLanguage('A tool', 'ko')); assert.ok(!inBriefingLanguage('中文 설명', 'ko'));
  assert.ok(inBriefingLanguage('A tool', 'en'));
  for (const text of ['도구', 'A 도구', 'A 工具', 'A ツール', '42']) assert.ok(!inBriefingLanguage(text, 'en'), text);
  assert.ok(validateIssueBrief(korean)); assert.throws(() => validateIssueBrief(english));
  assert.ok(validateIssueBrief(english, 'en')); assert.throws(() => validateIssueBrief(korean, 'en'));
});

test('prompts ask for the briefing language', async t => {
  await fixture(async () => {
    const prompts: string[] = [];
    t.mock.method(globalThis, 'fetch', async (_url: string, options: RequestInit) => {
      const prompt = JSON.parse(String(options.body)).messages[0].content as string; prompts.push(prompt);
      return Response.json({ choices: [{ message: { content: prompt.includes('Return exactly {"ok":true}') ? '{"ok":true}' : '{"items":[]}' } }] });
    });
    const routes = configureAI('127.0.0.1', false, () => {});
    const save = (briefing?: string) => routes.POST(new Request('http://localhost/api/ai', { method: 'POST', headers: { origin: 'http://localhost', 'content-type': 'application/json', 'x-kachi': 'settings' }, body: JSON.stringify({ action: 'save', provider: 'custom', model: 'example', base: 'http://127.0.0.1:1234/v1', key: '', reuse: false, briefing }) }));
    const status = async () => await (await routes.GET()).json() as { briefing: string };
    assert.equal((await status()).briefing, 'ko');
    assert.equal((await save()).status, 200); assert.equal(briefingLanguage(), 'ko');
    await defaultIssueRunners.summarize([article], AbortSignal.timeout(1000)); assert.match(prompts.at(-1)!, /All prose Korean, no Chinese characters;/);
    assert.equal((await save('fr')).status, 400); assert.equal(briefingLanguage(), 'ko');
    assert.equal((await save('en')).status, 200); assert.equal((await status()).briefing, 'en');
    await defaultIssueRunners.summarize([article], AbortSignal.timeout(1000)); assert.match(prompts.at(-1)!, /All prose English/); assert.doesNotMatch(prompts.at(-1)!, /natural Korean/);
    // Omitting the field keeps the choice, and it survives a restart.
    assert.equal((await save()).status, 200); assert.equal(briefingLanguage(), 'en');
    setBriefingLanguage('ko'); closeLocalDatabase(); configureAI('127.0.0.1', false, () => {}); assert.equal(briefingLanguage(), 'en');
  });
});

test('switching language rewrites stories, keeps the other language cached and never mixes an active run', () => fixture(async () => {
  let calls = 0, release = () => {}; let wait = Promise.resolve(); let started = () => {};
  const curator = new IssueCurator({
    summarize: async (items, _signal, language) => { calls++; started(); await wait; return items.map(item => ({ id: item.id, brief: language === 'en' ? english : korean })); },
    group: async items => items.map(item => [item.article.id]),
  });
  try {
    const running = new Promise<void>(resolve => { started = resolve; });
    wait = new Promise<void>(resolve => { release = resolve; });
    curator.update([article]); const first = curator.flush(); await running;
    setBriefingLanguage('en'); release(); await first;
    // The Korean run finished as Korean, then the English one was scheduled.
    await curator.flush(); assert.equal(curator.get().items[0].title, english.title); assert.equal(calls, 2);
    setBriefingLanguage('ko'); assert.equal(curator.update([article]).items[0].title, korean.title); await curator.flush(); assert.equal(calls, 2);
  } finally { release(); await curator.shutdown(); }
}));

test('English introductions are used as written and others are translated into English', () => fixture(async () => {
  setBriefingLanguage('en'); const seen: string[] = [];
  const service = new GithubTranslations(async (items, _signal, language) => { seen.push(language!); return items.map(item => ({ id: item.id, text: 'A tool for reading.' })); });
  try {
    const plain = service.localize(feed('A reading tool.')); assert.equal(plain.translationPending, 0); assert.equal(plain.projects[0].summary.text, 'A reading tool.');
    assert.equal(service.localize(feed('阅读工具')).translationPending, 1); await service.flush();
    assert.equal(service.localize(feed('阅读工具')).projects[0].summary.text, 'A tool for reading.'); assert.deepEqual(seen, ['en']);
    assert.ok(!localizeGithubFeed(feed('A reading tool.')).projects[0].summary.translation);
  } finally { await service.shutdown(); }
}));

test('English briefings need no translation for English readers and are translated for Korean readers', () => fixture(async () => {
  setBriefingLanguage('en'); let calls = 0;
  const service = new ContentTranslations(async entries => { calls++; return { translations: entries.map(entry => ({ id: entry.id, text: '번역한 설명이에요.', phrases: [] })) }; });
  const item = { id: 'a1', title: english.title, summary: english.summary, emphasis: { status: 'completed' as const, texts: [{ text: english.summary, phrases: ['deleted a test database'] }] } };
  try {
    const own = service.annotate(item, 'en'); await service.idle();
    assert.equal(calls, 0); assert.equal(own.summary, english.summary); assert.equal(own.localization!.status, 'completed'); assert.deepEqual(own.emphasis, item.emphasis);
    assert.equal(service.annotate(item, 'ko').localization!.status, 'pending'); await service.idle();
    const translated = service.annotate(item, 'ko'); assert.equal(calls, 1); assert.equal(translated.summary, '번역한 설명이에요.'); assert.deepEqual(translated.emphasis!.texts, []);
    // Stories saved while briefings were written in Korean stay as they are.
    const saved = { emphasis: undefined, title: korean.title, summary: korean.summary }; assert.equal(service.annotate(saved, 'ko'), saved);
    setBriefingLanguage('ko'); assert.equal(service.annotate(item, 'ko'), item);
  } finally { await service.shutdown(); }
}));
