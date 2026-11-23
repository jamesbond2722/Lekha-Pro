-- Migration 008: Voucher Series and Sequential Numbering
-- Implements gapless sequential numbering per series per FY

CREATE TABLE IF NOT EXISTS voucher_series (
  id TEXT PRIMARY KEY,
  voucher_type TEXT NOT NULL,
  name TEXT NOT NULL,
  prefix TEXT NOT NULL DEFAULT '',
  suffix TEXT NOT NULL DEFAULT '',
  start_no INTEGER NOT NULL DEFAULT 1,
  current_no INTEGER NOT NULL DEFAULT 0,
  width INTEGER NOT NULL DEFAULT 3,
  fy_id TEXT REFERENCES financial_years(id),
  method TEXT NOT NULL DEFAULT 'auto' CHECK(method IN ('auto', 'manual', 'none')),
  restart TEXT NOT NULL DEFAULT 'yearly' CHECK(restart IN ('yearly', 'never')),
  is_default INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Add series_id to vouchers table if not present
ALTER TABLE vouchers ADD COLUMN series_id TEXT REFERENCES voucher_series(id);

CREATE INDEX IF NOT EXISTS idx_voucher_series_type ON voucher_series(voucher_type, is_default);
CREATE INDEX IF NOT EXISTS idx_vouchers_series ON vouchers(series_id);

-- Seed default series for each standard voucher type
INSERT OR IGNORE INTO voucher_series (id, voucher_type, name, prefix, suffix, start_no, current_no, width, method, restart, is_default)
VALUES 
  ('ser_sales_default', 'Sales', 'General Sales', 'INV/', '', 1, 0, 4, 'auto', 'yearly', 1),
  ('ser_pur_default', 'Purchase', 'General Purchase', 'PUR/', '', 1, 0, 4, 'auto', 'yearly', 1),
  ('ser_pay_default', 'Payment', 'General Payment', 'PMT/', '', 1, 0, 4, 'auto', 'yearly', 1),
  ('ser_rec_default', 'Receipt', 'General Receipt', 'REC/', '', 1, 0, 4, 'auto', 'yearly', 1),
  ('ser_jou_default', 'Journal', 'General Journal', 'JRN/', '', 1, 0, 4, 'auto', 'yearly', 1),
  ('ser_con_default', 'Contra', 'General Contra', 'CNT/', '', 1, 0, 4, 'auto', 'yearly', 1);
