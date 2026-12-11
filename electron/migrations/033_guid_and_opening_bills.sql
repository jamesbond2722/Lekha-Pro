-- Migration 033: Tally external GUID tracking & ledger opening bill breakups
ALTER TABLE vouchers ADD COLUMN external_guid TEXT;
CREATE INDEX IF NOT EXISTS idx_vouchers_external_guid ON vouchers(external_guid);

CREATE TABLE IF NOT EXISTS ledger_opening_bills (
  id TEXT PRIMARY KEY,
  ledger_id TEXT NOT NULL REFERENCES ledgers(id) ON DELETE CASCADE,
  ref_name TEXT NOT NULL,
  bill_date TEXT NOT NULL,
  due_date TEXT,
  amount_paise INTEGER NOT NULL CHECK(amount_paise > 0),
  type TEXT NOT NULL CHECK(type IN ('Dr', 'Cr'))
);
CREATE INDEX IF NOT EXISTS idx_ledger_opening_bills_ledger_id ON ledger_opening_bills(ledger_id);
