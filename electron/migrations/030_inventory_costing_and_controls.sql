-- Migration 030: Full Inventory Costing Methods (FIFO, LIFO, Weighted Avg, Last Purchase, Standard, At Zero Cost)
-- & Inventory Operational Controls (Batch/Serial/Expiry flags, Negative Stock Policy)
-- REQUIRE_FK_OFF

CREATE TABLE stock_items_v30 (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  local_name TEXT,
  alias TEXT,
  stock_group_id TEXT REFERENCES stock_groups(id),
  stock_category_id TEXT REFERENCES stock_categories(id),
  unit_id TEXT NOT NULL REFERENCES units(id),
  hsn_code TEXT NOT NULL,
  gst_rate_percent INTEGER NOT NULL DEFAULT 18,
  gst_rate_bp INTEGER,
  opening_qty_milli INTEGER NOT NULL DEFAULT 0,
  opening_rate_paise INTEGER NOT NULL DEFAULT 0,
  opening_value_paise INTEGER NOT NULL DEFAULT 0,
  min_stock_level_milli INTEGER NOT NULL DEFAULT 0,
  standard_selling_rate_paise INTEGER NOT NULL DEFAULT 0,
  standard_purchase_rate_paise INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  mrp_paise INTEGER DEFAULT 0,
  reorder_level_milli INTEGER DEFAULT 0,
  reorder_qty_milli INTEGER DEFAULT 0,
  min_order_qty_milli INTEGER DEFAULT 0,
  valuation_method TEXT NOT NULL DEFAULT 'DEFAULT' CHECK(
    valuation_method IN ('DEFAULT', 'FIFO', 'LIFO', 'WEIGHTED_AVG', 'LAST_PURCHASE', 'STANDARD', 'AT_ZERO_COST')
  ),
  alternate_unit_id TEXT REFERENCES units(id),
  alternate_unit_conversion_factor INTEGER,
  item_image_path TEXT,
  track_batches INTEGER NOT NULL DEFAULT 0,
  track_serials INTEGER NOT NULL DEFAULT 0,
  track_expiry INTEGER NOT NULL DEFAULT 0,
  default_godown_id TEXT REFERENCES godowns(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO stock_items_v30 (
  id, name, local_name, alias, stock_group_id, stock_category_id, unit_id,
  hsn_code, gst_rate_percent, gst_rate_bp, opening_qty_milli, opening_rate_paise,
  opening_value_paise, min_stock_level_milli, standard_selling_rate_paise,
  standard_purchase_rate_paise, is_active, mrp_paise, reorder_level_milli,
  reorder_qty_milli, min_order_qty_milli, valuation_method, alternate_unit_id,
  alternate_unit_conversion_factor, item_image_path, created_at, updated_at
)
SELECT
  id, name, local_name, alias, stock_group_id, stock_category_id, unit_id,
  hsn_code, gst_rate_percent, gst_rate_bp, opening_qty_milli, opening_rate_paise,
  opening_value_paise, min_stock_level_milli, standard_selling_rate_paise,
  standard_purchase_rate_paise, is_active, mrp_paise, reorder_level_milli,
  reorder_qty_milli, min_order_qty_milli, COALESCE(valuation_method, 'DEFAULT'),
  alternate_unit_id, alternate_unit_conversion_factor, item_image_path, created_at, updated_at
FROM stock_items;

DROP TABLE stock_items;
ALTER TABLE stock_items_v30 RENAME TO stock_items;

CREATE INDEX IF NOT EXISTS idx_stock_items_group ON stock_items(stock_group_id);
CREATE INDEX IF NOT EXISTS idx_stock_items_hsn ON stock_items(hsn_code);

ALTER TABLE settings ADD COLUMN default_valuation_method TEXT NOT NULL DEFAULT 'FIFO'
  CHECK(default_valuation_method IN ('FIFO', 'LIFO', 'WEIGHTED_AVG', 'LAST_PURCHASE', 'STANDARD', 'AT_ZERO_COST'));
ALTER TABLE settings ADD COLUMN negative_stock_mode TEXT NOT NULL DEFAULT 'WARN'
  CHECK(negative_stock_mode IN ('ALLOW', 'WARN', 'BLOCK'));
