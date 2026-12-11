-- Migration 034: Covering indexes for sub-100ms Trial Balance & ledger aggregation at 50k+ vouchers
CREATE INDEX IF NOT EXISTS idx_ve_tb_cover
  ON voucher_entries(ledger_id, voucher_date, type, amount_paise, voucher_id);

CREATE INDEX IF NOT EXISTS idx_ve_null_vdate
  ON voucher_entries(id)
  WHERE voucher_date IS NULL;

CREATE INDEX IF NOT EXISTS idx_vouchers_inactive_tb
  ON vouchers(id)
  WHERE is_cancelled = 1 OR COALESCE(is_optional, 0) = 1;

PRAGMA user_version = 34;
