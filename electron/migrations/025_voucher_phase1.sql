-- Migration 025: Phase 1 Everyday Voucher Entry & Billing Speed
-- Adds Tax-Inclusive pricing, Cheque/Instrument detail persistence on vouchers & stock movements

ALTER TABLE vouchers ADD COLUMN is_tax_inclusive INTEGER NOT NULL DEFAULT 0;
ALTER TABLE vouchers ADD COLUMN instrument_type TEXT;
ALTER TABLE vouchers ADD COLUMN cheque_no TEXT;
ALTER TABLE vouchers ADD COLUMN cheque_date TEXT;
ALTER TABLE vouchers ADD COLUMN bank_name TEXT;
ALTER TABLE vouchers ADD COLUMN ac_payee INTEGER NOT NULL DEFAULT 1;

ALTER TABLE stock_movements ADD COLUMN is_tax_inclusive INTEGER NOT NULL DEFAULT 0;
ALTER TABLE stock_movements ADD COLUMN inclusive_rate_paise INTEGER NOT NULL DEFAULT 0;
