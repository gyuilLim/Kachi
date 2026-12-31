import type { Language } from './languages.ts';
export type { Language } from './languages.ts';
export interface ContentLocalization {
  language: Language;
  status: 'pending' | 'completed' | 'failed';
  original?: Record<string, string>;
  originalEmphasis?: import('../reading/emphasis.ts').ReadingEmphasis;
}

const displayKeys = new Set(['title', 'name', 'text', 'shortText', 'summary', 'useCase', 'talkingPoint', 'caveat', 'why', 'satelliteEvidence', 'conditions', 'benchmark', 'changes', 'dateLabel', 'sourceName', 'publisher', 'origin', 'maker', 'license', 'task', 'resolution', 'warning', 'stage', 'reason']);
const displayArrays = new Set(['points', 'caveats', 'sensors', 'modalities', 'tasks']);
export const needsEnglish = (text: string) => /[가-힣\u3131-\u318e\u3400-\u9fff]/u.test(text);

/** Only human-readable fields; never URLs, identifiers, dates or source excerpts. */
export function contentFields(input: object): Record<string, string> {
  const result: Record<string, string> = {};
  function walk(value: unknown, path: string[]) {
    if (typeof value === 'string') {
      const key = path.at(-1) || '', parent = path.at(-2) || '';
      if (value && (displayKeys.has(key) || displayArrays.has(parent) || path.join('.') === 'excerpt')) result[path.join('.')] = value;
    } else if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) {
        if (['localization', 'emphasis', 'image', 'originalTitle', 'description', 'excerpt'].includes(key) && !(key === 'excerpt' && !path.length)) continue;
        walk(child, [...path, key]);
      }
    }
  }
  walk(input, []); return result;
}
export function replaceContentField(input: object, path: string, value: string) {
  const parts = path.split('.');
  if (parts.some(key => ['__proto__', 'constructor', 'prototype'].includes(key))) return;
  let parent = input as Record<string, unknown>;
  for (const key of parts.slice(0, -1)) {
    if (!parent[key] || typeof parent[key] !== 'object') return;
    parent = parent[key] as Record<string, unknown>;
  }
  const key = parts.at(-1)!;
  if (Object.hasOwn(parent, key) && typeof parent[key] === 'string') parent[key] = value;
}
/** Saved items always keep the original snapshot, whichever UI language saved it. */
export function restoreContent<T extends { localization?: ContentLocalization; emphasis?: import('../reading/emphasis.ts').ReadingEmphasis }>(input: T): T {
  const copy = structuredClone(input), allowed = contentFields(copy);
  for (const [path, value] of Object.entries(copy.localization?.original || {})) if (Object.hasOwn(allowed, path)) replaceContentField(copy, path, value);
  if (copy.localization) {
    if (copy.localization.originalEmphasis) copy.emphasis = structuredClone(copy.localization.originalEmphasis);
    else delete copy.emphasis;
  }
  delete copy.localization;
  return copy;
}
