-- Migration 029: Separate COGS columns so stock valuation updates never overwrite billed Sales prices.
ALTER TABLE stock_movements ADD COLUMN cost_rate_paise INTEGER NOT NULL DEFAULT 0;
ALTER TABLE stock_movements ADD COLUMN cogs_paise INTEGER NOT NULL DEFAULT 0;

PRAGMA user_version = 29;
