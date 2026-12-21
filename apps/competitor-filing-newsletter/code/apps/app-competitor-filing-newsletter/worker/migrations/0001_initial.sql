-- The desk's archive, as the original legacy app kept it in Postgres: one Markdown edition per
-- issue number, the producer's run records, and reader feedback.

CREATE TABLE IF NOT EXISTS editions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  issue_number INTEGER NOT NULL UNIQUE,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'frozen', 'sent')),
  content_md TEXT NOT NULL DEFAULT '',
  html_artifact_id TEXT,
  cb_path TEXT,
  sent_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  edition_id INTEGER REFERENCES editions(id),
  kind TEXT NOT NULL CHECK (kind IN ('weekly_loop', 'send', 'reply_ingest')),
  session_id TEXT,
  session_url TEXT,
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'succeeded', 'failed')),
  stats TEXT NOT NULL DEFAULT '{}',
  started_at TEXT NOT NULL,
  finished_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_runs_edition_id ON runs(edition_id);

CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  edition_id INTEGER REFERENCES editions(id),
  source TEXT NOT NULL DEFAULT 'email' CHECK (source IN ('email', 'app', 'chat')),
  sender_email TEXT,
  sender_name TEXT,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'triaged', 'incorporated')),
  incorporated_in_edition INTEGER,
  received_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_feedback_edition_id ON feedback(edition_id);
