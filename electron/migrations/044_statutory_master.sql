-- 044_statutory_master.sql
-- Phase 5A: Unified Effective-Dated Statutory Master Register, Signed Pack
-- Release History, and One-Click Rollback Snapshots.
-- PRAGMA user_version = 44

CREATE TABLE IF NOT EXISTS statutory_master (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL,
  domain TEXT NOT NULL CHECK(domain IN (
    'GST', 'TDS_TCS', 'INCOME_TAX', 'EINVOICE_EWAY',
    'DUE_DATES', 'ITC', 'DEPRECIATION', 'MCA_OTHER', 'APP_CONFIG'
  )),
  label TEXT NOT NULL,
  value_type TEXT NOT NULL CHECK(value_type IN (
    'paise', 'basis_points', 'integer', 'boolean', 'date', 'text', 'json'
  )),
  value_raw TEXT NOT NULL,
  unit TEXT NOT NULL,
  legal_reference TEXT NOT NULL,
  effective_from TEXT NOT NULL,
  effective_to TEXT,
  pack_version TEXT NOT NULL,
  source_note TEXT,
  is_user_override INTEGER NOT NULL DEFAULT 0,
  linked_targets_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(key, effective_from, is_user_override)
);

CREATE INDEX IF NOT EXISTS idx_stat_master_key_date
  ON statutory_master(key, effective_from DESC);
CREATE INDEX IF NOT EXISTS idx_stat_master_domain
  ON statutory_master(domain);

CREATE TABLE IF NOT EXISTS statutory_pack_releases (
  release_id TEXT PRIMARY KEY,
  pack_id TEXT NOT NULL,
  pack_version TEXT NOT NULL,
  publisher TEXT NOT NULL,
  release_date TEXT NOT NULL,
  applies_from TEXT NOT NULL,
  sha256_digest TEXT NOT NULL,
  applied_count INTEGER NOT NULL DEFAULT 0,
  skipped_override_count INTEGER NOT NULL DEFAULT 0,
  release_notes_json TEXT NOT NULL DEFAULT '{}',
  applied_at TEXT NOT NULL,
  applied_by TEXT NOT NULL,
  rolled_back_at TEXT
);

CREATE TABLE IF NOT EXISTS statutory_pack_rollback_snapshots (
  release_id TEXT PRIMARY KEY REFERENCES statutory_pack_releases(release_id) ON DELETE CASCADE,
  previous_rows_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
