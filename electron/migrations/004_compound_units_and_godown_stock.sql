-- Migration 004: Compound Units, Stock Categories and Godown Opening Balances

-- 1. Extend units for compound unit support (e.g. 1 Box = 12 Nos)
ALTER TABLE units ADD COLUMN is_compound INTEGER NOT NULL DEFAULT 0;
ALTER TABLE units ADD COLUMN first_unit_id TEXT REFERENCES units(id);
ALTER TABLE units ADD COLUMN conversion_factor INTEGER DEFAULT 1;
ALTER TABLE units ADD COLUMN second_unit_id TEXT REFERENCES units(id);

-- 2. Ensure default godown exists
INSERT OR IGNORE INTO godowns (id, name, location, is_default, created_at)
VALUES ('godown_main', 'Main Location', 'Primary Storage Location', 1, CURRENT_TIMESTAMP);

-- 3. Item opening stock per godown
CREATE TABLE IF NOT EXISTS item_godown_opening_balances (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES stock_items(id) ON DELETE CASCADE,
  godown_id TEXT NOT NULL REFERENCES godowns(id) ON DELETE CASCADE,
  opening_qty_milli INTEGER NOT NULL DEFAULT 0,
  opening_rate_paise INTEGER NOT NULL DEFAULT 0,
  opening_value_paise INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(item_id, godown_id)
);

CREATE INDEX IF NOT EXISTS idx_godown_opening_item ON item_godown_opening_balances(item_id);
CREATE INDEX IF NOT EXISTS idx_godown_opening_godown ON item_godown_opening_balances(godown_id);
