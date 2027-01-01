import { getSqlite } from '../pigeon/local-database.ts';
import { ProcessFailure } from '../research/process-error.ts';
import { briefingKey, briefingLanguage } from '../i18n/briefing.ts';
import { digest } from '../issues/sources.ts';
import { curateTopic } from './curation.ts';
import { fetchTopicSource, pendingTopicSources } from './sources.ts';
import { getTopic, listTopics } from './store.ts';
import type { Topic, TopicEvidence, TopicFeed, TopicSourceKind, TopicSourceStatus, TopicStory } from './types.ts';

type Snapshot = { revision: string; fingerprint: string; checkedAt: string; items: TopicStory[]; sources: TopicSourceStatus[]; candidateCount: number; error: TopicFeed['error'] };
const revision = (topic: Topic) => digest(JSON.stringify([topic.name, topic.description, topic.keywords, topic.sources, topic.updatedAt]));
export class TopicsService {
  private tasks = new Map<string, { abort: AbortController; promise: Promise<void>; curating: boolean }>();
  private queue = new Map<string, Topic>();
  private attempted = new Map<string, number>();
  private timer: ReturnType<typeof setInterval> | undefined;
  private stopped = false;
  private language = briefingLanguage();
  private fetcher: typeof fetchTopicSource;
  private curator: typeof curateTopic;
  constructor(fetcher = fetchTopicSource, curator = curateTopic) { this.fetcher = fetcher; this.curator = curator; }
  private snapshot(topic: Topic): Snapshot | null {
    const row = getSqlite().prepare('SELECT data FROM github_cache WHERE key=?').get(briefingKey('topics:feed:' + topic.id, this.language));
    try { const saved = row ? JSON.parse(String(row.data)) as Snapshot : null; return saved?.revision === revision(topic) ? saved : null; } catch { return null; }
  }
  get(id: string, refresh = false): TopicFeed {
    this.syncLanguage();
    const topic = getTopic(id), saved = this.snapshot(topic), last = this.attempted.get(id) || (saved ? Date.parse(saved.checkedAt) : 0);
    if (process.env.KACHI_DISABLE_BACKGROUND !== '1' && !this.stopped && !this.tasks.has(id) && Date.now() - last >= (refresh ? 60_000 : 900_000)) {
      this.queue.set(id, topic); this.pump();
    }
    return { topic, items: saved?.items || [], sources: saved?.sources || pendingTopicSources(topic), checkedAt: saved?.checkedAt || null, candidateCount: saved?.candidateCount || 0, error: saved?.error || null, collecting: this.tasks.has(id) && !this.tasks.get(id)!.curating, curating: !!this.tasks.get(id)?.curating, queued: this.queue.has(id) };
  }
  // Work for the previous language is obsolete; the next read starts in the new one.
  private syncLanguage() {
    if (this.language === briefingLanguage()) return;
    for (const task of this.tasks.values()) task.abort.abort();
    this.queue.clear(); this.attempted.clear(); this.language = briefingLanguage();
  }
  private pump() {
    while (!this.stopped && this.tasks.size < 2 && this.queue.size) {
      const [id, topic] = this.queue.entries().next().value!; this.queue.delete(id);
      const abort = new AbortController();
      const task = { abort, promise: Promise.resolve(), curating: false };
      this.tasks.set(id, task); this.attempted.set(id, Date.now());
      task.promise = this.collect(topic, abort.signal).finally(() => { if (this.tasks.get(id) === task) this.tasks.delete(id); this.pump(); });
    }
  }
  private async collect(topic: Topic, signal: AbortSignal) {
    const previous = this.snapshot(topic), sources = pendingTopicSources(topic), evidence: TopicEvidence[] = [];
    await Promise.all(sources.map(async status => {
      try { const items = await this.fetcher(topic, status.kind, signal); signal.throwIfAborted(); evidence.push(...items); status.status = items.length ? 'ok' : 'empty'; status.count = items.length; }
      catch { status.status = 'failed'; }
    }));
    if (signal.aborted) return;
    const candidates = [...new Map(evidence.map(item => [item.id, item])).values()].sort((a, b) => a.id.localeCompare(b.id)).slice(0, 36);
    const fingerprint = digest(JSON.stringify(candidates));
    let items = previous?.items || [], error: TopicFeed['error'] = null;
    if (sources.every(source => source.status === 'failed')) error = 'unavailable';
    else {
      try {
        const task = this.tasks.get(topic.id); if (task) task.curating = true;
        if (!candidates.length) items = [];
        else if (previous?.fingerprint !== fingerprint || previous.error) items = await this.curator(topic, candidates, signal, this.language);
      } catch (failure) { error = failure instanceof ProcessFailure ? failure.code : 'invalid-output'; }
    }
    if (signal.aborted || this.stopped) return;
    // Deleting or editing a topic must not let an obsolete request recreate it.
    try { if (revision(getTopic(topic.id)) !== revision(topic)) return; } catch { return; }
    const checkedAt = new Date().toISOString();
    const data: Snapshot = { revision: revision(topic), fingerprint, checkedAt, sources, candidateCount: candidates.length, items, error };
    getSqlite().prepare('INSERT OR REPLACE INTO github_cache(key,data,updated_at) VALUES(?,?,?)').run(briefingKey('topics:feed:' + topic.id, this.language), JSON.stringify(data), checkedAt);
  }
  invalidate(id: string) { this.tasks.get(id)?.abort.abort(); this.queue.delete(id); this.attempted.delete(id); }
  start() { const check = () => { if (!this.stopped) for (const topic of listTopics()) this.get(topic.id); }; check(); this.timer = setInterval(check, 900_000); this.timer.unref(); }
  async idle() { while (this.tasks.size || this.queue.size) await Promise.all([...this.tasks.values()].map(task => task.promise)); }
  async shutdown() { this.stopped = true; clearInterval(this.timer); this.queue.clear(); for (const task of this.tasks.values()) task.abort.abort(); await Promise.all([...this.tasks.values()].map(task => task.promise)); }
}
let instance: TopicsService | undefined;
export const topicsService = () => instance ??= new TopicsService();
export async function shutdownTopics() { await instance?.shutdown(); }
