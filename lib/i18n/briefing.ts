import type { Language } from './languages.ts';

// The language the model writes briefings in. Readers can still choose any display
// language; text that is not already in it goes through the translation step.
export const briefingLanguages = ['ko', 'en'] as const satisfies readonly Language[];
export type BriefingLanguage = (typeof briefingLanguages)[number];

let current: BriefingLanguage = 'ko';
export const briefingLanguage = (): BriefingLanguage => current;
export function setBriefingLanguage(language: BriefingLanguage) { current = language; }

/** Wording for prompts. */
export const briefingProse: Record<BriefingLanguage, { name: string; a: string; script: string }> = {
  ko: { name: 'Korean', a: 'a Korean', script: 'no Chinese characters' },
  en: { name: 'English', a: 'an English', script: 'no Korean, Chinese or Japanese characters (romanize names)' },
};
/** Character limits were chosen for Korean. The same content takes about twice as many in English. */
export const briefingLimit = (characters: number, language = current) => language === 'ko' ? characters : characters * 2;
/** Korean keeps the original cache keys, so existing installs reuse what they have. */
export const briefingKey = (key: string, language = current) => language === 'ko' ? key : language + ':' + key;

export function inBriefingLanguage(text: string, language = current): boolean {
  return language === 'ko'
    ? /[가-힣]/.test(text) && !/[\u3400-\u4dbf\u4e00-\u9fff]/u.test(text)
    : /[a-z]/i.test(text) && !/[가-힣\u3040-\u30ff\u3131-\u318e\u3400-\u4dbf\u4e00-\u9fff]/u.test(text);
}
