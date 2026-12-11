-- 039_hsn_and_statutory_packs.sql
-- Batch 4: offline HSN/SAC directory (FTS5) + statutory pack history.
-- Additive only; no ALTER of legacy columns.
-- PRAGMA user_version set by migrationRunner (39).

-- Master HSN/SAC directory.
CREATE TABLE IF NOT EXISTS hsn_sac_master (
  code TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  chapter INTEGER NOT NULL,
  is_service INTEGER NOT NULL DEFAULT 0,
  rate_bp INTEGER NOT NULL DEFAULT 0,
  cess_bp INTEGER NOT NULL DEFAULT 0,
  unit_of_measure TEXT,
  is_user_override INTEGER NOT NULL DEFAULT 0,
  effective_from TEXT,
  effective_to TEXT,
  source_note TEXT,
  verified_on TEXT,
  updated_at TEXT
);

-- FTS5 external-content table keyed by hsn_sac_master.code.
CREATE VIRTUAL TABLE IF NOT EXISTS hsn_sac_fts USING fts5(
  code,
  description,
  content='hsn_sac_master',
  content_rowid='rowid',
  tokenize='unicode61 remove_diacritics 2'
);

-- Explicit sync triggers (FTS5 external-content requires all 3).
CREATE TRIGGER IF NOT EXISTS hsn_sac_fts_ai AFTER INSERT ON hsn_sac_master BEGIN
  INSERT INTO hsn_sac_fts(rowid, code, description)
  VALUES (new.rowid, new.code, new.description);
END;

CREATE TRIGGER IF NOT EXISTS hsn_sac_fts_ad AFTER DELETE ON hsn_sac_master BEGIN
  INSERT INTO hsn_sac_fts(hsn_sac_fts, rowid, code, description)
  VALUES ('delete', old.rowid, old.code, old.description);
END;

CREATE TRIGGER IF NOT EXISTS hsn_sac_fts_au AFTER UPDATE ON hsn_sac_master BEGIN
  INSERT INTO hsn_sac_fts(hsn_sac_fts, rowid, code, description)
  VALUES ('delete', old.rowid, old.code, old.description);
  INSERT INTO hsn_sac_fts(rowid, code, description)
  VALUES (new.rowid, new.code, new.description);
END;

-- Statutory pack import audit trail.
CREATE TABLE IF NOT EXISTS statutory_pack_history (
  id TEXT PRIMARY KEY,
  pack_kind TEXT NOT NULL CHECK(pack_kind IN ('HSN', 'TDS', 'TCS', 'GST_RATE')),
  source_name TEXT NOT NULL,
  source_hash TEXT NOT NULL,
  added_count INTEGER NOT NULL DEFAULT 0,
  updated_count INTEGER NOT NULL DEFAULT 0,
  skipped_override_count INTEGER NOT NULL DEFAULT 0,
  imported_at TEXT NOT NULL,
  imported_by TEXT,
  notes TEXT
);

-- TDS/TCS override layer (append-only overrides of built-in masters).
CREATE TABLE IF NOT EXISTS tds_tcs_user_overrides (
  id TEXT PRIMARY KEY,
  section_code TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('TDS','TCS')),
  rate_bp_company INTEGER,
  rate_bp_individual INTEGER,
  rate_bp_no_pan INTEGER,
  threshold_single_paise INTEGER,
  threshold_annual_paise INTEGER,
  notes TEXT,
  is_user_override INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT,
  UNIQUE(section_code, kind)
);

-- GST rate overrides (per HSN/SAC).
CREATE TABLE IF NOT EXISTS gst_rate_user_overrides (
  code TEXT PRIMARY KEY,
  rate_bp INTEGER NOT NULL,
  cess_bp INTEGER NOT NULL DEFAULT 0,
  effective_from TEXT,
  notes TEXT,
  updated_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_hsn_chapter ON hsn_sac_master(chapter);
CREATE INDEX IF NOT EXISTS idx_hsn_is_service ON hsn_sac_master(is_service);
CREATE INDEX IF NOT EXISTS idx_hsn_override ON hsn_sac_master(is_user_override);
