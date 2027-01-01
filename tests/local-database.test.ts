import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getSqlite, closeLocalDatabase } from '../lib/pigeon/local-database.ts';

test('public migrations apply once and retain caches after reopening SQLite', () => {
  const directory = mkdtempSync(join(tmpdir(), 'kachi-db-test-'));
  const previous = process.env.KACHI_DATA_DIR; process.env.KACHI_DATA_DIR = directory;
  try {
    getSqlite().prepare('INSERT INTO github_cache(key,data,updated_at) VALUES(?,?,?)').run('test', '{"ready":true}', new Date().toISOString());
    closeLocalDatabase();
    assert.equal(JSON.parse(String(getSqlite().prepare('SELECT data FROM github_cache WHERE key=?').get('test')!.data)).ready, true);
    assert.equal(getSqlite().prepare('SELECT count(*) AS n FROM local_migrations').get()!.n, 4);
    const tables = getSqlite().prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(row => row.name).sort();
    assert.deepEqual(tables, ['followed_repos','github_cache','local_migrations','research_runs','saved_items','topics']);
  } finally {
    closeLocalDatabase(); if (previous === undefined) delete process.env.KACHI_DATA_DIR; else process.env.KACHI_DATA_DIR = previous;
    rmSync(directory, { recursive:true, force:true });
  }
});
