import type { Language } from './languages.ts';
import en from './messages.en.json' with { type: 'json' };
import zhCN from './messages.zh-CN.json' with { type: 'json' };
import zhTW from './messages.zh-TW.json' with { type: 'json' };
import ja from './messages.ja.json' with { type: 'json' };
import fr from './messages.fr.json' with { type: 'json' };
import es from './messages.es.json' with { type: 'json' };
import de from './messages.de.json' with { type: 'json' };
import pt from './messages.pt.json' with { type: 'json' };
import tr from './messages.tr.json' with { type: 'json' };

const catalogs: Record<Exclude<Language, 'ko'>, Record<string, string>> = {
  en, 'zh-CN': zhCN, 'zh-TW': zhTW, ja, fr, es, de, pt, tr,
};
export function message(language: Language, key: string): string {
  if (language === 'ko' || !Object.hasOwn(catalogs.en, key)) return key;
  return catalogs[language][key] ?? catalogs.en[key];
}
