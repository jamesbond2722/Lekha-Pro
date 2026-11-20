-- Migration 003: Ledger credit period, credit limit, and banking details
-- Extends ledgers table with credit terms and banking coordinates

ALTER TABLE ledgers ADD COLUMN credit_period_days INTEGER DEFAULT 0;
ALTER TABLE ledgers ADD COLUMN credit_limit_paise INTEGER DEFAULT 0;
ALTER TABLE ledgers ADD COLUMN bank_account_no TEXT;
ALTER TABLE ledgers ADD COLUMN bank_ifsc TEXT;
ALTER TABLE ledgers ADD COLUMN bank_name TEXT;
ALTER TABLE ledgers ADD COLUMN bank_branch TEXT;
