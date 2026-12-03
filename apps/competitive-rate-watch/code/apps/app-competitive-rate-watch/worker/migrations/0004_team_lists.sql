-- Who gets Rate Watch emails, shared by the whole team.
CREATE TABLE IF NOT EXISTS recipients (
  email TEXT PRIMARY KEY,
  daily INTEGER NOT NULL DEFAULT 1,
  monthly INTEGER NOT NULL DEFAULT 1,
  added_by TEXT NOT NULL,
  added_at TEXT NOT NULL
);
