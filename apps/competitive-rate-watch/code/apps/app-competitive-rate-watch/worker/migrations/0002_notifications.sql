-- App settings (send mode, last notification windows).
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Every email the app sent or skipped, so instant alerts are not repeated.
CREATE TABLE IF NOT EXISTS sent_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  user_id TEXT NOT NULL,
  to_addr TEXT NOT NULL,
  subject TEXT NOT NULL,
  items TEXT NOT NULL,
  status TEXT NOT NULL,
  detail TEXT,
  sent_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sent_log_user ON sent_log (user_id, kind);
