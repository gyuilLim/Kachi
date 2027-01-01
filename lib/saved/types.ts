import type { TrendingPeriod, TrendingProject } from '../github/types.ts';
import type { ModelNews } from '../models/types.ts';
import type { AiIssue } from '../issues/types.ts';
import type { NewsEvent } from '../news/types.ts';
import type { TopicStory } from '../topics/types.ts';
import type { RepoStory } from '../repos/types.ts';
import type { IllustratedItem } from '../images/types.ts';
import { restoreContent } from '../i18n/content.ts';

export const savedLabels = { github: 'GitHub Trending', models: 'Model Updates', issues: 'AI Briefing', news: 'News Briefing', topics: '관심 분야', repos: '관심 저장소' } as const;
export type SavedKind = keyof typeof savedLabels;
export type SaveInput =
  | { kind: 'github'; item: TrendingProject; period: TrendingPeriod }
  | { kind: 'models'; item: ModelNews }
  | { kind: 'issues'; item: AiIssue }
  | { kind: 'news'; item: NewsEvent }
  | { kind: 'topics'; item: TopicStory }
  | { kind: 'repos'; item: RepoStory };
export interface SavedIndex extends IllustratedItem {
  id: string; kind: SavedKind; title: string; excerpt: string; sourceUrl: string; savedAt: string;
}
export type SavedItem = SaveInput & { id: string; savedAt: string };

export function savedId(input: SaveInput): string {
  return `${input.kind}:${input.kind === 'github' ? input.item.fullName.toLowerCase() : input.item.id}`;
}
export function savedPreview(input: SaveInput): Omit<SavedIndex, 'id' | 'savedAt'> {
  const media = { image: input.item.image, imageStatus: input.item.imageStatus, localization: input.item.localization };
  switch (input.kind) {
    case 'github': return { ...media, kind: input.kind, title: input.item.name, excerpt: input.item.summary.shortText || input.item.summary.text, sourceUrl: input.item.url };
    case 'models': return { ...media, kind: input.kind, title: input.item.name, excerpt: input.item.brief?.useCase || input.item.brief?.summary || '저장할 때 한국어 설명이 준비되지 않았어요.', sourceUrl: input.item.evidence[0]?.url || input.item.weightsUrl || input.item.apiUrl || '' };
    case 'issues': return { ...media, kind: input.kind, title: input.item.title, excerpt: input.item.summary, sourceUrl: input.item.reports[0]?.url || '' };
    case 'news': return { ...media, kind: input.kind, title: input.item.title, excerpt: input.item.summary.text, sourceUrl: input.item.reports[0]?.url || '' };
    case 'topics': return { ...media, kind: input.kind, title: input.item.title, excerpt: input.item.summary, sourceUrl: input.item.sources[0]?.url || '' };
    case 'repos': return { ...media, kind: input.kind, title: input.item.name, excerpt: input.item.summary, sourceUrl: input.item.sources[0]?.url || '' };
  }
}

// Keep displayed content and citations, without storing hidden source excerpts.
export function snapshotInput(input: SaveInput): SaveInput {
  const copy = structuredClone(input);
  copy.item = restoreContent(copy.item);
  if (copy.item.emphasis?.status === 'pending') delete copy.item.emphasis;
  if (copy.item.imageStatus === 'pending') copy.item.imageStatus = 'missing';
  if (copy.kind === 'models') copy.item.evidence.forEach(e => { e.excerpt = ''; });
  if (copy.kind === 'github') copy.item.summary.readme?.sources.forEach(s => { s.text = ''; });
  if (copy.kind === 'topics') copy.item.sources.forEach(source => { source.excerpt = ''; });
  return copy;
}
