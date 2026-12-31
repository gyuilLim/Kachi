import type { ReadingEmphasis } from '../reading/emphasis.ts';
import type { IllustratedItem } from '../images/types.ts';
import type {ProcessFailureCode} from '../research/process-error.ts';

export type NewsRegion = 'korea' | 'world';
export type NewsCategory = 'politics' | 'society' | 'economy' | 'international' | 'science' | 'environment' | 'culture' | 'sports';
export const newsCategories: Record<NewsCategory, string> = { politics: '정치', society: '사회', economy: '경제', international: '국제', science: '과학', environment: '환경', culture: '문화', sports: '스포츠' };
export type NewsSourceId = 'yna' | 'khan' | 'bbc' | 'guardian' | 'aljazeera' | 'google-kr' | 'google-world';
export interface NewsSource { id: NewsSourceId; name: string; url: string; hosts: string[]; region: NewsRegion; role: 'report' | 'discovery'; limit: number }
export interface NewsArticle {
  id: string; source: NewsSourceId; sourceName: string; publisher: string; origin: string;
  region: NewsRegion; role: NewsSource['role']; title: string; url: string; publishedAt: string;
  excerpt: string; coverage: 'feed' | 'article'; rank: number;
}
export interface NewsArticleBrief {
  keep: boolean; title: string | null; summary: string | null; context: string | null;
  caveat: string | null; category: NewsCategory | null; region: NewsRegion; importance: number;
}
export interface NewsClaim { text: string; sourceIds: string[] }
export interface NewsReport {
  id: string; sourceName: string; publisher: string; origin: string; title: string; originalTitle: string;
  url: string; publishedAt: string; summary: string; caveat: string | null; coverage: NewsArticle['coverage'];
}
export interface NewsEvent extends IllustratedItem {
  id: string; title: string; region: NewsRegion; category: NewsCategory; importance: number;
  summary: NewsClaim; impact: NewsClaim; developments: NewsClaim | null; differences: NewsClaim | null; uncertainty: NewsClaim | null;
  publishedAt: string; updatedAt: string; reports: NewsReport[]; emphasis?: ReadingEmphasis;
}
export interface NewsSourceStatus { id: NewsSourceId; name: string; url: string; region: NewsRegion; role: NewsSource['role']; status: 'ok' | 'empty' | 'failed' | 'stale' | 'pending'; checkedAt: string | null; count: number }
export interface NewsFeed { localizationPending?:number; localizationFailed?:number;
  curationError?: {code:ProcessFailureCode|'validation';phase:'selecting'|'summarizing'|'grouping';occurredAt:string;retryAt:string}|null;
  imagePending?: number;
  fetchedAt: string | null; curatedAt: string | null; collecting: boolean; curating: boolean;
  phase: 'idle' | 'selecting' | 'summarizing' | 'grouping'; summaryPending: number; summaryFailed: number;
  curationFailed: boolean; candidateCount: number; windowDays: number; items: NewsEvent[];
  sources: NewsSourceStatus[]; highlightPending?: number; highlightFailed?: number;
}
