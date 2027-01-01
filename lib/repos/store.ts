import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { validRepo } from '../github/readme.ts';
import { briefingKey, briefingLanguages } from '../i18n/briefing.ts';
import { getSqlite } from '../pigeon/local-database.ts';
import { HttpError } from '../pigeon/server.ts';
import type { FollowedRepo, RepoInput } from './types.ts';

export const MAX_REPOS = 20;
/** Accepts owner/name or any address inside a GitHub repository. */
export function repoName(input: string): string | null {
  const path = input.trim().replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, '').split(/[?#]/)[0];
  const [owner, name] = path.split('/'), repo = `${owner}/${(name || '').replace(/\.git$/i, '')}`;
  return validRepo(repo) && (path === input.trim() ? path.split('/').length === 2 : true) ? repo : null;
}
export const repoId = z.string().uuid();
const options = { commits: z.boolean(), prereleases: z.boolean() };
export const repoOptions = z.object(options).strict();
export const repoInput = z.object({
  ...options,
  repo: z.string().max(400).transform((value, context) => {
    const repo = repoName(value);
    if (!repo) { context.addIssue({ code: 'custom', message: 'Invalid repository' }); return z.NEVER; }
    return repo;
  }),
}).strict();

export function listRepos(): FollowedRepo[] {
  return getSqlite().prepare('SELECT definition FROM followed_repos ORDER BY name_key').all().map(row => JSON.parse(String(row.definition)) as FollowedRepo);
}
export function getRepo(id: string): FollowedRepo {
  const row = getSqlite().prepare('SELECT definition FROM followed_repos WHERE id=?').get(repoId.parse(id));
  if (!row) throw new HttpError(404, '저장소를 찾지 못했어요.');
  return JSON.parse(String(row.definition)) as FollowedRepo;
}
/** Checked before contacting GitHub, and again when saving. */
export function assertCanFollow(repo: string) {
  if (getSqlite().prepare('SELECT id FROM followed_repos WHERE name_key=?').get(repo.toLowerCase())) throw new HttpError(409, '이미 추가한 저장소예요.');
  if (listRepos().length >= MAX_REPOS) throw new HttpError(409, '저장소는 최대 20개까지 추가할 수 있어요.');
}
export function followRepo(input: RepoInput): FollowedRepo {
  assertCanFollow(input.repo);
  const now = new Date().toISOString(), repo: FollowedRepo = { ...input, id: randomUUID(), createdAt: now, updatedAt: now };
  getSqlite().prepare('INSERT INTO followed_repos(id,name_key,definition) VALUES(?,?,?)').run(repo.id, repo.repo.toLowerCase(), JSON.stringify(repo));
  return repo;
}
export function updateRepo(id: string, input: z.infer<typeof repoOptions>): FollowedRepo {
  const repo = { ...getRepo(id), ...input, updatedAt: new Date().toISOString() };
  getSqlite().prepare('UPDATE followed_repos SET definition=? WHERE id=?').run(JSON.stringify(repo), id);
  return repo;
}
export const feedKey = (id: string) => 'repos:feed:' + id;
export function unfollowRepo(id: string) {
  getRepo(id);
  const db = getSqlite();
  db.prepare('DELETE FROM followed_repos WHERE id=?').run(id);
  for (const language of briefingLanguages) db.prepare('DELETE FROM github_cache WHERE key=?').run(briefingKey(feedKey(id), language));
}
