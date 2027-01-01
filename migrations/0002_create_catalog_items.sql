-- Accumulating catalog of agent skills, usage notes, principles, techniques,
-- articles, and tutorials. Each item has a stable id and a unique source URL,
-- so the same X post is stored once even if it also appears in a report.
-- Publishing a new item INSERTs a new row. Replacing is allowed only for the
-- same id. There is no DELETE path in the application.

CREATE TABLE IF NOT EXISTS catalog_items (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (
    kind IN ('agent_skill', 'usage', 'principle', 'technique', 'article', 'tutorial')
  ),
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  source_url TEXT NOT NULL UNIQUE,
  timestamp TEXT NOT NULL,
  source_account TEXT NOT NULL,
  is_sample INTEGER NOT NULL DEFAULT 0 CHECK (is_sample IN (0, 1)),
  collected_at TEXT NOT NULL,
  body_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_catalog_kind_collected
  ON catalog_items (kind, collected_at DESC);

CREATE INDEX IF NOT EXISTS idx_catalog_collected
  ON catalog_items (collected_at DESC);
