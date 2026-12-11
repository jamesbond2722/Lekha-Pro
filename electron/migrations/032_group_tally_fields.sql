-- Migration 032: Tally-style Group Creation metadata fields (alias, sub-ledger behaviour, nett debit/credit reporting).

ALTER TABLE account_groups ADD COLUMN alias TEXT;
ALTER TABLE account_groups ADD COLUMN behaves_like_subledger INTEGER NOT NULL DEFAULT 0;
ALTER TABLE account_groups ADD COLUMN nett_debit_credit INTEGER NOT NULL DEFAULT 0;

PRAGMA user_version = 32;
