import type { ReadingEmphasis } from '../reading/emphasis.ts';
import type { IllustratedItem } from '../images/types.ts';
import type {ReadmeDetails} from './readme-briefs.ts';
export type TrendingPeriod = 'daily' | 'weekly';

export interface ProjectSummary {
  text: string;
  useCase: string | null;
  points: string[];
  kind: 'reviewed' | 'translated' | 'source' | 'readme';
  shortText?:string;
  readmeStatus?:'pending'|'completed'|'failed'|'insufficient';
  readme?:ReadmeDetails;
  translation?: { text: string; translatedAt: string };
  translationStatus?: 'pending' | 'failed';
  reviewedAt: string | null;
  sourceUrl: string;
}

export interface TrendingProject extends IllustratedItem {
  fullName: string;
  owner: string;
  name: string;
  url: string;
  rank: number;
  description: string;
  language: string | null;
  stars: number | null;
  forks: number | null;
  starsGained: number | null;
  summary: ProjectSummary;
  emphasis?: ReadingEmphasis;
}

export interface GithubFeed { localizationPending?:number; localizationFailed?:number;
  readmePending?:number;
  readmeFailed?:number;
  imagePending?: number;
  period: TrendingPeriod;
  fetchedAt: string;
  sourceUrl: string;
  projects: TrendingProject[];
  stale: boolean;
  warning: string | null;
  translationPending?: number;
  translationFailed?: number;
  highlightPending?: number;
  highlightFailed?: number;
}
