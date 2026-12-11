-- 045_ledger_itc_and_fixed_assets.sql
-- Phase 6A: Ledger ITC Nature Attribute, Voucher Line ITC Decisions,
-- Pending CA Review Flags, and Capital Goods 5-Year ITC Tracker.
-- Additive only; preserves existing ledgers, vouchers, and audit hash chain.
-- PRAGMA user_version = 45

ALTER TABLE ledgers ADD COLUMN itc_nature TEXT NOT NULL DEFAULT 'eligible_inputs'
  CHECK(itc_nature IN (
    'eligible_inputs',
    'eligible_services',
    'eligible_capital_goods',
    'ineligible_17_5_food_beverage',
    'ineligible_17_5_motor_vehicle',
    'ineligible_17_5_club_membership',
    'ineligible_17_5_construction',
    'ineligible_17_5_csr',
    'ineligible_17_5_free_samples',
    'non_business_17_1',
    'exempt_supply_only',
    'common_credit',
    'ask_every_time'
  ));

ALTER TABLE ledgers ADD COLUMN itc_exception_default TEXT DEFAULT NULL;

CREATE TABLE IF NOT EXISTS voucher_itc_decisions (
  id TEXT PRIMARY KEY,
  voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
  line_no INTEGER NOT NULL DEFAULT 1,
  ledger_id TEXT NOT NULL,
  itc_class TEXT NOT NULL,
  decision TEXT NOT NULL CHECK(decision IN (
    'claim_itc',
    'expense_gst',
    'capitalise_gst',
    'claim_exception',
    'pending_ca_review'
  )),
  reason_code TEXT,
  exception_code TEXT,
  exception_note TEXT,
  taxable_paise INTEGER NOT NULL DEFAULT 0,
  gst_paise INTEGER NOT NULL DEFAULT 0,
  decided_by TEXT NOT NULL,
  decided_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(voucher_id, line_no)
);

CREATE INDEX IF NOT EXISTS idx_voucher_itc_decisions_status
  ON voucher_itc_decisions(decision, decided_at DESC);

CREATE TABLE IF NOT EXISTS fixed_asset_itc_tracker (
  id TEXT PRIMARY KEY,
  asset_ledger_id TEXT NOT NULL,
  purchase_voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
  invoice_date TEXT NOT NULL,
  capital_choice TEXT NOT NULL CHECK(capital_choice IN ('take_itc', 'capitalise_gst')),
  taxable_cost_paise INTEGER NOT NULL DEFAULT 0,
  total_gst_paise INTEGER NOT NULL DEFAULT 0,
  itc_claimed_paise INTEGER NOT NULL DEFAULT 0,
  igst_itc_paise INTEGER NOT NULL DEFAULT 0,
  cgst_itc_paise INTEGER NOT NULL DEFAULT 0,
  sgst_itc_paise INTEGER NOT NULL DEFAULT 0,
  usage_mode TEXT NOT NULL DEFAULT 'exclusive_taxable'
    CHECK(usage_mode IN ('exclusive_taxable', 'exclusive_exempt', 'common')),
  months_elapsed INTEGER NOT NULL DEFAULT 0,
  reversed_to_date_paise INTEGER NOT NULL DEFAULT 0,
  disposed_on TEXT,
  sec18_6_reversal_paise INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_fa_itc_tracker_ledger
  ON fixed_asset_itc_tracker(asset_ledger_id);
