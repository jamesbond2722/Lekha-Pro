-- Migration 058: Phase 11 — Separate Order/Pre-Sales Lines & Orders/Challans Feature Gate
-- Keeps Sales Order, Purchase Order, Quotation, and Proforma Invoice lines out of
-- stock_movements without losing existing order items on upgrade.

CREATE TABLE IF NOT EXISTS voucher_order_lines (
  id TEXT PRIMARY KEY,
  voucher_id TEXT NOT NULL,
  line_no INTEGER NOT NULL,
  item_id TEXT NOT NULL,
  godown_id TEXT,
  qty_milli INTEGER NOT NULL CHECK(qty_milli >= 0),
  free_qty_milli INTEGER NOT NULL DEFAULT 0,
  rate_paise INTEGER NOT NULL DEFAULT 0,
  amount_paise INTEGER NOT NULL DEFAULT 0,
  discount_percent REAL NOT NULL DEFAULT 0,
  gst_rate_percent REAL NOT NULL DEFAULT 0,
  cgst_paise INTEGER NOT NULL DEFAULT 0,
  sgst_paise INTEGER NOT NULL DEFAULT 0,
  igst_paise INTEGER NOT NULL DEFAULT 0,
  total_paise INTEGER NOT NULL DEFAULT 0,
  is_tax_inclusive INTEGER NOT NULL DEFAULT 0,
  inclusive_rate_paise INTEGER NOT NULL DEFAULT 0,
  voucher_date TEXT
);

CREATE INDEX IF NOT EXISTS idx_voucher_order_lines_voucher ON voucher_order_lines(voucher_id);
CREATE INDEX IF NOT EXISTS idx_voucher_order_lines_item ON voucher_order_lines(item_id);

-- Migrate any legacy order rows out of stock_movements into voucher_order_lines
INSERT OR IGNORE INTO voucher_order_lines (
  id, voucher_id, line_no, item_id, godown_id, qty_milli, free_qty_milli,
  rate_paise, amount_paise, discount_percent, gst_rate_percent,
  cgst_paise, sgst_paise, igst_paise, total_paise, is_tax_inclusive, inclusive_rate_paise, voucher_date
)
SELECT
  sm.id, sm.voucher_id, sm.voucher_entry_index + 1, sm.item_id, sm.godown_id, sm.qty_milli,
  COALESCE(sm.free_qty_milli, 0), sm.rate_paise, sm.amount_paise, COALESCE(sm.discount_percent, 0),
  COALESCE(sm.gst_rate_percent, 0), COALESCE(sm.cgst_paise, 0), COALESCE(sm.sgst_paise, 0),
  COALESCE(sm.igst_paise, 0), COALESCE(sm.total_paise, sm.amount_paise),
  COALESCE(sm.is_tax_inclusive, 0), COALESCE(sm.inclusive_rate_paise, 0), COALESCE(sm.voucher_date, v.date)
FROM stock_movements sm
JOIN vouchers v ON v.id = sm.voucher_id
WHERE v.voucher_type IN ('Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice');

DELETE FROM stock_movements
WHERE voucher_id IN (
  SELECT id FROM vouchers WHERE voucher_type IN ('Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice')
);

-- Preserve enabled state for existing companies that already turned on sales_orders or purchase_orders
INSERT OR IGNORE INTO feature_flags (key, enabled, source, updated_at)
SELECT 'orders_and_challans', 1, 'user', CURRENT_TIMESTAMP
FROM feature_flags
WHERE key IN ('sales_orders', 'purchase_orders') AND enabled = 1
LIMIT 1;

PRAGMA user_version = 58;
