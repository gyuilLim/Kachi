CREATE TABLE github_cache (key TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE research_runs (id TEXT PRIMARY KEY NOT NULL, repo TEXT NOT NULL, data TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE INDEX research_repo_updated ON research_runs(repo, updated_at);
