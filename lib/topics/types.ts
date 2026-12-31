import type { IllustratedItem } from '../images/types.ts';
import type { ReadingEmphasis } from '../reading/emphasis.ts';
import type { ProcessFailureCode } from '../research/process-error.ts';

export const topicSourceLabels = { news: '뉴스', research: '연구 논문', github: 'GitHub 프로젝트' } as const;
export type TopicSourceKind = keyof typeof topicSourceLabels;
export interface TopicInput { name: string; description: string; keywords: string[]; sources: TopicSourceKind[] }
export interface Topic extends TopicInput { id: string; createdAt: string; updatedAt: string }
export interface TopicEvidence {
  id: string; kind: TopicSourceKind; title: string; url: string; publisher: string;
  publishedAt: string; excerpt: string; coverage: 'headline' | 'abstract' | 'metadata';
}
export interface TopicStory extends IllustratedItem {
  id: string; topicId: string; topicName: string; title: string; summary: string; why: string;
  caveat: string | null; publishedAt: string; updatedAt: string; sources: TopicEvidence[]; emphasis?: ReadingEmphasis;
}
export interface TopicSourceStatus {
  kind: TopicSourceKind; name: string; url: string; status: 'ok' | 'empty' | 'failed' | 'pending'; count: number;
}
export interface TopicFeed {
  topic: Topic; items: TopicStory[]; sources: TopicSourceStatus[]; checkedAt: string | null;
  collecting: boolean; curating: boolean; queued: boolean; candidateCount: number;
  error: ProcessFailureCode | null; imagePending?: number; highlightPending?: number; localizationPending?: number;
}
