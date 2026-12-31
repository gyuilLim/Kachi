import { createHash } from 'node:crypto';
import { parseHTML } from 'linkedom';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { z } from 'zod';
import type { ModelCandidate, ModelEvidence, ModelSource } from './types.ts';

export type SourceSpec = { id: string; name: string; url: string; format: 'openrouter' | 'opper' | 'huggingface' | 'rss' | 'anthropic'; maker?: string };
export const modelSources: SourceSpec[] = [
  { id: 'openrouter', name: 'OpenRouter', url: 'https://openrouter.ai/api/v1/models?sort=newest', format: 'openrouter' },
  { id: 'opper', name: 'Opper 출시 목록', url: 'https://opper.click/model-releases/feed.json', format: 'opper' },
  { id: 'openai', name: 'OpenAI 공식 발표', url: 'https://openai.com/news/rss.xml', format: 'rss', maker: 'OpenAI' },
  { id: 'google', name: 'Google 공식 발표', url: 'https://blog.google/technology/ai/rss/', format: 'rss', maker: 'Google' },
  { id: 'anthropic', name: 'Anthropic 공식 발표', url: 'https://www.anthropic.com/news', format: 'anthropic', maker: 'Anthropic' },
  ...['Qwen', 'deepseek-ai', 'mistralai', 'moonshotai', 'zai-org', 'meta-llama'].map(author => ({ id: `hf:${author}`, name: `Hugging Face · ${author}`, url: `https://huggingface.co/api/models?author=${author}&sort=createdAt&direction=-1&limit=16&full=true&cardData=true`, format: 'huggingface' as const, maker: author })),
];
const clean = (value: string) => value.replace(/\s+/g, ' ').trim();
const hash = (value: string) => createHash('sha256').update(value).digest('hex').slice(0, 24);
export function safeModelUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try { const u = new URL(value); if (u.protocol !== 'https:' || u.username || u.password || u.port || !/[a-z]/i.test(u.hostname) || !u.hostname.includes('.') || /(?:^|\.)(?:localhost|local|internal)$/.test(u.hostname) || u.hostname.includes(':')) return null; return u.href; } catch { return null; }
}
const aliases: Record<string, string> = { 'deepseek-ai': 'deepseek', mistralai: 'mistral', moonshotai: 'moonshot', 'moonshot-ai': 'moonshot', 'z-ai': 'zai', 'zai-org': 'zai', 'meta-llama': 'meta', 'meta ai': 'meta', 'alibaba': 'qwen', 'alibaba cloud': 'qwen', 'x-ai': 'xai', 'xai-org': 'xai' };
export function modelKey(maker: string, name: string) { return `${aliases[maker.toLowerCase()] || maker.toLowerCase()}/${name.toLowerCase().replace(/[^a-z0-9]/g, '')}`; }
function candidate(maker: string, name: string): ModelCandidate { return { id: modelKey(maker, name), name, maker, evidence: [], task: null, context: null, inputPrice: null, outputPrice: null, license: null, apiUrl: null, weightsUrl: null }; }
function date(value: unknown): string | null { return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null; }
function evidence(spec: SourceSpec, kind: ModelEvidence['kind'], title: string, url: string, timestamp: unknown, dateLabel: string, excerpt: string): ModelEvidence {
  return { id: hash(`${spec.id}:${url}`), source: spec.id, kind, title: clean(title).slice(0, 300), url, date: date(timestamp), dateLabel, excerpt: clean(excerpt).slice(0, 6000) };
}
const slug = (value: string) => /^[a-zA-Z0-9][a-zA-Z0-9/_.:-]*$/.test(value) && !value.split('/').includes('..');
const numericPrice = (value: unknown) => { const n = typeof value === 'string' && value.trim() ? Number(value) : NaN; return Number.isFinite(n) && n >= 0 ? n * 1_000_000 : null; };
const launchTitle = (title: string) => /(?:introduc|announc|releas|launch|meet|new|next|available|gemini)/i.test(title) && /(?:gpt[- ]?\d|gemini[- ]?\d|claude\s+(?:opus|sonnet|haiku|fable|mythos)\s*\d|qwen[- ]?\d|gemma[- ]?\d|veo[- ]?\d|imagen[- ]?\d)/i.test(title);

