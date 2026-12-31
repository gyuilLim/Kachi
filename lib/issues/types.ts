import type { ReadingEmphasis } from '../reading/emphasis.ts';
import type { IllustratedItem } from '../images/types.ts';

export type IssueSourceId = 'aitimes' | 'decoder' | 'geeknews';
export type IssueCategory = 'performance' | 'experiment' | 'incident' | 'debate' | 'industry' | 'research';
export const issueCategories: Record<IssueCategory, string> = { performance: '성과·기록', experiment: '흥미로운 실험', incident: '사고·보안', debate: '논쟁', industry: '업계 변화', research: '연구 발견' };
export interface IssueArticle {
  id: string; source: IssueSourceId; sourceName: string; title: string; url: string;
  publishedAt: string; excerpt: string; coverage: 'article' | 'feed';
}
export interface ArticleBrief {
  decision: 'issue' | 'model-release' | 'skip';
  title: string | null; summary: string | null; talkingPoint: string | null; caveat: string | null;
  category: IssueCategory | null; interest: number;
}
export interface IssueReport {
  id: string; source: IssueSourceId; sourceName: string; title: string; originalTitle: string;
  url: string; publishedAt: string; summary: string; caveat: string | null; coverage: IssueArticle['coverage'];
}
export interface AiIssue extends IllustratedItem {
  id: string; title: string; summary: string; talkingPoint: string; caveats: string[];
  category: IssueCategory; publishedAt: string; updatedAt: string; reports: IssueReport[];
  emphasis?: ReadingEmphasis;
}
export interface IssueSourceStatus {
  id: IssueSourceId; name: string; url: string; status: 'ok' | 'empty' | 'failed' | 'stale' | 'pending';
  checkedAt: string | null; count: number;
}
export interface IssuesFeed { localizationPending?:number; localizationFailed?:number;
  imagePending?: number;
  fetchedAt: string | null; curatedAt: string | null; collecting: boolean; curating: boolean;
  summaryPending: number; summaryFailed: number; groupingFailed: boolean; candidateCount: number;
  windowDays: number; items: AiIssue[]; sources: IssueSourceStatus[];
  highlightPending?: number; highlightFailed?: number;
}
