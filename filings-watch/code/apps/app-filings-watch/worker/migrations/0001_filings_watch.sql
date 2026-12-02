CREATE TABLE watches (
  org_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  id TEXT NOT NULL,
  criteria TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (org_id, user_id, id)
);

CREATE TABLE filing_updates (
  org_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  id TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY (org_id, user_id, id)
);

CREATE INDEX filing_updates_feed ON filing_updates (org_id, user_id, recorded_at DESC, id DESC);
