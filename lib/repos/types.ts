import type { IllustratedItem } from '../images/types.ts';
import type { ReadingEmphasis } from '../reading/emphasis.ts';
import type { ProcessFailureCode } from '../research/process-error.ts';

export const impactLabels = { breaking: '호환성 변경', security: '보안', features: '새 기능', fixes: '버그 수정', maintenance: '유지 보수' } as const;
export type RepoImpact = keyof typeof impactLabels;
export interface RepoInput { repo: string; commits: boolean; prereleases: boolean }
export interface FollowedRepo extends RepoInput { id: string; createdAt: string; updatedAt: string }
/** One release or commit as GitHub published it. */
export interface RepoEntry { title: string; url: string; publishedAt: string; notes: string; version: string | null }
export interface RepoReference { originalTitle: string; url: string; publishedAt: string }
export interface RepoStory extends IllustratedItem {
  id: string; repoId: string; repo: string; kind: 'release' | 'commits'; name: string; version: string | null;
  summary: string; points: string[]; caveat: string | null; impact: RepoImpact | null;
  status: 'completed' | 'failed'; publishedAt: string; sources: RepoReference[]; emphasis?: ReadingEmphasis;
}
export interface RepoStatus {
  id: string; status: 'pending' | 'ok' | 'empty' | 'prereleases' | 'failed'; checkedAt: string | null; count: number;
}
export interface ReposFeed {
  repos: FollowedRepo[]; items: RepoStory[]; statuses: RepoStatus[]; collecting: boolean; error: ProcessFailureCode | null;
  highlightPending?: number; localizationPending?: number;
}
