-- Migration 056: Phase 7A-3 — E-Way Bill Center Status, Validity & Bulk Export History
-- Adds eway_status, eway_valid_upto, problem & export tracking columns on vouchers,
-- creates eway_export_history for re-downloads, and seeds configurable bulk limits.

ALTER TABLE vouchers ADD COLUMN eway_status TEXT NOT NULL DEFAULT 'PENDING';
ALTER TABLE vouchers ADD COLUMN eway_valid_upto TEXT;
ALTER TABLE vouchers ADD COLUMN eway_problem_code TEXT;
ALTER TABLE vouchers ADD COLUMN eway_problem_msg TEXT;
ALTER TABLE vouchers ADD COLUMN eway_exported_at TEXT;
ALTER TABLE vouchers ADD COLUMN eway_export_batch_id TEXT;

CREATE INDEX IF NOT EXISTS idx_vouchers_eway_status ON vouchers(eway_status);

CREATE TABLE IF NOT EXISTS eway_export_history (
  id TEXT PRIMARY KEY,
  exported_at TEXT NOT NULL,
  exported_by TEXT NOT NULL,
  file_name TEXT NOT NULL,
  part_index INTEGER NOT NULL DEFAULT 1,
  part_total INTEGER NOT NULL DEFAULT 1,
  bill_count INTEGER NOT NULL,
  byte_size INTEGER NOT NULL,
  voucher_ids_json TEXT NOT NULL,
  payload_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_eway_export_hist_date ON eway_export_history(exported_at DESC);

INSERT OR IGNORE INTO gst_thresholds (key, value_paise_or_int, value_kind, effective_from, note, source_ref)
VALUES
  ('EWAY_BULK_MAX_BYTES', 2000000, 'int', '2018-04-01', 'Maximum JSON file size in bytes per bulk upload on NIC E-Way Bill portal (~2 MB; UNVERIFIED - configurable)', 'NIC E-Way Bill Bulk Upload Guide'),
  ('EWAY_BULK_MAX_BILLS', 250, 'int', '2018-04-01', 'Maximum E-Way Bills per bulk JSON upload file (250; UNVERIFIED - configurable)', 'NIC E-Way Bill Bulk Upload Guide');

PRAGMA user_version = 56;
