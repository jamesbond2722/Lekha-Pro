-- LekhaPro Per-Company Database Initial Migration
-- PRAGMA user_version = 1
PRAGMA foreign_keys = ON;

-- 1. Company Settings (One row per company file)
CREATE TABLE IF NOT EXISTS settings (
  id TEXT PRIMARY KEY DEFAULT 'current',
  company_name TEXT NOT NULL,
  trade_name TEXT,
  gstin TEXT,
  state TEXT NOT NULL,
  state_code TEXT NOT NULL,
  pan_number TEXT,
  address TEXT,
  phone TEXT,
  email TEXT,
  financial_year_start TEXT NOT NULL,
  financial_year_end TEXT NOT NULL,
  books_beginning_from TEXT NOT NULL,
  base_currency_symbol TEXT NOT NULL DEFAULT '₹',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Account Groups (Chart of accounts hierarchy)
CREATE TABLE IF NOT EXISTS account_groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  parent_group_id TEXT REFERENCES account_groups(id),
  nature TEXT NOT NULL CHECK(nature IN ('Asset', 'Liability', 'Income', 'Expense')),
  affects_gross_profit INTEGER NOT NULL DEFAULT 0,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. Ledgers (Individual ledger accounts)
CREATE TABLE IF NOT EXISTS ledgers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  alias TEXT,
  group_id TEXT NOT NULL REFERENCES account_groups(id),
  opening_balance_paise INTEGER NOT NULL DEFAULT 0,
  opening_balance_type TEXT NOT NULL DEFAULT 'Dr' CHECK(opening_balance_type IN ('Dr', 'Cr')),
  is_bank_or_cash INTEGER NOT NULL DEFAULT 0,
  is_tax_ledger INTEGER NOT NULL DEFAULT 0,
  tax_rate_percent INTEGER DEFAULT 0,
  gstin TEXT,
  state TEXT,
  state_code TEXT,
  pan TEXT,
  address TEXT,
  phone TEXT,
  email TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. Units of Measurement
CREATE TABLE IF NOT EXISTS units (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  symbol TEXT NOT NULL UNIQUE,
  formal_name TEXT,
  decimal_places INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 5. Stock Groups
CREATE TABLE IF NOT EXISTS stock_groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  parent_group_id TEXT REFERENCES stock_groups(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 6. Stock Categories
CREATE TABLE IF NOT EXISTS stock_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 7. Godowns (Warehouses / storage locations)
CREATE TABLE IF NOT EXISTS godowns (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  location TEXT,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 8. Stock Items (Inventory products)
CREATE TABLE IF NOT EXISTS stock_items (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  alias TEXT,
  stock_group_id TEXT REFERENCES stock_groups(id),
  stock_category_id TEXT REFERENCES stock_categories(id),
  unit_id TEXT NOT NULL REFERENCES units(id),
  hsn_code TEXT NOT NULL,
  gst_rate_percent INTEGER NOT NULL DEFAULT 18,
  opening_qty_milli INTEGER NOT NULL DEFAULT 0,
  opening_rate_paise INTEGER NOT NULL DEFAULT 0,
  opening_value_paise INTEGER NOT NULL DEFAULT 0,
  min_stock_level_milli INTEGER NOT NULL DEFAULT 0,
  standard_selling_rate_paise INTEGER NOT NULL DEFAULT 0,
  standard_purchase_rate_paise INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 9. Voucher Types
CREATE TABLE IF NOT EXISTS voucher_types (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL CHECK(category IN ('Sales', 'Purchase', 'Payment', 'Receipt', 'Contra', 'Journal')),
  numbering_method TEXT NOT NULL DEFAULT 'Auto' CHECK(numbering_method IN ('Auto', 'Manual')),
  prefix TEXT,
  suffix TEXT,
  next_number INTEGER NOT NULL DEFAULT 1,
  is_default INTEGER NOT NULL DEFAULT 0
);

-- 10. Vouchers (Header table for double-entry transactions)
CREATE TABLE IF NOT EXISTS vouchers (
  id TEXT PRIMARY KEY,
  voucher_type_id TEXT NOT NULL REFERENCES voucher_types(id),
  voucher_type TEXT NOT NULL,
  voucher_number TEXT NOT NULL,
  date TEXT NOT NULL,
  reference_no TEXT,
  reference_date TEXT,
  party_ledger_id TEXT REFERENCES ledgers(id),
  is_interstate INTEGER NOT NULL DEFAULT 0,
  narration TEXT,
  subtotal_paise INTEGER NOT NULL DEFAULT 0,
  cgst_paise INTEGER NOT NULL DEFAULT 0,
  sgst_paise INTEGER NOT NULL DEFAULT 0,
  igst_paise INTEGER NOT NULL DEFAULT 0,
  round_off_paise INTEGER NOT NULL DEFAULT 0,
  total_paise INTEGER NOT NULL DEFAULT 0,
  is_cancelled INTEGER NOT NULL DEFAULT 0,
  cancelled_at TEXT,
  cancelled_reason TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 11. Voucher Entries (Double-entry line items: Total Dr == Total Cr)
CREATE TABLE IF NOT EXISTS voucher_entries (
  id TEXT PRIMARY KEY,
  voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
  entry_index INTEGER NOT NULL,
  ledger_id TEXT NOT NULL REFERENCES ledgers(id),
  type TEXT NOT NULL CHECK(type IN ('Dr', 'Cr')),
  amount_paise INTEGER NOT NULL CHECK(amount_paise > 0),
  narration TEXT
);

-- 12. Stock Movements (Inventory lines linked to voucher)
CREATE TABLE IF NOT EXISTS stock_movements (
  id TEXT PRIMARY KEY,
  voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
  voucher_entry_index INTEGER NOT NULL DEFAULT 0,
  item_id TEXT NOT NULL REFERENCES stock_items(id),
  godown_id TEXT REFERENCES godowns(id),
  movement_type TEXT NOT NULL CHECK(movement_type IN ('IN', 'OUT')),
  qty_milli INTEGER NOT NULL CHECK(qty_milli > 0),
  rate_paise INTEGER NOT NULL CHECK(rate_paise >= 0),
  amount_paise INTEGER NOT NULL CHECK(amount_paise >= 0),
  discount_percent INTEGER DEFAULT 0,
  gst_rate_percent INTEGER NOT NULL DEFAULT 0,
  cgst_paise INTEGER NOT NULL DEFAULT 0,
  sgst_paise INTEGER NOT NULL DEFAULT 0,
  igst_paise INTEGER NOT NULL DEFAULT 0,
  total_paise INTEGER NOT NULL DEFAULT 0
);

-- 13. Bill References (Bill-by-bill outstanding tracking)
CREATE TABLE IF NOT EXISTS bill_references (
  id TEXT PRIMARY KEY,
  voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
  entry_id TEXT NOT NULL REFERENCES voucher_entries(id) ON DELETE CASCADE,
  ledger_id TEXT NOT NULL REFERENCES ledgers(id),
  ref_type TEXT NOT NULL CHECK(ref_type IN ('NewRef', 'AgstRef', 'Advance', 'OnAccount')),
  ref_name TEXT NOT NULL,
  amount_paise INTEGER NOT NULL CHECK(amount_paise > 0),
  type TEXT NOT NULL CHECK(type IN ('Dr', 'Cr')),
  due_date TEXT
);

-- 14. Audit Log (Append-only audit trail for compliance and safety)
CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL CHECK(entity_type IN ('voucher', 'ledger', 'stock_item', 'company_settings')),
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK(action IN ('create', 'update', 'cancel', 'void')),
  details_json TEXT NOT NULL,
  performed_by TEXT NOT NULL DEFAULT 'User',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for lightning-fast queries and reports
CREATE INDEX IF NOT EXISTS idx_vouchers_date ON vouchers(date);
CREATE INDEX IF NOT EXISTS idx_vouchers_type ON vouchers(voucher_type);
CREATE INDEX IF NOT EXISTS idx_vouchers_number ON vouchers(voucher_number);
CREATE INDEX IF NOT EXISTS idx_voucher_entries_voucher_id ON voucher_entries(voucher_id);
CREATE INDEX IF NOT EXISTS idx_voucher_entries_ledger_id ON voucher_entries(ledger_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_voucher_id ON stock_movements(voucher_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_item_id ON stock_movements(item_id);
CREATE INDEX IF NOT EXISTS idx_bill_references_ledger_id ON bill_references(ledger_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_entity ON audit_log(entity_type, entity_id);

-- Set SQLite Schema Version
PRAGMA user_version = 1;
