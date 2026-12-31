import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { closeLocalDatabase } from '../lib/pigeon/local-database.ts';
import { ContentTranslations, requestLanguage, validateEnglish } from '../lib/i18n/service.ts';
import { contentFields, restoreContent } from '../lib/i18n/content.ts';
import { apiUrl, setUiLanguage, t } from '../lib/i18n/ui.ts';

const source = () => ({ id: 'item-1', title: '새 프로젝트 설명', url: 'https://github.com/example/project', rank: 2, summary: { text: '문서를 읽고 근거를 함께 정리하는 도구예요.', sourceIds: ['source-1'] }, description: '원문의 소개는 그대로 둬요.', reports: [{ id: 'source-1', title: '공식 발표 제목', originalTitle: '공식 발표 제목', url: 'https://example.com/original', excerpt: '모델 입력에 쓴 원문 발췌' }], emphasis: { status: 'completed' as const, texts: [{ text: '문서를 읽고 근거를 함께 정리하는 도구예요.', phrases: ['근거를 함께 정리'] }] } });
async function fixture(work: () => Promise<void>) {
  const previous = process.env.KACHI_DATA_DIR, directory = mkdtempSync(join(tmpdir(), 'kachi-i18n-'));
  process.env.KACHI_DATA_DIR = directory;
  try { await work(); } finally { closeLocalDatabase(); if (previous === undefined) delete process.env.KACHI_DATA_DIR; else process.env.KACHI_DATA_DIR = previous; rmSync(directory, { recursive: true, force: true }); }
}

