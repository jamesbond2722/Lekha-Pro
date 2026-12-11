-- 038_gst_itc_reversals.sql
-- Batch 3: ITC reversal tables + GSTR-2B/IMS columns. Additive only.
-- PRAGMA user_version set by migrationRunner (38).
--
-- NOTE: The legacy gstr2b_reconciliations.status CHECK is NOT modified.
-- All new columns carry their own CHECK constraints or DEFAULTs.

-- Rule 42 / 43 / 37 / 37A reversal run ledger.
CREATE TABLE IF NOT EXISTS gst_itc_reversal_runs (
  id TEXT PRIMARY KEY,
  period TEXT NOT NULL,
  rule_code TEXT NOT NULL CHECK(rule_code IN ('RULE_42','RULE_42_ANNUAL','RULE_43','RULE_37','RULE_37A')),
  total_reversed_paise INTEGER NOT NULL DEFAULT 0,
  igst_reversed_paise INTEGER NOT NULL DEFAULT 0,
  cgst_reversed_paise INTEGER NOT NULL DEFAULT 0,
  sgst_reversed_paise INTEGER NOT NULL DEFAULT 0,
  cess_reversed_paise INTEGER NOT NULL DEFAULT 0,
  journal_voucher_id TEXT REFERENCES vouchers(id),
  created_at TEXT NOT NULL,
  notes TEXT
);

-- Rule 43 60-month capital-goods ITC register.
CREATE TABLE IF NOT EXISTS gst_capital_goods_itc (
  id TEXT PRIMARY KEY,
  voucher_id TEXT NOT NULL REFERENCES vouchers(id),
  item_id TEXT REFERENCES stock_items(id),
  invoice_date TEXT NOT NULL,
  total_itc_paise INTEGER NOT NULL,
  igst_itc_paise INTEGER NOT NULL DEFAULT 0,
  cgst_itc_paise INTEGER NOT NULL DEFAULT 0,
  sgst_itc_paise INTEGER NOT NULL DEFAULT 0,
  cess_itc_paise INTEGER NOT NULL DEFAULT 0,
  usage_mode TEXT NOT NULL DEFAULT 'common'
    CHECK(usage_mode IN ('exclusive_taxable', 'exclusive_exempt', 'common')),
  month_60_remaining_paise INTEGER NOT NULL DEFAULT 0,
  month_60_completed_at TEXT,
  created_at TEXT NOT NULL
);

-- Rule 37 / 37A per-voucher ITC tracking (populated lazily by reversal engine).
-- Created in migration 037 for forward-compat; adding new columns here.
ALTER TABLE voucher_itc_tracking ADD COLUMN match_bucket TEXT DEFAULT NULL
  CHECK(match_bucket IN ('matched','mismatch','in_books_only','in_2b_only','duplicate','probable') OR match_bucket IS NULL);
ALTER TABLE voucher_itc_tracking ADD COLUMN action_taken TEXT DEFAULT NULL
  CHECK(action_taken IN ('accept','reject','hold','reverse','reclaim') OR action_taken IS NULL);
ALTER TABLE voucher_itc_tracking ADD COLUMN cn_pending_periods INTEGER NOT NULL DEFAULT 0;
ALTER TABLE voucher_itc_tracking ADD COLUMN declared_reversal_paise INTEGER NOT NULL DEFAULT 0;
ALTER TABLE voucher_itc_tracking ADD COLUMN itc_class TEXT DEFAULT NULL;

-- Extend legacy gstr2b_reconciliations with Batch 3 columns (no CHECK modifications).
ALTER TABLE gstr2b_reconciliations ADD COLUMN match_bucket TEXT DEFAULT NULL;
ALTER TABLE gstr2b_reconciliations ADD COLUMN action_taken TEXT DEFAULT NULL;
ALTER TABLE gstr2b_reconciliations ADD COLUMN cn_pending_periods INTEGER NOT NULL DEFAULT 0;
ALTER TABLE gstr2b_reconciliations ADD COLUMN declared_reversal_paise INTEGER NOT NULL DEFAULT 0;
ALTER TABLE gstr2b_reconciliations ADD COLUMN supplier_gstin TEXT DEFAULT NULL;
ALTER TABLE gstr2b_reconciliations ADD COLUMN doc_section TEXT DEFAULT NULL;

-- Indexes.
CREATE INDEX IF NOT EXISTS idx_gst_itc_reversal_runs_period_rule
  ON gst_itc_reversal_runs(period, rule_code);
CREATE INDEX IF NOT EXISTS idx_gst_capital_goods_month60
  ON gst_capital_goods_itc(month_60_completed_at);
CREATE INDEX IF NOT EXISTS idx_gstr2b_rec_status_bucket
  ON gstr2b_reconciliations(status, match_bucket);
