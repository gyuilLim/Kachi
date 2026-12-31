import { getSqlite } from '../pigeon/local-database.ts';
import { savedId, savedPreview, snapshotInput, type SavedIndex, type SavedItem, type SaveInput } from './types.ts';

export function listSaved(): SavedIndex[] {
  return getSqlite().prepare('SELECT id, kind, title, excerpt, source_url, saved_at, media FROM saved_items ORDER BY saved_at DESC, id ASC').all().map(row => ({ id: String(row.id), kind: row.kind as SavedIndex['kind'], title: String(row.title), excerpt: String(row.excerpt), sourceUrl: String(row.source_url), savedAt: String(row.saved_at), ...JSON.parse(String(row.media)) }));
}
export function getSaved(id: string): SavedItem | null {
  const row = getSqlite().prepare('SELECT snapshot, saved_at FROM saved_items WHERE id=?').get(id);
  return row ? { ...JSON.parse(String(row.snapshot)), id, savedAt: String(row.saved_at) } : null;
}
export function saveItem(input: SaveInput): SavedItem {
  const snapshot = snapshotInput(input), id = savedId(snapshot), preview = savedPreview(snapshot);
  // Repeated requests retain the exact content and timestamp first saved.
  getSqlite().prepare('INSERT INTO saved_items(id,kind,title,excerpt,source_url,saved_at,media,snapshot) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').run(id, snapshot.kind, preview.title, preview.excerpt, preview.sourceUrl, new Date().toISOString(), JSON.stringify({ image: preview.image, imageStatus: preview.imageStatus }), JSON.stringify(snapshot));
  return getSaved(id)!;
}
export function removeSaved(id: string): void { getSqlite().prepare('DELETE FROM saved_items WHERE id=?').run(id); }
