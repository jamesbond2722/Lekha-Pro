-- Migration 024: Multi-Currency Foreign Total Column & Default Currencies

ALTER TABLE vouchers ADD COLUMN foreign_total_cents INTEGER NOT NULL DEFAULT 0;

INSERT OR IGNORE INTO currencies (id, symbol, code, formal_name, decimal_places, is_base, created_at, updated_at) VALUES
  ('curr_usd', '$', 'USD', 'US Dollar', 2, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('curr_eur', '€', 'EUR', 'Euro', 2, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('curr_gbp', '£', 'GBP', 'British Pound', 2, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('curr_aed', 'AED', 'AED', 'UAE Dirham', 2, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
