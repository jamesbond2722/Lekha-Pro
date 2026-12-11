-- Migration 046: Separate Read-Only Fixed Assets Schedule & Year-End Suggested Entries
-- Rule: Strictly integer paise & integer basis points. Zero REAL/FLOAT/DOUBLE columns.
-- Rule: Module owns its own working tables and never alters core book tables.

-- 1. Ledger-to-IT-Block & Books-Depreciation Mapping (one row per fixed-asset ledger)
CREATE TABLE IF NOT EXISTS fixed_asset_ledger_map (
  ledger_id TEXT PRIMARY KEY REFERENCES ledgers(id) ON DELETE CASCADE,
  it_block_code TEXT NOT NULL,
  it_block_name TEXT NOT NULL,
  it_rate_bp INTEGER NOT NULL DEFAULT 1500,
  is_depreciable INTEGER NOT NULL DEFAULT 1,
  books_method TEXT NOT NULL DEFAULT 'WDV' CHECK(books_method IN ('SLM', 'WDV', 'NONE')),
  books_rate_bp INTEGER NOT NULL DEFAULT 1500,
  books_useful_life_years INTEGER NOT NULL DEFAULT 0,
  books_residual_bp INTEGER NOT NULL DEFAULT 500,
  schedule2_class TEXT,
  effective_from_fy TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Optional Asset-Level Detail & Put-To-Use Date Overrides (per purchase/opening line or split asset)
CREATE TABLE IF NOT EXISTS fixed_asset_items (
  id TEXT PRIMARY KEY,
  ledger_id TEXT NOT NULL REFERENCES ledgers(id) ON DELETE CASCADE,
  source_voucher_id TEXT REFERENCES vouchers(id) ON DELETE SET NULL,
  source_entry_id TEXT,
  asset_code TEXT,
  asset_name TEXT NOT NULL,
  location TEXT,
  custodian TEXT,
  acquisition_date TEXT NOT NULL,
  put_to_use_date TEXT NOT NULL,
  cost_paise INTEGER NOT NULL DEFAULT 0,
  residual_value_paise INTEGER NOT NULL DEFAULT 0,
  itc_claimed_paise INTEGER NOT NULL DEFAULT 0,
  itc_option TEXT NOT NULL DEFAULT 'ITC_CLAIMED' CHECK(itc_option IN ('ITC_CLAIMED', 'CAPITALISED', 'BLOCKED_EXPENSED')),
  books_method TEXT CHECK(books_method IN ('SLM', 'WDV', 'NONE')),
  books_rate_bp INTEGER,
  books_useful_life_years INTEGER,
  status TEXT NOT NULL DEFAULT 'IN_USE' CHECK(status IN ('IN_USE', 'CWIP', 'SOLD', 'SCRAPPED', 'TRANSFERRED')),
  disposal_date TEXT,
  disposal_proceeds_paise INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_fa_items_ledger ON fixed_asset_items(ledger_id);
CREATE INDEX IF NOT EXISTS idx_fa_items_voucher ON fixed_asset_items(source_voucher_id);

-- 3. Year-End / Interim Depreciation Run Log (prevents duplicate posting for same FY & basis)
CREATE TABLE IF NOT EXISTS fixed_asset_depreciation_runs (
  id TEXT PRIMARY KEY,
  fy_id TEXT NOT NULL,
  basis TEXT NOT NULL CHECK(basis IN ('books', 'income_tax')),
  run_kind TEXT NOT NULL DEFAULT 'FULL_YEAR' CHECK(run_kind IN ('FULL_YEAR', 'TOP_UP', 'REVERSAL')),
  expected_paise INTEGER NOT NULL,
  posted_paise INTEGER NOT NULL,
  voucher_id TEXT REFERENCES vouchers(id),
  voucher_number TEXT,
  credit_mode TEXT NOT NULL DEFAULT 'ACCUMULATED_DEP' CHECK(credit_mode IN ('ACCUMULATED_DEP', 'DIRECT_ASSET')),
  is_reversed INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_fa_dep_runs_fy ON fixed_asset_depreciation_runs(fy_id, basis, is_reversed);

-- 4. Dated Read-Only Schedule Snapshots (e.g. "As filed with ITR")
CREATE TABLE IF NOT EXISTS fixed_asset_snapshots (
  id TEXT PRIMARY KEY,
  fy_id TEXT NOT NULL,
  label TEXT NOT NULL,
  basis TEXT NOT NULL CHECK(basis IN ('books', 'income_tax', 'both')),
  snapshot_json TEXT NOT NULL,
  created_by TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_fa_snapshots_fy ON fixed_asset_snapshots(fy_id);

-- 5. General Year-End Suggested Entries Audit & Status Tracker (G9)
CREATE TABLE IF NOT EXISTS yearend_suggestion_runs (
  id TEXT PRIMARY KEY,
  fy_id TEXT NOT NULL,
  suggestion_id TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('POSTED', 'DISMISSED', 'REVERSED')),
  amount_paise INTEGER NOT NULL DEFAULT 0,
  voucher_id TEXT REFERENCES vouchers(id),
  dismiss_reason TEXT,
  acted_by TEXT NOT NULL DEFAULT 'admin',
  acted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_ye_sug_fy ON yearend_suggestion_runs(fy_id, suggestion_id);
