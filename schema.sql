-- Canonical D1 schema for AI news reports and the skills catalog.
-- Apply with migrations in normal use:
--   npx wrangler d1 migrations apply ai-news-reports --local
--   npx wrangler d1 migrations apply ai-news-reports --remote
--
-- This file matches migrations/0001_create_reports.sql and
-- migrations/0002_create_catalog_items.sql, and is kept for readers
-- who want the schema in one place.

CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('daily', 'weekly', 'monthly')),
  title TEXT NOT NULL,
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  published_at TEXT NOT NULL,
  is_sample INTEGER NOT NULL DEFAULT 0 CHECK (is_sample IN (0, 1)),
  body_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_reports_kind_published
  ON reports (kind, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_reports_published
  ON reports (published_at DESC);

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

-- Insert a new report. Fails if the slug already exists, so an older report
-- cannot be overwritten by accident.
--
-- INSERT INTO reports (
--   slug, kind, title, period_start, period_end, published_at, is_sample, body_json
-- ) VALUES (
--   'daily-2026-12-30',
--   'daily',
--   'AI 资讯日报 · 2026-12-30',
--   '2026-12-30',
--   '2026-12-30',
--   '2026-12-30T21:00:00+08:00',
--   0,
--   '{...report json...}'
-- );

-- Correct one existing report without touching any other slug:
--
-- UPDATE reports
-- SET
--   kind = 'daily',
--   title = 'AI 资讯日报 · 2026-12-30',
--   period_start = '2026-12-30',
--   period_end = '2026-12-30',
--   published_at = '2026-12-30T21:00:00+08:00',
--   is_sample = 0,
--   body_json = '{...corrected report json...}',
--   updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
-- WHERE slug = 'daily-2026-12-30';
