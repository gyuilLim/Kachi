import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { mkdirSync, readdirSync, readFileSync, chmodSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PROJECT_ROOT = fileURLToPath(new URL('../../', import.meta.url));
let connection: DatabaseSync | undefined;
export function getSqlite(): DatabaseSync {
  if (connection) return connection;
  const directory = resolve(process.env.KACHI_DATA_DIR || join(PROJECT_ROOT, 'data'));
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const file = join(directory, 'kachi.sqlite');
  const db = new DatabaseSync(file); chmodSync(file, 0o600);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  db.exec('CREATE TABLE IF NOT EXISTS local_migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
  for (const name of readdirSync(join(PROJECT_ROOT, 'drizzle')).filter(name => /^\d{4}_.+\.sql$/.test(name)).sort()) {
    if (db.prepare('SELECT id FROM local_migrations WHERE id=?').get(name)) continue;
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(readFileSync(join(PROJECT_ROOT, 'drizzle', name), 'utf8'));
      db.prepare('INSERT INTO local_migrations(id,applied_at) VALUES(?,?)').run(name, new Date().toISOString());
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); db.close(); throw error; }
  }
  connection = db; return db;
}
export function getLocalDatabase() {
  const db = getSqlite();
  return { prepare(sql: string) {
    const statement = db.prepare(sql); let values: SQLInputValue[] = [];
    const query = {
      bind(...parameters: SQLInputValue[]) { values = parameters; return query; },
      first<T = Record<string, unknown>>(): T | null { return statement.get(...values) as T || null; },
      all<T = Record<string, unknown>>() { return { results: statement.all(...values) as T[] }; },
      run() { statement.run(...values); return { success: true }; },
    }; return query;
  } };
}
export function closeLocalDatabase() { connection?.close(); connection = undefined; }
