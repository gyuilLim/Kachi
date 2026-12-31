import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { setUiLanguage, t } from '@/lib/i18n/ui';
import { useSaved } from './saved-context';
import type { Language } from '@/lib/i18n/content';

import { languages, languageOf } from '@/lib/i18n/languages';
const KEY = 'kachi:language';
const Context = createContext<{ language: Language; setLanguage: (language: Language) => void } | null>(null);
export function useLanguage() { const context = useContext(Context); if (!context) throw new Error('LanguageProvider is required'); return context; }
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, update] = useState<Language>(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(KEY); } catch { /* Preferences can be unavailable in private browsing. */ }
    const value = languageOf(saved, languageOf(import.meta.env.VITE_KACHI_DEFAULT_LANGUAGE));
    setUiLanguage(value); return value;
  });
  function setLanguage(value: Language) {
    setUiLanguage(value); update(value);
    try { localStorage.setItem(KEY, value); } catch { /* The session still uses the chosen language. */ }
  }
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  return <Context.Provider value={{ language, setLanguage }}>{children}</Context.Provider>;
}
export function LanguageControl() {
  const { language, setLanguage } = useLanguage();
  const { pending } = useSaved();
  return <label className="cp-language-control"><span className="sr-only">{t('언어')}</span><select disabled={pending.size > 0} aria-label={t('언어')} value={language} onChange={event => setLanguage(event.target.value as Language)}>{Object.entries(languages).map(([code, name]) => <option key={code} lang={code} value={code}>{name}</option>)}</select></label>;
}
