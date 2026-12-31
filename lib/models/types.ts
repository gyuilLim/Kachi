import type { ReadingEmphasis } from '../reading/emphasis.ts';
import type { IllustratedItem } from '../images/types.ts';
export type ModelEventKind = 'announcement' | 'release-reported' | 'repository' | 'api-listed';
export interface ModelEvidence { id: string; source: string; kind: ModelEventKind; title: string; url: string; date: string | null; dateLabel: string; excerpt: string }
export interface ModelCandidate {
  id: string; name: string; maker: string; evidence: ModelEvidence[];
  task: string | null; context: number | null; inputPrice: number | null; outputPrice: number | null;
  license: string | null; apiUrl: string | null; weightsUrl: string | null;
}
export interface ModelBrief { summary: string; useCase: string; changes: string | null; caveat: string | null; sourceIds: string[] }
export interface ModelNews extends ModelCandidate, IllustratedItem { firstSeenAt: string; brief: ModelBrief | null; briefingStatus: 'pending' | 'completed' | 'failed'; emphasis?: ReadingEmphasis }
export interface ModelSource { id: string; name: string; url: string; status: 'ok' | 'empty' | 'failed' | 'stale' | 'pending'; checkedAt: string | null; count: number }
export interface ModelsFeed { localizationPending?:number; localizationFailed?:number; fetchedAt: string | null; collecting: boolean; summaryPending: number; summaryFailed: number; windowDays: number; items: ModelNews[]; sources: ModelSource[]; highlightPending?: number; highlightFailed?: number; imagePending?: number }
export const modelEventLabels: Record<ModelEventKind, string> = { announcement: '공식 발표', 'release-reported': '출시 추적', repository: '모델 저장소', 'api-listed': 'API 등록' };
