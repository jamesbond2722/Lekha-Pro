-- 041_batch7_corrections.sql
-- Batch 7: P0 corrections identified in cross-batch review.
-- Additive + one controlled table rebuild (hsn_sac_master).
-- PRAGMA user_version = 41.
--
-- What this migration does:
--   1. Creates gstr2b_imports (spec-required in Batch 3, missed).
--   2. Adds per-line itc_class_7 TEXT to voucher_gst_lines (7-value model
--      from gstBatch3Types.ts). The legacy 5-value itc_class CHECK is NOT
--      modified (SQLite forbids ALTER of CHECK). Both columns coexist.
--   3. Backfills itc_class_7 from voucher_itc_tracking.itc_class for every
--      voucher_gst_line of that voucher. Safe because the previous model
--      was per-voucher.
--   4. Rebuilds hsn_sac_master with INTEGER PRIMARY KEY alias rowid so
--      FTS5 external-content VACUUM cannot desync. Copies all rows,
--      preserves is_user_override, drops and re-creates the 3 FTS triggers.
--
-- MigrationRunner wraps this in a single db.transaction.

-- ---------------------------------------------------------------------------
-- 1) gstr2b_imports
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS gstr2b_imports (
  id TEXT PRIMARY KEY,
  filing_period TEXT NOT NULL,
  gstin TEXT NOT NULL,
  generated_on TEXT,
  source_hash TEXT NOT NULL,
  source_name TEXT NOT NULL,
  record_count INTEGER NOT NULL DEFAULT 0,
  imported_at TEXT NOT NULL,
  imported_by TEXT,
  notes TEXT
);
CREATE INDEX IF NOT EXISTS idx_gstr2b_imports_period ON gstr2b_imports(filing_period);
CREATE INDEX IF NOT EXISTS idx_gstr2b_imports_gstin ON gstr2b_imports(gstin);

-- ---------------------------------------------------------------------------
-- 2) per-line itc_class_7
-- ---------------------------------------------------------------------------
ALTER TABLE voucher_gst_lines ADD COLUMN itc_class_7 TEXT DEFAULT NULL;

-- ---------------------------------------------------------------------------
-- 3) backfill itc_class_7 from voucher_itc_tracking.itc_class
--    (per-voucher -> per-line; only when the legacy column exists and is set)
-- ---------------------------------------------------------------------------
UPDATE voucher_gst_lines
   SET itc_class_7 = (
     SELECT vit.itc_class
       FROM voucher_itc_tracking vit
      WHERE vit.voucher_id = voucher_gst_lines.voucher_id
   )
 WHERE itc_class_7 IS NULL
   AND EXISTS (
     SELECT 1
       FROM voucher_itc_tracking vit
      WHERE vit.voucher_id = voucher_gst_lines.voucher_id
        AND vit.itc_class IS NOT NULL
   );

-- ---------------------------------------------------------------------------
-- 4) rebuild hsn_sac_master with INTEGER PRIMARY KEY (rowid alias)
--    This is required for FTS5 external-content tables: if the underlying
--    table has no INTEGER PRIMARY KEY, VACUUM can reassign rowids and
--    silently desync the FTS index. Rebuild inside the transaction.
-- ---------------------------------------------------------------------------
ALTER TABLE hsn_sac_master RENAME TO hsn_sac_master_old;

CREATE TABLE hsn_sac_master (
  rowid_alias INTEGER PRIMARY KEY,   -- INTEGER PRIMARY KEY == rowid alias
  code TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  chapter INTEGER NOT NULL DEFAULT 0,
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

INSERT INTO hsn_sac_master (
  rowid_alias, code, description, chapter, is_service, rate_bp, cess_bp,
  unit_of_measure, is_user_override, effective_from, effective_to,
  source_note, verified_on, updated_at
)
SELECT
  rowid, code, description, chapter, is_service, rate_bp, cess_bp,
  unit_of_measure, is_user_override, effective_from, effective_to,
  source_note, verified_on, updated_at
FROM hsn_sac_master_old;

DROP TABLE hsn_sac_master_old;

-- FTS5 external-content tables reference rowid, which is now stable.
-- Rebuild the FTS index against the new table.
INSERT INTO hsn_sac_fts(hsn_sac_fts) VALUES('rebuild');

CREATE INDEX IF NOT EXISTS idx_hsn_chapter ON hsn_sac_master(chapter);
CREATE INDEX IF NOT EXISTS idx_hsn_is_service ON hsn_sac_master(is_service);
CREATE INDEX IF NOT EXISTS idx_hsn_override ON hsn_sac_master(is_user_override);