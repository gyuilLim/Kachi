CREATE TABLE saved_items (id TEXT PRIMARY KEY NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, excerpt TEXT NOT NULL, source_url TEXT NOT NULL, saved_at TEXT NOT NULL, media TEXT NOT NULL, snapshot TEXT NOT NULL);
CREATE INDEX saved_items_saved_at ON saved_items(saved_at);
