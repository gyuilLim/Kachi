import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ReadingHighlights, validateHighlights, emphasizeGithub, emphasizeModels } from '../lib/reading/highlights.ts';
import { emphasisRanges } from '../lib/reading/emphasis.ts';
import { closeLocalDatabase } from '../lib/pigeon/local-database.ts';
import { parseTrending } from '../lib/github/parser.ts';
import type { GithubFeed } from '../lib/github/types.ts';
import type { ModelsFeed } from '../lib/models/types.ts';

async function fixture(work: () => Promise<void>) {
  const old = process.env.KACHI_DATA_DIR;
  const directory = mkdtempSync(join(tmpdir(), 'pigeon-highlights-')); process.env.KACHI_DATA_DIR = directory;
  try { await work(); }
  finally { closeLocalDatabase(); if (old === undefined) delete process.env.KACHI_DATA_DIR; else process.env.KACHI_DATA_DIR = old; rmSync(directory, { recursive: true, force: true }); }
}
const text = '여러 출처의 소식을 한국어로 요약하고 원문을 함께 확인할 수 있는 개인용 도구입니다.';

test('emphasis persists, reuses unchanged content and never returns old phrases for changed prose', async () => fixture(async () => {
  let calls = 0;
  const service = new ReadingHighlights(async items => { calls++; return items.map(item => ({ id: item.id, highlights: [{ passage: '0', phrases: ['한국어로 요약'] }] })); });
  try {
    const doc = { title: 'sample/tool', texts: [text] };
    assert.equal(service.annotate(doc).status, 'pending'); service.annotate(doc);
    await service.flush();
    assert.deepEqual(service.annotate(doc).texts, [{ text, phrases: ['한국어로 요약'] }]);
    closeLocalDatabase(); assert.equal(service.annotate(doc, true).status, 'completed');
    await service.flush(); assert.equal(calls, 1);
    const changed = { ...doc, texts: ['이미지를 편집하고 문서에서 필요한 정보를 추출할 수 있는 새로운 도구입니다.'] };
    assert.deepEqual(service.annotate(changed), { status: 'pending', texts: [] });
    await service.flush();
    assert.deepEqual(service.annotate(changed), { status: 'failed', texts: [] });
    assert.equal(service.annotate(doc).status, 'completed');
  } finally { await service.shutdown(); }
}));

test('only exact source spans are accepted and over-highlighting stays within the visual budget', () => {
  assert.throws(() => validateHighlights([{ passage: '0', phrases: ['존재하지 않는 주장'] }], [text]));
  assert.throws(() => validateHighlights([{ passage: '4', phrases: ['한국어로 요약'] }], [text]));
  assert.throws(() => validateHighlights([{ passage: '0', phrases: ['한국어로 요약', '한국어로 요약하고'] }], [text]));
  const [entry] = validateHighlights([{ passage: '0', phrases: [text] }], [text]);
  assert.deepEqual(entry.phrases, []); assert.equal(entry.text, text);
  assert.deepEqual(emphasisRanges('원문과 원문은 그대로 보존합니다.', ['원문', '가짜 문구']), [{ start: 0, end: 2 }]);
  assert.deepEqual(emphasisRanges('원문', ['']), []);
});

test('GitHub periods and changing popularity share emphasis while new use cases trigger new emphasis', async () => fixture(async () => {
  let calls = 0;
  const service = new ReadingHighlights(async items => { calls++; return items.map(item => ({ id: item.id, highlights: [{ passage: '0', phrases: ['한국어로 요약'] }] })); });
  try {
    const projects = parseTrending('<article class="Box-row"><h2><a href="/sample/tool">Tool</a></h2><p>Source description</p></article>');
    projects[0].summary = { ...projects[0].summary, kind: 'translated', text };
    const feed: GithubFeed = { period: 'daily', fetchedAt: new Date().toISOString(), sourceUrl: 'https://github.com/trending', stale: false, warning: null, projects };
    assert.equal(emphasizeGithub(feed, false, service).highlightPending, 1); await service.flush();
    const weekly = emphasizeGithub({ ...feed, period: 'weekly', projects: projects.map(project => ({ ...project, stars: 5000, starsGained: 999 })) }, false, service);
    assert.equal(weekly.highlightPending, 0); assert.equal(weekly.projects[0].emphasis?.status, 'completed');
    await service.flush(); assert.equal(calls, 1);
    const pending = emphasizeGithub({ ...feed, projects: projects.map(project => ({ ...project, summary: { ...project.summary, useCase: '여러 뉴스레터에서 중요한 소식을 빠르게 찾을 때 사용해요.' } })) }, false, service);
    assert.equal(pending.highlightPending, 1); assert.deepEqual(pending.projects[0].emphasis?.texts, []);
  } finally { await service.shutdown(); }
}));

test('newly translated model summaries receive emphasis without changing news evidence or dates', async () => fixture(async () => {
  const service = new ReadingHighlights(async items => items.map(item => ({ id: item.id, highlights: [{ passage: '0', phrases: ['한국어로 요약'] }] })));
  try {
    const item = { id: 'sample-model', name: 'Sample Model', maker: 'sample', evidence: [{ id: 's1', source: 'openrouter', kind: 'api-listed' as const, title: 'Sample', url: 'https://example.com', date: '2026-11-20', dateLabel: 'API 등록' }].map(e => ({ ...e, excerpt: '' })), task: null, context: null, inputPrice: null, outputPrice: null, license: null, apiUrl: null, weightsUrl: null, firstSeenAt: '2026-11-20', brief: null, briefingStatus: 'pending' as const };
    const feed: ModelsFeed = { fetchedAt: '2026-11-20', collecting: false, summaryPending: 1, summaryFailed: 0, windowDays: 30, items: [item], sources: [] };
    assert.equal(emphasizeModels(feed, false, service).highlightPending, 0);
    const translated: ModelsFeed = { ...feed, summaryPending: 0, items: [{ ...item, briefingStatus: 'completed', brief: { summary: text, useCase: '필요한 소식의 내용을 빠르게 파악할 때 사용해요.', changes: null, caveat: null, sourceIds: ['s1'] } }] };
    assert.equal(emphasizeModels(translated, false, service).highlightPending, 1); await service.flush();
    const result = emphasizeModels(translated, false, service);
    assert.equal(result.items[0].emphasis?.status, 'completed'); assert.deepEqual(result.items[0].evidence, item.evidence); assert.equal(result.items[0].firstSeenAt, item.firstSeenAt);
  } finally { await service.shutdown(); }
}));

test('failed annotations do not retry on every read or block the original description', async () => fixture(async () => {
  let calls = 0;
  const service = new ReadingHighlights(async () => { calls++; throw new Error('offline'); });
  try {
    const doc = { title: 'sample/tool', texts: [text] };
    service.annotate(doc); await service.flush();
    assert.deepEqual(service.annotate(doc), { status: 'failed', texts: [] });
    service.annotate(doc, true); await service.flush(); assert.equal(calls, 1); assert.equal(doc.texts[0], text);
  } finally { await service.shutdown(); }
}));
