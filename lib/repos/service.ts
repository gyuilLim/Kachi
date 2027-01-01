import { briefingKey, briefingLanguage } from '../i18n/briefing.ts';
import { digest } from '../issues/sources.ts';
import { getSqlite } from '../pigeon/local-database.ts';
import { ProcessFailure, type ProcessFailureCode } from '../research/process-error.ts';
import { summarizeRepo } from './curation.ts';
import { fetchRepoFeed, isPrerelease } from './sources.ts';
import { feedKey, getRepo, listRepos } from './store.ts';
import type { FollowedRepo, RepoEntry, RepoStatus, RepoStory, ReposFeed } from './types.ts';

const HOUR = 3_600_000, DAY = 24 * HOUR;
/** Releases summarized per check, so following a repository does not summarize its whole history. */
const RECENT_RELEASES = 3;
const KEPT = 8, MAX_TRIES = 3;
type Kept = RepoStory & { hash: string; tries: number };
type Snapshot = { checkedAt: string; status: RepoStatus['status']; items: Kept[]; commitsAt: string | null; error: ProcessFailureCode | null };
type Task = { abort: AbortController; promise: Promise<void> };
const NO_NOTES = '작성된 릴리스 노트가 없어요. 원문에서 변경 내역을 확인해주세요.';

