-- One row per refresh run; detail holds the counts and the diff.
CREATE TABLE IF NOT EXISTS refresh_runs (
  id TEXT PRIMARY KEY,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  status TEXT NOT NULL,
  started_by TEXT NOT NULL,
  detail TEXT
);

-- 0% rate filings waiting for (or holding) a reading of what changed inside.
CREATE TABLE IF NOT EXISTS zero_readings (
  t TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  brand TEXT,
  state TEXT,
  product TEXT,
  description TEXT,
  reading TEXT,
  note TEXT,
  updated_at TEXT NOT NULL
);
