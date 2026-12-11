-- 037_gst_export_and_itc.sql
-- Batch 2: export turnover columns + GSTR-2B/ITC placeholder columns used by
-- Batch 3's gstr3bItcBridge. Additive only; no CHECK constraint modifications.
-- PRAGMA user_version set by migrationRunner (37).

-- Export turnover (Sales vouchers, party state 96/97 auto-expands the UI).
ALTER TABLE vouchers ADD COLUMN export_type TEXT DEFAULT NULL;
ALTER TABLE vouchers ADD COLUMN shipping_bill_no TEXT DEFAULT NULL;
ALTER TABLE vouchers ADD COLUMN shipping_bill_date TEXT DEFAULT NULL;
ALTER TABLE vouchers ADD COLUMN port_code TEXT DEFAULT NULL;
ALTER TABLE vouchers ADD COLUMN lut_ref TEXT DEFAULT NULL;

-- ITC tracking (columns reserved for Batch 3's bridge; populated lazily).
CREATE TABLE IF NOT EXISTS voucher_itc_tracking (
  voucher_id TEXT PRIMARY KEY REFERENCES vouchers(id) ON DELETE CASCADE,
  gstr2b_status TEXT DEFAULT 'not_fetched',
  gstr2b_claimed_period TEXT,
  is_urp_rcm INTEGER NOT NULL DEFAULT 0,
  self_invoice_no TEXT,
  self_invoice_date TEXT,
  updated_at TEXT
);

-- Reserved for Batch 3's ITC reversal engine (schema created here so
-- migration 038 can be additive).
CREATE TABLE IF NOT EXISTS gst_itc_reversal_runs (
  id TEXT PRIMARY KEY,
  period TEXT NOT NULL,
  rule_code TEXT NOT NULL,
  total_reversed_paise INTEGER NOT NULL DEFAULT 0,
  journal_voucher_id TEXT REFERENCES vouchers(id),
  created_at TEXT NOT NULL,
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_voucher_itc_tracking_status
  ON voucher_itc_tracking(gstr2b_status);
CREATE INDEX IF NOT EXISTS idx_gst_itc_reversal_runs_period
  ON gst_itc_reversal_runs(period);
