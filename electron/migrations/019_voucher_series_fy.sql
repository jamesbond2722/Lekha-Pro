-- Migration 019: remember which financial year a voucher series counter belongs to.
-- The engine restarts the counter when the voucher date moves into a new FY.

ALTER TABLE voucher_series ADD COLUMN last_fy_code TEXT;
