import { z } from 'zod';
import { briefingLanguage, inBriefingLanguage } from '../i18n/briefing.ts';
import type { ResearchEvidence, ResearchResult, ResearchSynthesis } from './types.ts';

const claim = z.object({ text: z.string().min(1).max(1600), sourceIds: z.array(z.string()).max(12) }).strict();
export const synthesisSchema = z.object({
  overview: claim, changes: z.array(claim).max(4), experiences: z.array(claim).max(4), caveats: z.array(claim).max(4),
  attention: claim.extend({ confirmed: z.boolean() }),
  sources: z.array(z.object({ id: z.string(), title: z.string().min(1).max(300), kind: z.enum(['official', 'firsthand', 'discussion', 'promotion', 'unknown']) }).strict()).max(30),
}).strict();

// Model output never supplies a navigable URL. Every citation resolves to an engine evidence ID.
export function validateSynthesis(input: unknown, evidence: ResearchEvidence[], language = briefingLanguage()): ResearchSynthesis {
  const readable = (text: string) => language === 'ko' ? /[가-힣]/.test(text) : inBriefingLanguage(text, language);
  const result = synthesisSchema.parse(input);
  const ids = new Set(evidence.map(e => e.id));
  const sourceIds = new Set(result.sources.map(s => s.id));
  if (sourceIds.size !== result.sources.length || result.sources.some(s => !ids.has(s.id))) throw new Error('요약의 출처가 수집한 자료와 일치하지 않아요.');
  if (result.sources.some(s => !readable(s.title))) throw new Error('출처 제목의 한국어 번역을 확인하지 못했어요.');
  for (const item of [result.overview, ...result.changes, ...result.experiences, ...result.caveats, result.attention]) {
    if (!readable(item.text)) throw new Error('한국어 요약을 확인하지 못했어요.');
    if (item.sourceIds.some(id => !ids.has(id) || !sourceIds.has(id))) throw new Error('요약에 확인하지 못한 출처가 포함됐어요.');
  }
  if (result.overview.sourceIds.length === 0 || [...result.changes, ...result.experiences, ...result.caveats].some(c => !c.sourceIds.length)) throw new Error('요약의 근거가 비어 있어요.');
  const kinds = new Map(result.sources.map(s => [s.id, s.kind]));
  if (result.experiences.some(c => !c.sourceIds.some(id => kinds.get(id) === 'firsthand'))) throw new Error('실사용 후기를 뒷받침하는 자료를 확인하지 못했어요.');
  if (result.attention.confirmed && !result.attention.sourceIds.length) throw new Error('주목받는 이유를 뒷받침하는 근거가 없어요.');
  return result;
}

function publicUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:' || u.username || u.password || u.port || !u.hostname.includes('.') || /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(u.hostname) || u.hostname.includes(':') || u.hostname.endsWith('.local')) return null;
    return u.href;
  } catch { return null; }
}

export function normalizeResearch(input: unknown, repo: string, now = Date.now()): ResearchResult {
  const data = z.object({ schema_version: z.literal('1.4'), generated_at: z.string().datetime({ offset: true }), window_days: z.number().int().min(1).max(90), results: z.array(z.unknown()).max(200), source_status: z.record(z.string(), z.string()) }).passthrough().parse(input);
  const evidence: ResearchEvidence[] = []; const seen = new Set<string>();
  const oldest = now - data.window_days * 86_400_000;
  for (const raw of data.results) {
    const row = z.object({ title: z.string(), url: z.string(), source: z.string(), summary: z.string().optional(), published_at: z.string().optional(), engagement: z.record(z.string(), z.number()).optional() }).passthrough().safeParse(raw);
    if (!row.success) continue;
    const r = row.data; const url = publicUrl(r.url); if (!url || seen.has(url)) continue;
    const date = r.published_at && Number.isFinite(Date.parse(r.published_at)) ? r.published_at : null;
    if (date && (Date.parse(date) < oldest || Date.parse(date) > now + 86_400_000)) continue;
    seen.add(url);
    evidence.push({ id: `S${evidence.length + 1}`, title: r.title.slice(0, 300), url, source: r.source, publishedAt: date, excerpt: (r.summary || '').slice(0, 5000), engagement: r.engagement || {}, dateKnown: !!date });
    if (evidence.length === 24) break;
  }
  const coverage = ['reddit', 'hackernews', 'github', 'grounding'].map(source => ({ source, status: data.source_status[source] || 'error' }));
  coverage.push({ source: 'x', status: 'not-enabled' }, { source: 'youtube', status: 'not-enabled' });
  void repo;
  return { engineVersion: '4.3.0', generatedAt: data.generated_at, windowDays: data.window_days, evidence, coverage, synthesis: null, warning: null };
}
