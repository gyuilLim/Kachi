import { randomUUID } from 'node:crypto';
import { getSqlite } from '../pigeon/local-database.ts';
import { HttpError } from '../pigeon/server.ts';
import type { GithubFeed, TrendingProject } from '../github/types.ts';
import { executeResearch, researchAvailable } from './runtime.ts';
import { activeStatuses, type ResearchRun, type ResearchState } from './types.ts';

type Runner = typeof executeResearch;
type Job = { run: ResearchRun; project: TrendingProject; controller: AbortController };

export class ResearchService {
  private queue: Job[] = [];
  private current: Job | null = null;
  private task: Promise<void> | null = null;
  private stopped = false;
  private runner: Runner;
  private availability: typeof researchAvailable;
  private observers = new Map<string, Set<(state: ResearchState) => void>>();
  constructor(runner: Runner = executeResearch, availability = researchAvailable) {
    this.runner = runner; this.availability = availability;
    // Work from an earlier server process cannot still be running in this worker.
    for (const row of getSqlite().prepare('SELECT data FROM research_runs').all()) {
      const run = JSON.parse(String(row.data)) as ResearchRun;
      if (activeStatuses.has(run.status)) this.finish(run, 'failed', '서버가 다시 시작되어 조사가 중단됐어요. 다시 조사해주세요.');
    }
  }
  private save(run: ResearchRun) {
    run.updatedAt = new Date().toISOString();
    getSqlite().prepare('INSERT INTO research_runs (id, repo, data, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at').run(run.id, run.repo.toLowerCase(), JSON.stringify(run), run.updatedAt);
    const listeners = this.observers.get(run.repo.toLowerCase());
    if (listeners?.size) {
      const state = this.state(run.repo);
      for (const listener of listeners) try { listener(state); } catch { /* A disconnected viewer must not interrupt research. */ }
    }
  }
  latest(repo: string): ResearchRun | null {
    const row = getSqlite().prepare('SELECT data FROM research_runs WHERE repo = ? ORDER BY updated_at DESC, rowid DESC LIMIT 1').get(repo.toLowerCase());
    return row ? JSON.parse(String(row.data)) as ResearchRun : null;
  }
  state(repo: string): ResearchState { return { run: this.latest(repo), ...this.availability() }; }
  subscribe(repo: string, observer: (state: ResearchState) => void) {
    const key = repo.toLowerCase(); const listeners = this.observers.get(key) ?? new Set();
    listeners.add(observer); this.observers.set(key, listeners);
    return () => { listeners.delete(observer); if (!listeners.size) this.observers.delete(key); };
  }
  get observerCount() { return [...this.observers.values()].reduce((count, values) => count + values.size, 0); }
  private project(repo: string): TrendingProject {
    for (const row of getSqlite().prepare("SELECT data FROM github_cache WHERE key IN ('feed:daily', 'feed:weekly')").all()) {
      const feed = JSON.parse(String(row.data)) as GithubFeed;
      const project = feed.projects.find(p => p.fullName.toLowerCase() === repo.toLowerCase());
      if (project) return project;
    }
    throw new HttpError(404, '현재 GitHub 목록의 프로젝트를 선택해주세요.');
  }
  start(repo: string, refresh = false): ResearchState {
    const last = this.latest(repo);
    if (last && activeStatuses.has(last.status)) return this.state(repo);
    if (!refresh && last?.status === 'completed' && Date.now() - Date.parse(last.finishedAt!) < 6 * 3_600_000) return this.state(repo);
    const available = this.availability();
    if (!available.available) throw new HttpError(503, available.reason!);
    if (this.stopped) throw new HttpError(503, '서버를 다시 연결한 뒤 시도해주세요.');
    const project = this.project(repo);
    if (last && Date.now() - Date.parse(last.createdAt) < 60_000) throw new HttpError(429, '조금 전에 조사했어요. 1분 뒤 다시 시도해주세요.');
    if (this.queue.length >= 4) throw new HttpError(429, '조사 대기열이 가득 찼어요. 진행 중인 조사가 끝나면 다시 시도해주세요.');
    const now = new Date().toISOString();
    const run: ResearchRun = { id: randomUUID(), repo: project.fullName, topic: project.name, status: 'queued', stage: '앞선 조사가 끝나면 시작해요.', createdAt: now, updatedAt: now, finishedAt: null, error: null, result: last?.result ?? null, phase: null };
    this.save(run); this.queue.push({ run, project, controller: new AbortController() }); this.pump();
    return this.state(repo);
  }
  cancel(repo: string, runId: string): ResearchState {
    const job = [this.current, ...this.queue].find(job => job?.run.id === runId && job.run.repo.toLowerCase() === repo.toLowerCase());
    if (!job) {
      if (this.latest(repo)?.id === runId) return this.state(repo);
      throw new HttpError(409, '조사 상태가 바뀌었어요. 새로 확인해주세요.');
    }
    job.controller.abort(); this.finish(job.run, 'cancelled', '조사를 중지했어요.');
    this.queue = this.queue.filter(item => item !== job);
    return this.state(repo);
  }
  private finish(run: ResearchRun, status: ResearchRun['status'], error: string | null = null) {
    run.status = status; run.error = error; run.finishedAt = new Date().toISOString();
    run.stage = status === 'completed' ? '조사를 마쳤어요.' : status === 'partial' ? '확인한 자료를 저장했어요.' : error || '조사를 마쳤어요.';
    this.save(run);
  }
  private pump() {
    if (this.current || this.stopped) return;
    const job = this.queue.shift(); if (!job) return;
    this.current = job; job.run.status = 'running'; job.run.phase = 'collecting'; job.run.stage = '조사를 시작하고 있어요.'; this.save(job.run);
    this.task = (async () => {
      try {
        const result = await this.runner(job.project, job.run.id, job.controller.signal, (message, progress) => {
          if (!job.controller.signal.aborted) {
            job.run.stage = message;
            if (progress) { job.run.phase = progress.phase; if (progress.result) job.run.result = structuredClone(progress.result); }
            this.save(job.run);
          }
        });
        if (!job.controller.signal.aborted) {
          job.run.result = result;
          const incomplete = !result.synthesis || result.coverage.some(c => !['ok', 'no-results', 'not-enabled'].includes(c.status));
          this.finish(job.run, incomplete ? 'partial' : 'completed');
        }
      } catch {
        if (!job.controller.signal.aborted) this.finish(job.run, 'failed', '자료 조사를 완료하지 못했어요. 잠시 후 다시 시도해주세요.');
      } finally { this.current = null; this.task = null; this.pump(); }
    })();
  }
  async shutdown() {
    this.stopped = true;
    for (const job of [this.current, ...this.queue]) if (job && activeStatuses.has(job.run.status)) {
      job.controller.abort(); this.finish(job.run, 'cancelled', '서버 종료로 조사가 중단됐어요. 다시 조사해주세요.');
    }
    this.queue = []; await this.task;
  }
}

let service: ResearchService | undefined;
export function researchService() { return service ??= new ResearchService(); }
export async function shutdownResearch() { await service?.shutdown(); }
