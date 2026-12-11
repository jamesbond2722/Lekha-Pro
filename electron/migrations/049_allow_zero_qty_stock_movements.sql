-- Allow value-only stock lines (e.g. "Accessories" with qty_milli = 0 and amount_paise > 0) from Tally & manual entry
PRAGMA foreign_keys = OFF;

CREATE TABLE IF NOT EXISTS stock_movements_new (
  id TEXT PRIMARY KEY,
  voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
  voucher_entry_index INTEGER NOT NULL DEFAULT 0,
  item_id TEXT NOT NULL REFERENCES stock_items(id),
  godown_id TEXT REFERENCES godowns(id),
  movement_type TEXT NOT NULL CHECK(movement_type IN ('IN', 'OUT')),
  qty_milli INTEGER NOT NULL CHECK(qty_milli >= 0),
  rate_paise INTEGER NOT NULL CHECK(rate_paise >= 0),
  amount_paise INTEGER NOT NULL CHECK(amount_paise >= 0),
  discount_percent INTEGER DEFAULT 0,
  gst_rate_percent INTEGER NOT NULL DEFAULT 0,
  cgst_paise INTEGER NOT NULL DEFAULT 0,
  sgst_paise INTEGER NOT NULL DEFAULT 0,
  igst_paise INTEGER NOT NULL DEFAULT 0,
  total_paise INTEGER NOT NULL DEFAULT 0,
  voucher_date TEXT,
  free_qty_milli INTEGER NOT NULL DEFAULT 0,
  is_tax_inclusive INTEGER NOT NULL DEFAULT 0,
  inclusive_rate_paise INTEGER NOT NULL DEFAULT 0,
  cost_rate_paise INTEGER NOT NULL DEFAULT 0,
  cogs_paise INTEGER NOT NULL DEFAULT 0
);

INSERT INTO stock_movements_new (
  id, voucher_id, voucher_entry_index, item_id, godown_id, movement_type,
  qty_milli, rate_paise, amount_paise, discount_percent, gst_rate_percent,
  cgst_paise, sgst_paise, igst_paise, total_paise, voucher_date,
  free_qty_milli, is_tax_inclusive, inclusive_rate_paise, cost_rate_paise, cogs_paise
)
SELECT
  id, voucher_id, voucher_entry_index, item_id, godown_id, movement_type,
  qty_milli, rate_paise, amount_paise, discount_percent, gst_rate_percent,
  cgst_paise, sgst_paise, igst_paise, total_paise, voucher_date,
  free_qty_milli, is_tax_inclusive, inclusive_rate_paise, cost_rate_paise, cogs_paise
FROM stock_movements;

DROP TABLE stock_movements;
ALTER TABLE stock_movements_new RENAME TO stock_movements;

CREATE INDEX IF NOT EXISTS idx_stock_movements_voucher_id ON stock_movements(voucher_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_item_id ON stock_movements(item_id);
CREATE INDEX IF NOT EXISTS idx_sm_item_vdate ON stock_movements(item_id, voucher_date);

PRAGMA foreign_keys = ON;
PRAGMA user_version = 49;
