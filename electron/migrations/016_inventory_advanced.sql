-- Migration 016: Inventory Advanced
-- Phase 11: Stock items completion, Batches, Serials, BOM, Landed Cost, Physical Stock, Godown Transfers

-- 1. Extend stock_items with advanced master columns
ALTER TABLE stock_items ADD COLUMN mrp_paise INTEGER DEFAULT 0;
ALTER TABLE stock_items ADD COLUMN reorder_level_milli INTEGER DEFAULT 0;
ALTER TABLE stock_items ADD COLUMN reorder_qty_milli INTEGER DEFAULT 0;
ALTER TABLE stock_items ADD COLUMN min_order_qty_milli INTEGER DEFAULT 0;
ALTER TABLE stock_items ADD COLUMN valuation_method TEXT NOT NULL DEFAULT 'FIFO' CHECK(valuation_method IN ('FIFO', 'WEIGHTED_AVG', 'LAST_PURCHASE', 'STANDARD'));
ALTER TABLE stock_items ADD COLUMN alternate_unit_id TEXT REFERENCES units(id);
ALTER TABLE stock_items ADD COLUMN alternate_unit_conversion_factor INTEGER;
ALTER TABLE stock_items ADD COLUMN item_image_path TEXT;

-- 2. Item Barcodes
CREATE TABLE IF NOT EXISTS item_barcodes (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES stock_items(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_barcodes_item ON item_barcodes(item_id);
CREATE INDEX IF NOT EXISTS idx_barcodes_code ON item_barcodes(code);

-- 3. Batches & Batch Movements (11.2)
CREATE TABLE IF NOT EXISTS batches (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES stock_items(id),
  batch_no TEXT NOT NULL,
  mfg_date TEXT,
  expiry_date TEXT NOT NULL,
  mrp_paise INTEGER DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(item_id, batch_no)
);
CREATE INDEX IF NOT EXISTS idx_batches_item ON batches(item_id);
CREATE INDEX IF NOT EXISTS idx_batches_expiry ON batches(expiry_date);

CREATE TABLE IF NOT EXISTS batch_movements (
  id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL REFERENCES batches(id),
  godown_id TEXT NOT NULL REFERENCES godowns(id),
  voucher_id TEXT NOT NULL REFERENCES vouchers(id),
  movement_type TEXT NOT NULL CHECK(movement_type IN ('IN','OUT')),
  qty_milli INTEGER NOT NULL CHECK(qty_milli > 0),
  date TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_batch_mov_batch ON batch_movements(batch_id);
CREATE INDEX IF NOT EXISTS idx_batch_mov_godown ON batch_movements(godown_id);
CREATE INDEX IF NOT EXISTS idx_batch_mov_voucher ON batch_movements(voucher_id);

-- 4. Serial Numbers (11.3)
CREATE TABLE IF NOT EXISTS serials (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES stock_items(id),
  serial_no TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'in_stock' CHECK(status IN ('in_stock', 'sold', 'returned', 'scrap')),
  purchase_voucher_id TEXT REFERENCES vouchers(id),
  sale_voucher_id TEXT REFERENCES vouchers(id),
  warranty_to TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(item_id, serial_no)
);
CREATE INDEX IF NOT EXISTS idx_serials_item ON serials(item_id);
CREATE INDEX IF NOT EXISTS idx_serials_status ON serials(status);

-- 5. Bill of Materials (BOM) & Manufacturing (11.4)
CREATE TABLE IF NOT EXISTS boms (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES stock_items(id),
  name TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  output_qty_milli INTEGER NOT NULL CHECK(output_qty_milli > 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_boms_item ON boms(item_id);

CREATE TABLE IF NOT EXISTS bom_lines (
  id TEXT PRIMARY KEY,
  bom_id TEXT NOT NULL REFERENCES boms(id) ON DELETE CASCADE,
  component_item_id TEXT NOT NULL REFERENCES stock_items(id),
  qty_milli INTEGER NOT NULL CHECK(qty_milli > 0),
  scrap_bp INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_bom_lines_bom ON bom_lines(bom_id);

CREATE TABLE IF NOT EXISTS bom_byproducts (
  id TEXT PRIMARY KEY,
  bom_id TEXT NOT NULL REFERENCES boms(id) ON DELETE CASCADE,
  byproduct_item_id TEXT NOT NULL REFERENCES stock_items(id),
  qty_milli INTEGER NOT NULL CHECK(qty_milli > 0),
  cost_allocation_bp INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_bom_byproducts_bom ON bom_byproducts(bom_id);

-- 6. Landed Cost Charges (11.5)
CREATE TABLE IF NOT EXISTS landed_cost_charges (
  id TEXT PRIMARY KEY,
  voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
  charge_name TEXT NOT NULL,
  ledger_id TEXT REFERENCES ledgers(id),
  amount_paise INTEGER NOT NULL CHECK(amount_paise > 0),
  allocation_method TEXT NOT NULL CHECK(allocation_method IN ('VALUE', 'QUANTITY', 'WEIGHT')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_landed_charges_voucher ON landed_cost_charges(voucher_id);

-- 7. Physical Stock Counts & Discrepancies (11.6)
CREATE TABLE IF NOT EXISTS physical_stock_counts (
  id TEXT PRIMARY KEY,
  godown_id TEXT NOT NULL REFERENCES godowns(id),
  item_id TEXT NOT NULL REFERENCES stock_items(id),
  count_date TEXT NOT NULL,
  system_qty_milli INTEGER NOT NULL,
  physical_qty_milli INTEGER NOT NULL,
  variance_qty_milli INTEGER NOT NULL,
  reason_code TEXT CHECK(reason_code IN ('damage', 'theft', 'expiry', 'counting_error', 'normal_loss', 'other')),
  adjustment_voucher_id TEXT REFERENCES vouchers(id),
  verified_by TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_phys_counts_item ON physical_stock_counts(item_id);
CREATE INDEX IF NOT EXISTS idx_phys_counts_godown ON physical_stock_counts(godown_id);

-- 8. Godown Transfers (11.7)
CREATE TABLE IF NOT EXISTS godown_transfers (
  id TEXT PRIMARY KEY,
  transfer_no TEXT NOT NULL UNIQUE,
  from_godown_id TEXT NOT NULL REFERENCES godowns(id),
  to_godown_id TEXT NOT NULL REFERENCES godowns(id),
  status TEXT NOT NULL DEFAULT 'in_transit' CHECK(status IN ('dispatched', 'in_transit', 'received', 'cancelled')),
  dispatch_date TEXT NOT NULL,
  receive_date TEXT,
  dispatch_voucher_id TEXT REFERENCES vouchers(id),
  receipt_voucher_id TEXT REFERENCES vouchers(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_transfers_from ON godown_transfers(from_godown_id);
CREATE INDEX IF NOT EXISTS idx_transfers_to ON godown_transfers(to_godown_id);
CREATE INDEX IF NOT EXISTS idx_transfers_status ON godown_transfers(status);

CREATE TABLE IF NOT EXISTS godown_transfer_items (
  id TEXT PRIMARY KEY,
  transfer_id TEXT NOT NULL REFERENCES godown_transfers(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES stock_items(id),
  dispatched_qty_milli INTEGER NOT NULL CHECK(dispatched_qty_milli > 0),
  received_qty_milli INTEGER,
  rate_paise INTEGER NOT NULL CHECK(rate_paise >= 0)
);
CREATE INDEX IF NOT EXISTS idx_transfer_items_transfer ON godown_transfer_items(transfer_id);
