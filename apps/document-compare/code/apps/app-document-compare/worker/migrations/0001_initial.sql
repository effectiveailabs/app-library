CREATE TABLE comparisons (
  id TEXT PRIMARY KEY,
  doc_a_name TEXT NOT NULL,
  doc_b_name TEXT NOT NULL,
  full_text INTEGER NOT NULL DEFAULT 0,
  -- uploading, processing, complete or failed
  status TEXT NOT NULL,
  error TEXT,
  change_count INTEGER NOT NULL DEFAULT 0,
  additions_count INTEGER NOT NULL DEFAULT 0,
  deletions_count INTEGER NOT NULL DEFAULT 0,
  modifications_count INTEGER NOT NULL DEFAULT 0,
  page_count_a INTEGER NOT NULL DEFAULT 0,
  page_count_b INTEGER NOT NULL DEFAULT 0,
  -- JSON the agent saves; the viewer shows a tab for each one that is set
  coverage_impact TEXT,
  filing_context TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX comparisons_created_at ON comparisons (created_at DESC);

CREATE TABLE change_annotations (
  comparison_id TEXT NOT NULL,
  change_id TEXT NOT NULL,
  explanation TEXT NOT NULL,
  -- broadens, restricts, clarifies or editorial
  coverage_effect TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (comparison_id, change_id)
);
