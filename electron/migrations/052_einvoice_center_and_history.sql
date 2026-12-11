-- Migration 052: e-Invoice Center Voucher Status & Bulk Export History
-- Phase 5A: Adds einvoice_status / problem tracking columns on vouchers,
-- creates einvoice_export_history for re-downloads, and seeds configurable
-- bulk upload limits in gst_thresholds.

ALTER TABLE vouchers ADD COLUMN einvoice_status TEXT NOT NULL DEFAULT 'PENDING';
ALTER TABLE vouchers ADD COLUMN einvoice_problem_code TEXT;
ALTER TABLE vouchers ADD COLUMN einvoice_problem_msg TEXT;
ALTER TABLE vouchers ADD COLUMN einvoice_exported_at TEXT;
ALTER TABLE vouchers ADD COLUMN einvoice_export_batch_id TEXT;

CREATE INDEX IF NOT EXISTS idx_vouchers_einvoice_status ON vouchers(einvoice_status);

CREATE TABLE IF NOT EXISTS einvoice_export_history (
  id TEXT PRIMARY KEY,
  exported_at TEXT NOT NULL,
  exported_by TEXT NOT NULL,
  file_name TEXT NOT NULL,
  part_index INTEGER NOT NULL DEFAULT 1,
  part_total INTEGER NOT NULL DEFAULT 1,
  invoice_count INTEGER NOT NULL,
  byte_size INTEGER NOT NULL,
  voucher_ids_json TEXT NOT NULL,
  payload_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_einv_export_hist_date ON einvoice_export_history(exported_at DESC);

INSERT OR IGNORE INTO gst_thresholds (key, value_paise_or_int, value_kind, effective_from, note, source_ref)
VALUES
  ('EINVOICE_BULK_MAX_BYTES', 2000000, 'int', '2020-10-01', 'Maximum JSON file size in bytes per bulk upload on NIC e-Invoice portal (~2 MB; UNVERIFIED across all IRPs - configurable)', 'NIC e-Invoice Bulk Upload Guide'),
  ('EINVOICE_BULK_MAX_INVOICES', 1000, 'int', '2020-10-01', 'Maximum invoices per bulk JSON upload file on NIC e-Invoice portal (1,000 in Offline Tool; UNVERIFIED across all IRPs - configurable)', 'NIC e-Invoice Bulk Upload Guide');

PRAGMA user_version = 52;