test('English changes display fields only and keeps identifiers, links, original titles and Korean snapshot', () => fixture(async () => {
  const original = source(); let calls = 0;
  const service = new ContentTranslations(async entries => { calls++; return { translations: entries.map(e => ({ id: e.id, text: 'A concrete English explanation with sources.', phrases: ['with sources'] })) }; });
  const pending = service.annotate(original, 'en'); assert.equal(pending.localization!.status, 'pending');
  assert.ok(!Object.values(contentFields(pending)).some(text => /[가-힣]/.test(text)));
  await service.idle(); const english = service.annotate(original, 'en');
  assert.equal(english.localization!.status, 'completed'); assert.equal(english.id, original.id); assert.equal(english.url, original.url); assert.equal(english.rank, original.rank);
  assert.deepEqual(english.summary.sourceIds, original.summary.sourceIds); assert.deepEqual(english.reports[0], { ...original.reports[0], title: 'A concrete English explanation with sources.' });
  assert.equal(english.description, original.description); assert.deepEqual(restoreContent(english), original); assert.deepEqual(source(), original);
  assert.equal(calls, 1); await service.shutdown();
}));
test('Korean mode never requests English generation; shared English text reuses persistent cache', () => fixture(async () => {
  let calls = 0; const run = async (entries: { id: string; text: string }[]) => { calls++; return { translations: entries.map(e => ({ id: e.id, text: 'Translated text.', phrases: [] })) }; };
  const first = new ContentTranslations(run), original = source(); assert.equal(first.annotate(original, 'ko'), original); assert.equal(calls, 0);
  first.annotate(original, 'en'); await first.idle(); await first.shutdown(); closeLocalDatabase();
  const next = new ContentTranslations(run); assert.equal(next.annotate(original, 'en').localization!.status, 'completed'); await next.idle(); assert.equal(calls, 1);
  const changed = { ...original, title: '새 내용으로 바뀐 제목' }; assert.equal(next.annotate(changed, 'en').localization!.status, 'pending'); await next.idle(); assert.equal(calls, 2); await next.shutdown();
}));
test('translation failure retains Korean source and reports failure without repeated retries on polling', () => fixture(async () => {
  let calls = 0; const service = new ContentTranslations(async () => { calls++; throw new Error('provider unavailable'); });
  const original = source(); service.annotate(original, 'en'); await service.idle();
  assert.equal(service.annotate(original, 'en').localization!.status, 'failed'); await service.idle(); assert.equal(calls, 1);
  assert.deepEqual(service.annotate(original, 'ko'), original); assert.deepEqual(restoreContent(service.annotate(original, 'en')), original); await service.shutdown();
}));
test('invalid translations and invented highlights are rejected before they enter the cache', () => {
  const entries = [{ id: 'a', text: '원문' }];
  assert.throws(() => validateEnglish({ translations: [] }, entries));
  assert.throws(() => validateEnglish({ translations: [{ id: 'b', text: 'English.', phrases: [] }] }, entries));
  assert.throws(() => validateEnglish({ translations: [{ id: 'a', text: '한국어 잔존', phrases: [] }] }, entries));
  assert.deepEqual(validateEnglish({ translations: [{ id: 'a', text: 'English text.', phrases: ['invented'] }] }, entries).get('a')!.phrases, []);
  assert.deepEqual(validateEnglish({ translations: [{ id: 'a', text: 'English text.', phrases: ['English text'] }] }, entries).get('a')!.phrases, []);
});
test('restoring a translated snapshot cannot rewrite URLs, ids or object prototypes', () => {
  const value = { ...source(), localization: { language: 'en' as const, status: 'completed' as const, original: { url: 'javascript:bad()', id: 'changed', '__proto__.polluted': 'yes', 'summary.text': '저장했던 원문 설명이에요.' } } };
  const restored = restoreContent(value); assert.equal(restored.url, value.url); assert.equal(restored.id, value.id); assert.equal(restored.summary.text, '저장했던 원문 설명이에요.'); assert.equal(({} as { polluted?: string }).polluted, undefined);
});
test('one untranslated entry cannot discard other valid entries in the same batch', () => fixture(async () => {
  const service = new ContentTranslations(async entries => ({ translations: entries.map((entry, i) => ({ id: entry.id, text: i === 0 ? 'English title.' : '아직 한국어인 제목', phrases: [] })) }));
  const a = { title: '첫 제목', localization: undefined }, b = { title: '둘째 제목', localization: undefined };
  service.annotate(a, 'en'); service.annotate(b, 'en'); await service.idle();
  assert.equal(service.annotate(a, 'en').localization!.status, 'completed');
  assert.equal(service.annotate(b, 'en').localization!.status, 'failed');
  await service.shutdown();
}));
test('UI messages preserve parameters and API locale while leaving external URLs unchanged', () => {
  setUiLanguage('en'); assert.equal(t('까치'), 'Kachi'); assert.equal(t('스크랩'), 'Saved'); assert.equal(t('Trending {0}위', 12).includes('12'), true);
  assert.equal(t('개'), ''); assert.equal(t(undefined), ''); assert.equal(t(null), ''); assert.equal(t('Unlisted model maker'), 'Unlisted model maker');
  assert.equal(apiUrl('/api/github?period=weekly'), '/api/github?period=weekly&lang=en'); assert.equal(apiUrl('https://github.com/example/project'), 'https://github.com/example/project');
  setUiLanguage('ko'); assert.equal(t('까치'), '까치'); assert.equal(t('Trending {0}위', 12), 'Trending 12위');
  assert.equal(requestLanguage(new Request('http://localhost/api/news?lang=en')), 'en'); assert.equal(requestLanguage(new Request('http://localhost/api/news')), 'ko');
});

test('concurrent languages keep separate translations and restore the same saved source', () => fixture(async () => {
  const labels = { en: 'Overview', 'zh-CN': '项目概览', 'zh-TW': '專案概覽', ja: '概要', fr: 'Résumé', es: 'Resumen', de: 'Überblick', pt: 'Resumo', tr: 'Özet' };
  const targets = Object.keys(labels) as (keyof typeof labels)[];
  const service = new ContentTranslations(async (entries, _signal, language) => {
    assert.notEqual(language, 'ko');
    return { translations: entries.map(({ id }) => ({ id, text: language === 'ko' ? '' : labels[language], phrases: [] })) };
  });
  const original = source();
  for (const language of targets) service.annotate(original, language);
  await service.idle();
  for (const language of targets) {
    const translated = service.annotate(original, language);
    assert.equal(translated.title, labels[language]);
    assert.deepEqual(restoreContent(translated), original);
    assert.equal(requestLanguage(new Request('http://localhost/api/saved?lang=' + language)), language);
  }
  await service.shutdown();
}));
