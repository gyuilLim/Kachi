import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { getSqlite } from '../pigeon/local-database.ts';
import { HttpError } from '../pigeon/server.ts';
import type { Topic, TopicInput } from './types.ts';

const clean = (limit: number) => z.string().trim().min(1).max(limit).refine(value => !/[\u0000-\u001f\u007f]/u.test(value));
export const topicId = z.string().uuid();
export const topicInput = z.object({
  name: clean(80), description: z.string().trim().max(800),
  keywords: z.array(clean(60)).min(1).max(4).transform(values => [...new Set(values)]),
  sources: z.array(z.enum(['news', 'research', 'github'])).min(1).max(3).transform(values => [...new Set(values)]),
}).strict();
export function listTopics(): Topic[] {
  return getSqlite().prepare('SELECT definition FROM topics ORDER BY rowid').all().map(row => JSON.parse(String(row.definition)) as Topic);
}
export function getTopic(id: string): Topic {
  const row = getSqlite().prepare('SELECT definition FROM topics WHERE id=?').get(topicId.parse(id));
  if (!row) throw new HttpError(404, '관심 분야를 찾지 못했어요.');
  return JSON.parse(String(row.definition)) as Topic;
}
export function writeTopic(input: TopicInput, id?: string): Topic {
  const value = topicInput.parse(input), previous = id ? getTopic(id) : undefined;
  const db = getSqlite(), nameKey = value.name.normalize('NFKC').toLocaleLowerCase('en-US');
  const duplicate = db.prepare('SELECT id FROM topics WHERE name_key=?').get(nameKey);
  if (duplicate && duplicate.id !== previous?.id) throw new HttpError(409, '같은 이름의 관심 분야가 이미 있어요.');
  if (!previous && listTopics().length >= 8) throw new HttpError(409, '관심 분야는 최대 8개까지 추가할 수 있어요.');
  const now = new Date().toISOString();
  const topic: Topic = { ...value, id: previous?.id || randomUUID(), createdAt: previous?.createdAt || now, updatedAt: now };
  db.prepare('INSERT INTO topics(id,name_key,definition) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET name_key=excluded.name_key,definition=excluded.definition').run(topic.id, nameKey, JSON.stringify(topic));
  db.prepare('DELETE FROM github_cache WHERE key=?').run('topics:feed:' + topic.id);
  return topic;
}
export function deleteTopic(id: string) {
  getTopic(id);
  const db = getSqlite();
  db.prepare('DELETE FROM topics WHERE id=?').run(id);
  db.prepare('DELETE FROM github_cache WHERE key=?').run('topics:feed:' + id);
}
