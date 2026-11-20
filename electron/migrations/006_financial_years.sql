-- Migration 006: Financial Years and Year-End Openings Table
-- Implements financial year lifecycle, balance-sheet carry forward, and stock openings

CREATE TABLE IF NOT EXISTS financial_years (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL UNIQUE,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'closed')),
  closed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ledger_fy_opening (
  ledger_id TEXT NOT NULL REFERENCES ledgers(id),
  fy_id TEXT NOT NULL REFERENCES financial_years(id),
  amount_paise INTEGER NOT NULL DEFAULT 0,
  dr_cr TEXT NOT NULL CHECK(dr_cr IN ('Dr', 'Cr')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (ledger_id, fy_id)
);

CREATE TABLE IF NOT EXISTS stock_fy_opening (
  item_id TEXT NOT NULL REFERENCES stock_items(id),
  godown_id TEXT NOT NULL REFERENCES godowns(id),
  fy_id TEXT NOT NULL REFERENCES financial_years(id),
  qty_milli INTEGER NOT NULL DEFAULT 0,
  value_paise INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (item_id, godown_id, fy_id)
);

CREATE INDEX IF NOT EXISTS idx_ledger_fy_opening_fy ON ledger_fy_opening(fy_id);
CREATE INDEX IF NOT EXISTS idx_stock_fy_opening_fy ON stock_fy_opening(fy_id);

-- Seed initial FY 2024-25 if no financial year exists
INSERT OR IGNORE INTO financial_years (id, label, start_date, end_date, status, created_at, updated_at)
VALUES ('fy_2024_25', 'FY 2024-25', '2024-04-01', '2025-03-31', 'open', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
