export const languages = {"en": "English", "zh-CN": "简体中文", "zh-TW": "繁體中文", "ja": "日本語", "fr": "Français", "ko": "한국어", "es": "Español", "de": "Deutsch", "pt": "Português", "tr": "Türkçe"} as const;
export type Language = keyof typeof languages;
export function languageOf(input: unknown, fallback: Language = 'ko'): Language {
  return typeof input === 'string' && Object.hasOwn(languages, input) ? input as Language : fallback;
}
