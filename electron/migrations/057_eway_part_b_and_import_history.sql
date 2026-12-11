-- Migration 057: Phase 7B-1 — E-Way Bill Part-B Vehicle Update History
-- Records every Part-B vehicle update JSON generated for an active E-Way Bill.

CREATE TABLE IF NOT EXISTS eway_part_b_updates (
  id TEXT PRIMARY KEY,
  voucher_id TEXT NOT NULL,
  eway_bill_no TEXT NOT NULL,
  old_vehicle_no TEXT,
  new_vehicle_no TEXT NOT NULL,
  vehicle_type TEXT NOT NULL DEFAULT 'R',
  from_place TEXT NOT NULL,
  from_state INTEGER NOT NULL,
  reason_code TEXT NOT NULL,
  reason_rem TEXT,
  trans_mode TEXT NOT NULL DEFAULT '1',
  trans_doc_no TEXT,
  trans_doc_date TEXT,
  file_name TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  created_by TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_eway_part_b_voucher ON eway_part_b_updates(voucher_id, created_at DESC);

PRAGMA user_version = 57;