export function parseModelSource(spec: SourceSpec, raw: string): ModelCandidate[] {
  const output: ModelCandidate[] = [];
  if (spec.format === 'openrouter') {
    const data = z.object({ data: z.array(z.object({ id: z.string(), name: z.string(), created: z.number(), description: z.string().optional(), context_length: z.number().optional(), pricing: z.object({ prompt: z.string().optional(), completion: z.string().optional() }).optional() }).passthrough()).max(3000) }).parse(JSON.parse(raw));
    for (const r of data.data) {
      if (!slug(r.id) || r.id.includes(':') || !r.id.includes('/')) continue;
      const [maker, ...parts] = r.id.split('/'); const name = parts.join('/'); const item = candidate(maker, name);
      item.name = r.name.replace(/^[^:]+:\s*/, ''); item.context = r.context_length ?? null;
      item.inputPrice = numericPrice(r.pricing?.prompt); item.outputPrice = numericPrice(r.pricing?.completion); item.apiUrl = `https://openrouter.ai/${r.id}`;
      item.evidence = [evidence(spec, 'api-listed', item.name, item.apiUrl, new Date(r.created * 1000).toISOString(), 'API 목록 등록일', r.description || '')]; output.push(item);
    }
  } else if (spec.format === 'opper') {
    const data = z.object({ items: z.array(z.object({ title: z.string(), url: z.string(), date_published: z.string().optional(), content_text: z.string().optional(), _opper: z.object({ maker: z.string(), model: z.string(), model_name: z.string(), type: z.string().optional() }) }).passthrough()).max(500) }).parse(JSON.parse(raw));
    for (const r of data.items) {
      const url = safeModelUrl(r.url); if (!url || r._opper.model.includes(':')) continue;
      const item = candidate(r._opper.maker, r._opper.model); item.name = r._opper.model_name; item.task = r._opper.type || null;
      item.evidence = [evidence(spec, 'release-reported', r.title, url, r.date_published, '출시 추적 사이트 기록일', r.content_text || '')]; output.push(item);
    }
  } else if (spec.format === 'huggingface') {
    const data = z.array(z.object({ id: z.string(), createdAt: z.string().optional(), pipeline_tag: z.string().optional(), cardData: z.record(z.string(), z.unknown()).nullable().optional() }).passthrough()).max(100).parse(JSON.parse(raw));
    for (const r of data) {
      if (!slug(r.id) || r.id.split('/')[0].toLowerCase() !== spec.maker!.toLowerCase() || /(?:[-_.](?:fp8|fp16|bf16|gguf|gptq|awq|int4|int8))(?:[-_.]|$)/i.test(r.id)) continue;
      const name = r.id.split('/').slice(1).join('/'); const item = candidate(spec.maker!, name);
      item.weightsUrl = `https://huggingface.co/${r.id}`; item.task = r.pipeline_tag ?? null; item.license = typeof r.cardData?.license === 'string' ? r.cardData.license : null;
      item.evidence = [evidence(spec, 'repository', name, item.weightsUrl, r.createdAt, '저장소 생성일 · 출시일 아님', `Official publisher model repository. Task: ${item.task || 'unknown'}. License field: ${item.license || 'unknown'}. Repository creation is not the public launch date.`)]; output.push(item);
    }
  } else if (spec.format === 'rss') {
    if (XMLValidator.validate(raw) !== true) throw new Error('Invalid RSS');
    const data = new XMLParser({ ignoreAttributes: false, processEntities: false }).parse(raw);
    if (!data.rss?.channel) throw new Error('Missing RSS channel');
    const rows = data.rss.channel.item || [];
    for (const row of Array.isArray(rows) ? rows : [rows]) {
      if (typeof row.title !== 'string' || !launchTitle(row.title)) continue;
      const url = safeModelUrl(row.link); if (!url) continue;
      const expected = new URL(spec.url).hostname; if (new URL(url).hostname !== expected) continue;
      const item = candidate(spec.maker!, `article-${hash(url)}`); item.name = clean(row.title);
      item.evidence = [evidence(spec, 'announcement', row.title, url, row.pubDate, '공식 글 게시일', parseHTML(`<div>${typeof row.description === 'string' ? row.description : ''}</div>`).document.documentElement.textContent || '')]; output.push(item);
    }
  } else {
    const document = parseHTML(raw).document; const seen = new Set<string>();
    for (const article of document.querySelectorAll('article, li')) {
      const anchor = [...article.querySelectorAll('a[href]')].find(a => launchTitle(a.textContent || ''));
      if (!anchor) continue;
      const url = safeModelUrl(new URL(anchor.getAttribute('href') || '', spec.url).href); if (!url || new URL(url).hostname !== 'www.anthropic.com' || seen.has(url)) continue;
      seen.add(url); const title = anchor.querySelector('h2,h3')?.textContent || anchor.textContent || '';
      const item = candidate('Anthropic', `article-${hash(url)}`); item.name = clean(title).slice(0, 200);
      item.evidence = [evidence(spec, 'announcement', title, url, article.querySelector('time')?.getAttribute('datetime') || article.querySelector('time')?.textContent, '공식 글 게시일', article.textContent || '')]; output.push(item);
    }
    if (!document.querySelector('article')) throw new Error('News page structure changed');
  }
  return output;
}