export class ReposService {
  private tasks = new Map<string, Task>();
  private queue = new Map<string, boolean>();
  private attempted = new Map<string, number>();
  private timer: ReturnType<typeof setInterval> | undefined;
  private stopped = false;
  private language = briefingLanguage();
  private fetcher: typeof fetchRepoFeed;
  private runner: typeof summarizeRepo;
  constructor(fetcher = fetchRepoFeed, runner = summarizeRepo) { this.fetcher = fetcher; this.runner = runner; }
  private snapshot(id: string): Snapshot | null {
    const row = getSqlite().prepare('SELECT data FROM github_cache WHERE key=?').get(briefingKey(feedKey(id), this.language));
    try { return row ? JSON.parse(String(row.data)) as Snapshot : null; } catch { return null; }
  }
  private save(id: string, data: Snapshot) {
    getSqlite().prepare('INSERT OR REPLACE INTO github_cache(key,data,updated_at) VALUES(?,?,?)').run(briefingKey(feedKey(id), this.language), JSON.stringify(data), data.checkedAt);
  }
  // Work for the previous language is obsolete; the next read starts in the new one.
  private syncLanguage() {
    if (this.language === briefingLanguage()) return;
    for (const task of this.tasks.values()) task.abort.abort();
    this.queue.clear(); this.attempted.clear(); this.language = briefingLanguage();
  }
  get(refresh = false): ReposFeed {
    this.syncLanguage();
    const repos = listRepos(), snapshots = new Map(repos.map(repo => [repo.id, this.snapshot(repo.id)]));
    for (const { id } of repos) {
      const saved = snapshots.get(id), last = this.attempted.get(id) ?? (saved ? Date.parse(saved.checkedAt) : 0);
      const wait = refresh ? 60_000 : saved?.error || saved?.status === 'failed' ? HOUR / 4 : HOUR;
      if (process.env.KACHI_DISABLE_BACKGROUND !== '1' && !this.stopped && !this.tasks.has(id) && !this.queue.has(id) && Date.now() - last >= wait) this.queue.set(id, refresh);
    }
    this.pump();
    const items = [...snapshots.values()].flatMap(saved => saved?.items || []).map(({ hash: _hash, tries: _tries, ...item }) => item as RepoStory);
    return {
      repos, items: items.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || a.id.localeCompare(b.id)),
      statuses: repos.map(({ id }) => { const saved = snapshots.get(id); return { id, status: saved?.status || 'pending', checkedAt: saved?.checkedAt || null, count: saved?.items.length || 0 }; }),
      collecting: this.tasks.size + this.queue.size > 0, error: [...snapshots.values()].find(saved => saved?.error)?.error || null,
    };
  }
  private pump() {
    while (!this.stopped && this.tasks.size < 2 && this.queue.size) {
      const [id, refresh] = this.queue.entries().next().value!; this.queue.delete(id);
      let repo: FollowedRepo; try { repo = getRepo(id); } catch { continue; }
      const abort = new AbortController(), task: Task = { abort, promise: Promise.resolve() };
      this.tasks.set(id, task); this.attempted.set(id, Date.now());
      task.promise = this.collect(repo, refresh, abort.signal).catch(() => {}).finally(() => { if (this.tasks.get(id) === task) this.tasks.delete(id); this.pump(); });
    }
  }
  private async collect(repo: FollowedRepo, refresh: boolean, signal: AbortSignal) {
    const previous = this.snapshot(repo.id), language = this.language;
    const state: Snapshot = { checkedAt: new Date().toISOString(), status: 'ok', items: previous?.items || [], commitsAt: previous?.commitsAt || null, error: null };
    // Unfollowing or editing during a check must not bring back obsolete stories.
    const store = () => {
      if (signal.aborted || this.stopped) return;
      try { if (getRepo(repo.id).updatedAt !== repo.updatedAt) return; } catch { return; }
      const kinds = (kind: RepoStory['kind']) => state.items.filter(item => item.kind === kind).sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, KEPT);
      state.items = [...kinds('release'), ...repo.commits ? kinds('commits') : []].filter(item => repo.prereleases || !item.version || !isPrerelease(item.version));
      this.save(repo.id, state);
    };
    const write = async (base: Pick<Kept, 'id' | 'kind' | 'name' | 'version' | 'publishedAt' | 'sources'>, entries: RepoEntry[]) => {
      const hash = digest(JSON.stringify(entries)), old = state.items.find(item => item.id === base.id), same = old?.hash === hash;
      if (same && (old.status === 'completed' || !refresh && old.tries >= MAX_TRIES)) return;
      const item: Kept = { ...base, repoId: repo.id, repo: repo.repo, hash, tries: (same ? old.tries : 0) + 1, summary: '', points: [], caveat: null, impact: null, status: 'failed' };
      if (entries.every(entry => entry.notes.length < 20 && entry.version)) Object.assign(item, { summary: NO_NOTES, status: 'completed' });
      else try { Object.assign(item, await this.runner(repo.repo, base.kind, entries, signal, language), { status: 'completed' }); }
      catch (error) {
        signal.throwIfAborted();
        // The provider itself is unavailable: keep what exists and try again later.
        if (error instanceof ProcessFailure && ['auth', 'rate-limit', 'unavailable'].includes(error.code)) throw error;
      }
      state.items = [item, ...state.items.filter(other => other.id !== item.id)]; store();
    };
    const project = repo.repo.split('/')[1], reference = ({ title, url, publishedAt }: RepoEntry) => ({ originalTitle: title, url, publishedAt });
    try {
      const [releases, commits] = await Promise.all([this.fetcher(repo.repo, 'releases', signal), repo.commits ? this.fetcher(repo.repo, 'commits', signal) : null]);
      const wanted = releases.entries.filter(entry => repo.prereleases || !isPrerelease(entry.version!));
      state.status = wanted.length || commits?.entries.length ? 'ok' : releases.entries.length ? 'prereleases' : 'empty';
      for (const entry of wanted.slice(0, RECENT_RELEASES)) await write({ id: digest(repo.repo.toLowerCase() + '\0' + entry.version).slice(0, 32), kind: 'release', name: `${project} ${entry.version}`, version: entry.version, publishedAt: entry.publishedAt, sources: [reference(entry)] }, [entry]);
      const digests = state.items.filter(item => item.kind === 'commits'), failed = digests.some(item => item.status === 'failed');
      const last = digests.filter(item => item.status === 'completed').sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))[0];
      // One digest a day at most, covering what is new since the previous one.
      if (commits && (failed || Date.now() - Date.parse(state.commitsAt || '1970-01-01') >= DAY)) {
        const fresh = commits.entries.filter(entry => Date.parse(entry.publishedAt) > (last ? Date.parse(last.publishedAt) : Date.now() - 7 * DAY));
        if (fresh.length) {
          const id = digest(repo.repo.toLowerCase() + '\0commits\0' + fresh[0].url).slice(0, 32);
          state.items = state.items.filter(item => item.kind !== 'commits' || item.status === 'completed' || item.id === id);
          await write({ id, kind: 'commits', name: project, version: null, publishedAt: fresh[0].publishedAt, sources: fresh.map(reference) }, fresh);
          state.commitsAt = new Date().toISOString();
        }
      }
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof ProcessFailure) state.error = error.code; else state.status = 'failed';
    }
    store();
  }
  /** Returns the repository under its current name; fails when it is missing or private. */
  async resolve(repo: string) { return (await this.fetcher(repo, 'releases', AbortSignal.timeout(20_000))).repo; }
  invalidate(id: string) { this.tasks.get(id)?.abort.abort(); this.tasks.delete(id); this.queue.delete(id); this.attempted.set(id, 0); }
  start() { this.get(); this.timer = setInterval(() => this.get(), HOUR / 4); this.timer.unref(); }
  async idle() { while (this.tasks.size || this.queue.size) await Promise.all([...this.tasks.values()].map(task => task.promise)); }
  async shutdown() { this.stopped = true; clearInterval(this.timer); this.queue.clear(); const tasks = [...this.tasks.values()]; for (const task of tasks) task.abort.abort(); await Promise.all(tasks.map(task => task.promise)); }
}
let instance: ReposService | undefined;
export const reposService = () => instance ??= new ReposService();
export async function shutdownRepos() { await instance?.shutdown(); }
