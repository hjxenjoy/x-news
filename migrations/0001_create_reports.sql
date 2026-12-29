-- Report records and bodies live in D1.
-- slug is the stable public identifier and never reused for a different report.
-- Publishing a new daily/weekly/monthly report INSERTs a new row.
-- Replacing is allowed only for the same slug (a correction of that one report).
-- There is no DELETE path in the application.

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