export function mergeModelCandidates(candidates: ModelCandidate[], now = Date.now()): ModelCandidate[] {
  const merged = new Map<string, ModelCandidate>(); const articles: ModelCandidate[] = [];
  for (const item of candidates) {
    const recent = item.evidence.filter(e => !e.date || Date.parse(e.date) <= now + 86_400_000);
    if (!recent.length) continue;
    if (item.evidence[0].kind === 'announcement') { if (recent.some(e => e.date && Date.parse(e.date) >= now - 30 * 86_400_000)) articles.push({ ...item, evidence: recent }); continue; }
    const old = merged.get(item.id);
    merged.set(item.id, old ? { ...old, task: old.task || item.task, weightsUrl: old.weightsUrl || item.weightsUrl, license: old.license || item.license, evidence: [...old.evidence, ...recent.filter(e => !old.evidence.some(p => p.url === e.url))] } : { ...item, evidence: recent });
  }
  for (const article of articles) {
    const tokens = (name: string) => name.toLowerCase().match(/[a-z]+|\d+(?:\.\d+)*/g) || [];
    const title = tokens(article.name); let matched = false;
    for (const item of merged.values()) if (modelKey(item.maker, item.name).split('/')[0] === modelKey(article.maker, '').split('/')[0] && title.some((_, start) => {
      const name = tokens(item.name); return name.length > 0 && name.every((token, index) => title[start + index] === token);
    })) {
      item.evidence.push(...article.evidence.filter(e => !item.evidence.some(p => p.url === e.url))); matched = true;
    }
    if (!matched) merged.set(article.id, article);
  }
  const newest = (item: ModelCandidate) => Math.max(...item.evidence.map(e => e.date ? Date.parse(e.date) : 0));
  return [...merged.values()].filter(item => newest(item) >= now - 30 * 86_400_000).sort((a, b) => newest(b) - newest(a)).slice(0, 24);
}

export async function fetchModelSource(spec: SourceSpec, signal: AbortSignal): Promise<ModelCandidate[]> {
  const response = await fetch(spec.url, { headers: { 'User-Agent': 'CarrierPigeon/1.0 (personal model news reader)' }, signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]) });
  if (!response.ok) { await response.body?.cancel(); throw new Error('Source unavailable'); }
  const reader = response.body!.getReader(); let size = 0; const chunks: Uint8Array[] = [];
  try { for (;;) { const { value, done } = await reader.read(); if (done) break; size += value.length; if (size > 3_000_000) throw new Error('Source too large'); chunks.push(value); } }
  finally { await reader.cancel().catch(() => {}); }
  const buffer = new Uint8Array(size); let offset = 0; for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.length; }
  return parseModelSource(spec, new TextDecoder().decode(buffer));
}
export function sourceStatus(spec: SourceSpec): ModelSource { return { id: spec.id, name: spec.name, url: spec.url, status: 'pending', checkedAt: null, count: 0 }; }
