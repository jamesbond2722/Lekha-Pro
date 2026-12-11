-- Migration 028: Optional native-script local_name columns for Ledgers, Groups, Stock Items, Stock Groups & Godowns.
-- Supports multi-purpose bilingual / regional display while preserving canonical accounting names and audit integrity.

ALTER TABLE account_groups ADD COLUMN local_name TEXT;
ALTER TABLE ledgers ADD COLUMN local_name TEXT;
ALTER TABLE stock_groups ADD COLUMN local_name TEXT;
ALTER TABLE stock_items ADD COLUMN local_name TEXT;
ALTER TABLE godowns ADD COLUMN local_name TEXT;

PRAGMA user_version = 28;
