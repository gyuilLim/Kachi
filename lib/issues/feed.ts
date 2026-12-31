import { getSqlite } from '../pigeon/local-database.ts';
import { IssueCurator } from './curation.ts';
import { fetchIssueSource, issueSources, issueSourceStatus, type IssueSource } from './sources.ts';
import type { IssueArticle, IssuesFeed, IssueSourceStatus } from './types.ts';

type Snapshot = { items: IssueArticle[]; source: IssueSourceStatus };
export class IssueFeedService {
  private task: Promise<void> | null = null; private abort = new AbortController(); private stopped = false;
  private lastAttempt = 0; private interval: ReturnType<typeof setInterval> | undefined;
  private fetcher: typeof fetchIssueSource; private curator: IssueCurator; private specs: IssueSource[];
  constructor(fetcher = fetchIssueSource, curator = new IssueCurator(), specs = issueSources) { this.fetcher = fetcher; this.curator = curator; this.specs = specs; }
  private snapshot(spec: IssueSource): Snapshot {
    const row = getSqlite().prepare('SELECT data FROM github_cache WHERE key=?').get('issues:source:' + spec.id);
    try { if (row) { const saved = JSON.parse(String(row.data)) as Snapshot; if (Array.isArray(saved.items) && saved.source.id === spec.id) return saved; } } catch { /* Re-fetch malformed cache. */ }
    return { items: [], source: issueSourceStatus(spec) };
  }
  private articles() { return this.specs.flatMap(spec => this.snapshot(spec).items).filter(article => Date.parse(article.publishedAt) >= Date.now() - 7 * 86_400_000); }
  get(refresh = false): IssuesFeed {
    const snapshots = this.specs.map(spec => this.snapshot(spec));
    const dates = snapshots.map(snapshot => snapshot.source.checkedAt).filter((date): date is string => !!date).sort();
    const latest = dates.at(-1) || null;
    if (!this.task && !this.stopped && Date.now() - this.lastAttempt >= (refresh ? 60_000 : 900_000) && (!latest || refresh || Date.now() - Date.parse(latest) >= 900_000)) void this.collect();
    const articles = this.articles();
    const status = this.task ? this.curator.get() : this.curator.update(articles);
    return { ...status, fetchedAt: latest, collecting: !!this.task, candidateCount: articles.length, windowDays: 7, sources: snapshots.map(snapshot => snapshot.source) };
  }
  async collect(): Promise<void> {
    if (this.task) return this.task; if (this.stopped) return;
    this.lastAttempt = Date.now();
    this.task = Promise.all(this.specs.map(async spec => {
      const previous = this.snapshot(spec);
      try {
        const items = await this.fetcher(spec, this.abort.signal);
        if (!this.stopped) this.save(spec, { items, source: { ...issueSourceStatus(spec), status: items.length ? 'ok' : 'empty', checkedAt: new Date().toISOString(), count: items.length } });
      } catch { if (!this.stopped) this.save(spec, { items: previous.items, source: { ...previous.source, status: previous.items.length ? 'stale' : 'failed' } }); }
    })).then(() => {}).finally(() => { this.task = null; if (!this.stopped) this.curator.update(this.articles()); });
    return this.task;
  }
  private save(spec: IssueSource, snapshot: Snapshot) { getSqlite().prepare('INSERT OR REPLACE INTO github_cache(key,data,updated_at) VALUES(?,?,?)').run('issues:source:' + spec.id, JSON.stringify(snapshot), new Date().toISOString()); }
  start() { this.get(); this.interval = setInterval(() => this.get(true), 900_000); this.interval.unref(); }
  async shutdown() { this.stopped = true; clearInterval(this.interval); this.abort.abort(); await this.task; await this.curator.shutdown(); }
}
let instance: IssueFeedService | undefined;
export function issuesFeed() { return instance ??= new IssueFeedService(); }
export async function shutdownIssues() { await instance?.shutdown(); }
