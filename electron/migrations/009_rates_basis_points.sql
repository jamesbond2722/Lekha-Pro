-- Migration 009: Rates as Basis Points (1 bp = 0.01%)
-- Implements rate_bp for ledgers and gst_rate_bp for stock items to support 2.5%, 0.25%, 1.5% GST

ALTER TABLE ledgers ADD COLUMN rate_bp INTEGER;
UPDATE ledgers SET rate_bp = COALESCE(tax_rate_percent * 100, 0);

ALTER TABLE stock_items ADD COLUMN gst_rate_bp INTEGER;
UPDATE stock_items SET gst_rate_bp = COALESCE(gst_rate_percent * 100, 1800);
