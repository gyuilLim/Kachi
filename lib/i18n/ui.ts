import catalog from './messages.en.json' with { type: 'json' };
import type { Language } from './content.ts';

const messages: Record<string, string> = { ...catalog, '언어': 'Language', '영어 번역 준비 중': 'Preparing English translations', '영어 번역을 준비하고 있어요.': 'Preparing the English briefing.', '영어 번역이 지연되고 있어요. 원문을 먼저 확인할 수 있어요.': 'The English translation is delayed. You can read the source meanwhile.', '원문 보기': 'Read source' };
let language: Language = 'ko';
export const getLanguage = () => language;
export const localeCode = () => language === 'en' ? 'en-US' : 'ko-KR';
export function setUiLanguage(value: Language) { language = value; }
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const patterns = Object.entries(messages).filter(([ko]) => /\{\d+\}/.test(ko)).map(([ko, en]) => {
  const slots: number[] = [], pieces = ko.split(/(\{\d+\})/g);
  return { regex: new RegExp('^' + pieces.map(piece => /^\{\d+\}$/.test(piece) ? (slots.push(Number(piece.slice(1, -1))), '(.*?)') : escape(piece)).join('') + '$'), slots, en };
});
export function t(key: string | null | undefined, ...values: unknown[]): string {
  if (key == null) return '';
  let result = language === 'en' ? messages[key] ?? key : key;
  if (language === 'en' && result === key && !values.length) {
    for (const pattern of patterns) {
      const match = pattern.regex.exec(key);
      if (match) { const params: string[] = []; pattern.slots.forEach((slot, i) => { params[slot] = match[i + 1]; }); result = pattern.en.replace(/\{(\d+)\}/g, (_, slot) => t(params[Number(slot)] || '')); break; }
    }
  }
  return result.replace(/\{(\d+)\}/g, (placeholder, index) => Number(index) < values.length ? (language === 'en' && typeof values[Number(index)] === 'string' ? t(String(values[Number(index)])) : String(values[Number(index)])) : placeholder);
}
/** Translate label maps and state strings as React values, without editing the DOM. */
export function tNode<T>(value: T): T { return (typeof value === 'string' ? t(value) : Array.isArray(value) ? value.map(item => tNode(item)) : value) as T; }
export function apiUrl<T>(input: T): T {
  if (typeof input !== 'string' || !input.startsWith('/api/')) return input;
  const url = new URL(input, 'http://kachi.local'); url.searchParams.set('lang', language);
  return (url.pathname + url.search) as T;
}
