import { languageOf, type Language } from '../i18n/languages.ts';
import { z } from 'zod';
import type { SaveInput } from './types.ts';

export const SAVED_BODY_LIMIT = 192_000;
const text = z.string().max(12_000);
const short = z.string().max(2000);
const id = z.string().min(1).max(600);
const date = z.string().max(80).refine(v => Number.isFinite(Date.parse(v)), 'Invalid date');
const url = z.string().max(5000).refine(v => {
  try { const u = new URL(v); return ['https:', 'http:'].includes(u.protocol) && !!u.hostname && !u.username && !u.password; } catch { return false; }
}, 'Invalid source URL');
const strings = z.array(short).max(50);
const ids = z.array(id).max(50);
const optionalText = text.nullable();
const number = z.number().finite().nullable();
const status = z.enum(['pending', 'completed', 'failed']);
const coverage = z.enum(['article', 'feed']);
const image = z.object({ url: z.string().regex(/^\/api\/image\?id=[a-f0-9]{40}$/), sourceUrl: url, sourceName: short, kind: z.enum(['readme', 'article', 'model-card', 'paper']), width: z.number().int().positive(), height: z.number().int().positive() });
const localizedEmphasis = z.object({ status, texts: z.array(z.object({ text, phrases: z.array(short).max(30) })).max(80) });
const localization = z.object({ language: z.custom<Language>(value => value === languageOf(value)), status, original: z.record(z.string().max(160), text).refine(v => Object.keys(v).length <= 600).optional(), originalEmphasis: localizedEmphasis.optional() });
const illustrated = { localization: localization.optional(), image: image.nullable().optional(), imageStatus: z.enum(['pending', 'ready', 'missing', 'failed']).optional(), emphasis: z.object({ status, texts: z.array(z.object({ text, phrases: z.array(short).max(30) })).max(80) }).optional() };
const claim = z.object({ text, sourceIds: ids });
const readme = z.object({ sufficient: z.boolean(), shortText: optionalText, overview: claim.nullable(), useCase: claim.nullable(), features: z.array(claim).max(10), workflow: claim.nullable(), examples: z.array(claim).max(10), requirements: z.array(claim).max(10), caveats: z.array(claim).max(10), sources: z.array(z.object({ id, title: short, text: text.transform(() => ''), url })).max(40), sha: short, checkedAt: date, truncated: z.boolean() });
const project = z.object({ ...illustrated, fullName: z.string().regex(/^[\w.-]+\/[\w.-]+$/).max(300), owner: short, name: short, url, rank: z.number().int().positive(), description: text, language: short.nullable(), stars: number, forks: number, starsGained: number, summary: z.object({ text, useCase: optionalText, points: strings, kind: z.enum(['reviewed', 'translated', 'source', 'readme']), shortText: short.optional(), readmeStatus: z.enum(['pending', 'completed', 'failed', 'insufficient']).optional(), readme: readme.optional(), translation: z.object({ text, translatedAt: date }).optional(), translationStatus: z.enum(['pending', 'failed']).optional(), reviewedAt: date.nullable(), sourceUrl: url }) });
const model = z.object({ ...illustrated, id, name: short, maker: short, evidence: z.array(z.object({ id, source: short, kind: z.enum(['announcement', 'release-reported', 'repository', 'api-listed']), title: short, url, date: date.nullable(), dateLabel: short, excerpt: text.transform(() => '') })).min(1).max(50), task: short.nullable(), context: number, inputPrice: number, outputPrice: number, license: short.nullable(), apiUrl: url.nullable(), weightsUrl: url.nullable(), firstSeenAt: date, brief: z.object({ summary: text, useCase: text, changes: optionalText, caveat: optionalText, sourceIds: ids }).nullable(), briefingStatus: status });
const issue = z.object({ ...illustrated, id, title: short, summary: text, talkingPoint: text, caveats: strings, category: z.enum(['performance', 'experiment', 'incident', 'debate', 'industry', 'research']), publishedAt: date, updatedAt: date, reports: z.array(z.object({ id, source: z.enum(['aitimes', 'decoder', 'geeknews']), sourceName: short, title: short, originalTitle: short, url, publishedAt: date, summary: text, caveat: optionalText, coverage })).min(1).max(50) });
const news = z.object({ ...illustrated, id, title: short, region: z.enum(['korea', 'world']), category: z.enum(['politics', 'society', 'economy', 'international', 'science', 'environment', 'culture', 'sports']), importance: z.number().finite(), summary: claim, impact: claim, developments: claim.nullable(), differences: claim.nullable(), uncertainty: claim.nullable(), publishedAt: date, updatedAt: date, reports: z.array(z.object({ id, sourceName: short, publisher: short, origin: short, title: short, originalTitle: short, url, publishedAt: date, summary: text, caveat: optionalText, coverage })).min(1).max(50) });
const schema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('github'), item: project, period: z.enum(['daily', 'weekly']) }).strict(),
  z.object({ kind: z.literal('models'), item: model }).strict(),
  z.object({ kind: z.literal('issues'), item: issue }).strict(),
  z.object({ kind: z.literal('news'), item: news }).strict(),
  z.object({ kind: z.literal('topics'), item: z.object({ ...illustrated, id, topicId: id, topicName: short, title: short, summary: text, why: text, caveat: optionalText, publishedAt: date, updatedAt: date, sources: z.array(z.object({ id, kind: z.enum(['news', 'research', 'github']), title: short, url, publisher: short, publishedAt: date, excerpt: text.transform(() => ''), coverage: z.enum(['headline', 'abstract', 'metadata']) })).min(1).max(6) }) }).strict(),
  z.object({ kind: z.literal('repos'), item: z.object({ ...illustrated, id, repoId: id, repo: short, kind: z.enum(['release', 'commits']), name: short, version: short.nullable(), summary: text, points: strings, caveat: optionalText, impact: z.enum(['breaking', 'security', 'features', 'fixes', 'maintenance']).nullable(), status: z.enum(['completed', 'failed']), publishedAt: date, sources: z.array(z.object({ originalTitle: short, url, publishedAt: date })).min(1).max(30) }) }).strict(),
]);
export function validateSave(input: unknown): SaveInput { return schema.parse(input); }
export const savedKey = z.string().min(1).max(700).regex(/^(github|models|issues|news|topics|repos):.+$/);
