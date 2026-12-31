export type ResearchStatus = 'queued' | 'running' | 'completed' | 'partial' | 'failed' | 'cancelled';
export type ResearchPhase = 'collecting' | 'summarizing' | 'verifying';
export interface ResearchProgress { phase: ResearchPhase; result?: ResearchResult }
export interface ResearchEvidence {
  id: string; title: string; url: string; source: string; publishedAt: string | null;
  excerpt: string; engagement: Record<string, number>; dateKnown: boolean;
}
export interface ResearchClaim { text: string; sourceIds: string[] }
export interface ResearchSynthesis {
  overview: ResearchClaim;
  changes: ResearchClaim[];
  experiences: ResearchClaim[];
  caveats: ResearchClaim[];
  attention: ResearchClaim & { confirmed: boolean };
  sources: { id: string; title: string; kind: 'official' | 'firsthand' | 'discussion' | 'promotion' | 'unknown' }[];
}
export interface ResearchResult {
  engineVersion: string; generatedAt: string; windowDays: number;
  evidence: ResearchEvidence[]; coverage: { source: string; status: string }[];
  synthesis: ResearchSynthesis | null;
  warning: string | null;
}
export interface ResearchRun {
  id: string; repo: string; topic: string; status: ResearchStatus; stage: string;
  createdAt: string; updatedAt: string; finishedAt: string | null;
  error: string | null; result: ResearchResult | null;
  phase?: ResearchPhase | null;
}
export interface ResearchState { localization?: import('../i18n/content.ts').ContentLocalization; run: ResearchRun | null; available: boolean; reason: string | null }
export const sourceLabels: Record<string, string> = { reddit: 'Reddit', hackernews: 'Hacker News', github: 'GitHub', grounding: '웹', x: 'X', youtube: 'YouTube' };
export const coverageLabels: Record<string, string> = { ok: '수집 완료', partial: '일부 수집', 'no-results': '검색 결과 없음', 'not-enabled': '연결 안 됨', 'rate-limited': '요청 제한', 'auth-failed': '인증 실패', timeout: '응답 시간 초과', unreachable: '연결 실패', error: '수집 실패', 'schema-drift': '응답 형식 변경', 'skipped-unconfigured': '연결 안 됨' };
export const activeStatuses = new Set<ResearchStatus>(['queued', 'running']);
