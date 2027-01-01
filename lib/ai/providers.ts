import type { BriefingLanguage } from '../i18n/briefing.ts';

export const providers = {
  codex: 'Codex CLI',
  openai: 'OpenAI',
  anthropic: 'Anthropic · Claude',
  gemini: 'Google · Gemini',
  deepseek: 'DeepSeek',
  qwen: 'Qwen',
  openrouter: 'OpenRouter',
  ollama: 'Ollama',
  lmstudio: 'LM Studio',
  custom: 'OpenAI-compatible',
} as const;
export type Provider = keyof typeof providers;
export type Configuration = { provider: Provider; model: string; base: string; key: string; briefing?: BriefingLanguage };
export type Status = Omit<Configuration, 'key'> & {
  briefing: BriefingLanguage;
  demo: boolean;
  remote: boolean;
  hasKey: boolean;
  signedIn: boolean;
  container: boolean;
};
export const defaults: Record<Provider, string> = {
  codex: '',
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
  deepseek: 'https://api.deepseek.com',
  qwen: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  ollama: 'http://127.0.0.1:11434/v1',
  lmstudio: 'http://127.0.0.1:1234/v1',
  custom: '',
};
export const editable = (id: Provider) => ['ollama', 'lmstudio', 'qwen', 'custom'].includes(id);
export const local = (id: Provider) => id === 'ollama' || id === 'lmstudio';
export function defaultBase(id: Provider, container: boolean) {
  return container ? defaults[id].replace('127.0.0.1', 'host.docker.internal') : defaults[id];
}
