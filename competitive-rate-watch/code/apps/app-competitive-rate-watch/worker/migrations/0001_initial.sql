-- Per-user settings: watchlist, read state, alert choices.
CREATE TABLE IF NOT EXISTS prefs (
  user_id TEXT PRIMARY KEY,
  prefs TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- People who may replace the filing dataset (the monthly refresh).
CREATE TABLE IF NOT EXISTS admins (
  user_id TEXT PRIMARY KEY,
  added_at TEXT NOT NULL
);

-- Dataset uploads arrive in pieces; the assembled file is stored in BLOBS.
CREATE TABLE IF NOT EXISTS dataset_parts (
  upload_id TEXT NOT NULL,
  idx INTEGER NOT NULL,
  body TEXT NOT NULL,
  PRIMARY KEY (upload_id, idx)
);

CREATE TABLE IF NOT EXISTS dataset_versions (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  filings INTEGER NOT NULL,
  data_date TEXT
);
