-- Migration 014: Complete Voucher Engine, Behaviour Matrix, Document Flow & Dimensions
-- Phase 9

-- 1. Extend voucher_types
ALTER TABLE voucher_types ADD COLUMN affects_stock INTEGER NOT NULL DEFAULT 0;
ALTER TABLE voucher_types ADD COLUMN affects_accounts INTEGER NOT NULL DEFAULT 1;
ALTER TABLE voucher_types ADD COLUMN is_order INTEGER NOT NULL DEFAULT 0;
ALTER TABLE voucher_types ADD COLUMN needs_party INTEGER NOT NULL DEFAULT 0;
ALTER TABLE voucher_types ADD COLUMN is_optional INTEGER NOT NULL DEFAULT 0;
ALTER TABLE voucher_types ADD COLUMN print_template TEXT;
ALTER TABLE voucher_types ADD COLUMN feature_key TEXT;

-- 2. Extend vouchers
ALTER TABLE vouchers ADD COLUMN is_optional INTEGER NOT NULL DEFAULT 0;
ALTER TABLE vouchers ADD COLUMN is_post_dated INTEGER NOT NULL DEFAULT 0;
ALTER TABLE vouchers ADD COLUMN advance_flag INTEGER NOT NULL DEFAULT 0;
ALTER TABLE vouchers ADD COLUMN source_voucher_id TEXT;
ALTER TABLE vouchers ADD COLUMN currency_code TEXT NOT NULL DEFAULT 'INR';
ALTER TABLE vouchers ADD COLUMN exchange_rate_paise INTEGER NOT NULL DEFAULT 100;

-- 3. Extend stock_movements for free qty
ALTER TABLE stock_movements ADD COLUMN free_qty_milli INTEGER NOT NULL DEFAULT 0;

-- 4. Document Flow (Voucher Links)
CREATE TABLE IF NOT EXISTS voucher_links (
  id TEXT PRIMARY KEY,
  from_voucher_id TEXT NOT NULL REFERENCES vouchers(id),
  to_voucher_id TEXT NOT NULL REFERENCES vouchers(id),
  qty_milli_map_json TEXT,
  status TEXT NOT NULL DEFAULT 'linked' CHECK(status IN ('linked','partial','completed','closed_short')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_vch_links_from ON voucher_links(from_voucher_id);
CREATE INDEX IF NOT EXISTS idx_vch_links_to ON voucher_links(to_voucher_id);
CREATE INDEX IF NOT EXISTS idx_vch_links_status ON voucher_links(status);

-- 5. Invoice Additional Charges & Discounts
CREATE TABLE IF NOT EXISTS voucher_charges (
  id TEXT PRIMARY KEY,
  voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
  ledger_id TEXT NOT NULL REFERENCES ledgers(id),
  amount_paise INTEGER NOT NULL,
  gst_rate_bp INTEGER NOT NULL DEFAULT 0,
  taxable_flag INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_vch_charges_voucher ON voucher_charges(voucher_id);
CREATE INDEX IF NOT EXISTS idx_vch_charges_ledger ON voucher_charges(ledger_id);

-- 6. Price Levels & Price Lists
CREATE TABLE IF NOT EXISTS price_levels (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS price_list_items (
  id TEXT PRIMARY KEY,
  level_id TEXT NOT NULL REFERENCES price_levels(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES stock_items(id) ON DELETE CASCADE,
  from_qty_milli INTEGER NOT NULL DEFAULT 0,
  rate_paise INTEGER NOT NULL,
  effective_from TEXT NOT NULL,
  discount_bp INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_price_list_items_lookup ON price_list_items(level_id, item_id, effective_from);

-- 7. Cost Centres & Dimensions
CREATE TABLE IF NOT EXISTS cost_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  allocate_revenue INTEGER NOT NULL DEFAULT 1,
  allocate_non_revenue INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cost_centres (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES cost_categories(id),
  parent_id TEXT REFERENCES cost_centres(id),
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'cost' CHECK(kind IN ('cost','project','branch','fund','class','department','vehicle')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cost_centres_category ON cost_centres(category_id);
CREATE INDEX IF NOT EXISTS idx_cost_centres_parent ON cost_centres(parent_id);

CREATE TABLE IF NOT EXISTS voucher_entry_costcentres (
  id TEXT PRIMARY KEY,
  entry_id TEXT NOT NULL REFERENCES voucher_entries(id) ON DELETE CASCADE,
  cost_centre_id TEXT NOT NULL REFERENCES cost_centres(id),
  amount_paise INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_entry_costcentres_entry ON voucher_entry_costcentres(entry_id);
CREATE INDEX IF NOT EXISTS idx_entry_costcentres_cc ON voucher_entry_costcentres(cost_centre_id);

CREATE TABLE IF NOT EXISTS budgets (
  id TEXT PRIMARY KEY,
  scope TEXT NOT NULL CHECK(scope IN ('group','ledger','cost_centre')),
  ref_id TEXT NOT NULL,
  fy_id TEXT NOT NULL REFERENCES financial_years(id),
  period TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_budgets_lookup ON budgets(scope, ref_id, fy_id);

-- 8. Recurring Vouchers & Attachments
CREATE TABLE IF NOT EXISTS recurring_vouchers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  template_json TEXT NOT NULL,
  frequency TEXT NOT NULL CHECK(frequency IN ('daily','weekly','monthly','quarterly','yearly')),
  next_date TEXT NOT NULL,
  auto_post INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_recurring_vouchers_due ON recurring_vouchers(is_active, next_date);

CREATE TABLE IF NOT EXISTS voucher_attachments (
  id TEXT PRIMARY KEY,
  voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  stored_path TEXT NOT NULL,
  sha256 TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_vch_attachments_vch ON voucher_attachments(voucher_id);

-- 9. Multi-Currency
CREATE TABLE IF NOT EXISTS currencies (
  id TEXT PRIMARY KEY,
  symbol TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  formal_name TEXT NOT NULL,
  decimal_places INTEGER NOT NULL DEFAULT 2,
  is_base INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exchange_rates (
  id TEXT PRIMARY KEY,
  currency_id TEXT NOT NULL REFERENCES currencies(id),
  date TEXT NOT NULL,
  rate_paise INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_exchange_rates_lookup ON exchange_rates(currency_id, date);

-- 10. Default Base Currency (INR)
INSERT OR IGNORE INTO currencies (id, symbol, code, formal_name, decimal_places, is_base, created_at, updated_at)
VALUES ('curr_inr', '₹', 'INR', 'Indian Rupee', 2, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
