import { getSqlite } from '../pigeon/local-database.ts';
import { ModelBriefs } from './briefs.ts';
import { fetchModelSource, mergeModelCandidates, modelSources, sourceStatus, type SourceSpec } from './sources.ts';
import type { ModelCandidate, ModelsFeed, ModelSource } from './types.ts';

type Snapshot = { items: ModelCandidate[]; source: ModelSource };
type Fetcher = typeof fetchModelSource;
export class ModelFeedService {
  private task: Promise<void> | null = null; private abort = new AbortController();
  private stopped = false; private lastAttempt = 0; private interval: ReturnType<typeof setInterval> | undefined;
  private specs: SourceSpec[]; private fetcher: Fetcher; private briefs: ModelBriefs;
  constructor(fetcher: Fetcher = fetchModelSource, briefs = new ModelBriefs(), specs = modelSources) { this.fetcher = fetcher; this.briefs = briefs; this.specs = specs; }
  private snapshot(spec: SourceSpec): Snapshot {
    const row = getSqlite().prepare('SELECT data FROM github_cache WHERE key=?').get(`models:source:${spec.id}`);
    try { if (row) return JSON.parse(String(row.data)) as Snapshot; } catch { /* Re-fetch invalid snapshots. */ }
    return { items: [], source: sourceStatus(spec) };
  }
  private save(spec: SourceSpec, snapshot: Snapshot) { getSqlite().prepare('INSERT OR REPLACE INTO github_cache(key,data,updated_at) VALUES(?,?,?)').run(`models:source:${spec.id}`, JSON.stringify(snapshot), new Date().toISOString()); }
  get(refresh = false): ModelsFeed {
    const snapshots = this.specs.map(spec => this.snapshot(spec));
    const checked = snapshots.map(s => s.source.checkedAt).filter((value): value is string => !!value);
    const latest = checked.length ? checked.sort().at(-1)! : null;
    if (!this.task && !this.stopped && Date.now() - this.lastAttempt >= (refresh ? 60_000 : 15 * 60_000) && (!latest || refresh || Date.now() - Date.parse(latest) >= 15 * 60_000)) void this.collect();
    const items = this.briefs.localize(mergeModelCandidates(snapshots.flatMap(s => s.items)), !this.task);
    return { fetchedAt: latest, collecting: !!this.task, windowDays: 30, items, sources: snapshots.map(s => s.source), summaryPending: items.filter(i => i.briefingStatus === 'pending').length, summaryFailed: items.filter(i => i.briefingStatus === 'failed').length };
  }
  async collect(): Promise<void> {
    if (this.task) return this.task; if (this.stopped) return;
    this.lastAttempt = Date.now();
    this.task = (async () => {
      let position = 0;
      await Promise.all(Array.from({ length: Math.min(4, this.specs.length) }, async () => {
        while (position < this.specs.length && !this.stopped) {
          const spec = this.specs[position++]; const old = this.snapshot(spec);
          try {
            const items = await this.fetcher(spec, this.abort.signal);
            if (!this.stopped) this.save(spec, { items, source: { ...sourceStatus(spec), status: items.length ? 'ok' : 'empty', checkedAt: new Date().toISOString(), count: items.length } });
          } catch {
            if (!this.stopped) this.save(spec, { items: old.items, source: { ...old.source, status: old.items.length ? 'stale' : 'failed' } });
          }
        }
      }));
    })().finally(() => {
      this.task = null;
      if (!this.stopped) this.briefs.localize(mergeModelCandidates(this.specs.flatMap(spec => this.snapshot(spec).items)));
    });
    return this.task;
  }
  start() { this.get(); this.interval = setInterval(() => this.get(), 15 * 60_000); this.interval.unref(); }
  async shutdown() { this.stopped = true; clearInterval(this.interval); this.abort.abort(); await this.task; await this.briefs.shutdown(); }
}
let instance: ModelFeedService | undefined;
export function modelsFeed() { return instance ??= new ModelFeedService(); }
export async function shutdownModels() { await instance?.shutdown(); }
