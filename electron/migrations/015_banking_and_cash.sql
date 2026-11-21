-- Migration 015: Banking, Cash Controls & Reconciliation
-- Phase 10: Cheque management, BRS, Statement Auto-Match, Cash Counts & Cheque Printing

-- 1. Cheque Books
CREATE TABLE IF NOT EXISTS cheque_books (
  id TEXT PRIMARY KEY,
  ledger_id TEXT NOT NULL REFERENCES ledgers(id),
  book_name TEXT,
  series_from INTEGER NOT NULL,
  series_to INTEGER NOT NULL,
  width INTEGER NOT NULL DEFAULT 6,
  next_cheque_no INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'exhausted', 'cancelled')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cheque_books_ledger ON cheque_books(ledger_id);

-- 2. Cheque Register
CREATE TABLE IF NOT EXISTS cheque_register (
  id TEXT PRIMARY KEY,
  bank_ledger_id TEXT NOT NULL REFERENCES ledgers(id),
  cheque_book_id TEXT REFERENCES cheque_books(id),
  cheque_no TEXT NOT NULL,
  voucher_id TEXT REFERENCES vouchers(id),
  voucher_entry_id TEXT REFERENCES voucher_entries(id),
  date TEXT NOT NULL,
  payee TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'issued' CHECK(status IN ('issued', 'presented', 'cleared', 'bounced', 'cancelled', 'stale')),
  clearing_date TEXT,
  bounce_reason TEXT,
  is_post_dated INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cheque_reg_bank ON cheque_register(bank_ledger_id);
CREATE INDEX IF NOT EXISTS idx_cheque_reg_no ON cheque_register(cheque_no);
CREATE INDEX IF NOT EXISTS idx_cheque_reg_status ON cheque_register(status);
CREATE INDEX IF NOT EXISTS idx_cheque_reg_voucher ON cheque_register(voucher_id);

-- 3. Bank Reconciliation (BRS)
CREATE TABLE IF NOT EXISTS bank_recon (
  id TEXT PRIMARY KEY,
  voucher_entry_id TEXT NOT NULL UNIQUE REFERENCES voucher_entries(id),
  bank_ledger_id TEXT NOT NULL REFERENCES ledgers(id),
  bank_date TEXT NOT NULL,
  statement_ref TEXT,
  reconciled_at TEXT NOT NULL,
  reconciled_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_bank_recon_entry ON bank_recon(voucher_entry_id);
CREATE INDEX IF NOT EXISTS idx_bank_recon_bank_date ON bank_recon(bank_ledger_id, bank_date);

-- 4. Bank Statement Import Profiles
CREATE TABLE IF NOT EXISTS bank_import_profiles (
  id TEXT PRIMARY KEY,
  bank_ledger_id TEXT REFERENCES ledgers(id),
  profile_name TEXT NOT NULL,
  date_col TEXT NOT NULL,
  date_format TEXT NOT NULL DEFAULT 'YYYY-MM-DD',
  narration_col TEXT NOT NULL,
  chq_ref_col TEXT,
  withdrawal_col TEXT,
  deposit_col TEXT,
  balance_col TEXT,
  header_row INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bank_import_prof_ledger ON bank_import_profiles(bank_ledger_id);

-- 5. Bank Statement Lines & Import Storage
CREATE TABLE IF NOT EXISTS bank_statement_lines (
  id TEXT PRIMARY KEY,
  bank_ledger_id TEXT NOT NULL REFERENCES ledgers(id),
  line_hash TEXT NOT NULL UNIQUE,
  txn_date TEXT NOT NULL,
  value_date TEXT,
  description TEXT NOT NULL,
  ref_no TEXT,
  withdrawal_paise INTEGER NOT NULL DEFAULT 0,
  deposit_paise INTEGER NOT NULL DEFAULT 0,
  balance_paise INTEGER,
  status TEXT NOT NULL DEFAULT 'unmatched' CHECK(status IN ('unmatched', 'matched', 'created')),
  matched_entry_id TEXT REFERENCES voucher_entries(id),
  confidence_score INTEGER,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_stmt_lines_ledger ON bank_statement_lines(bank_ledger_id);
CREATE INDEX IF NOT EXISTS idx_stmt_lines_date ON bank_statement_lines(txn_date);
CREATE INDEX IF NOT EXISTS idx_stmt_lines_status ON bank_statement_lines(status);

-- 6. Cheque Printing Layout Configurations
CREATE TABLE IF NOT EXISTS cheque_print_configs (
  id TEXT PRIMARY KEY,
  bank_ledger_id TEXT NOT NULL UNIQUE REFERENCES ledgers(id),
  bank_name TEXT NOT NULL,
  layout_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cheque_print_bank ON cheque_print_configs(bank_ledger_id);

-- 7. Cash Physical Count & Denominations
CREATE TABLE IF NOT EXISTS cash_counts (
  id TEXT PRIMARY KEY,
  cash_ledger_id TEXT NOT NULL REFERENCES ledgers(id),
  date TEXT NOT NULL,
  note_2000 INTEGER NOT NULL DEFAULT 0,
  note_500 INTEGER NOT NULL DEFAULT 0,
  note_200 INTEGER NOT NULL DEFAULT 0,
  note_100 INTEGER NOT NULL DEFAULT 0,
  note_50 INTEGER NOT NULL DEFAULT 0,
  note_20 INTEGER NOT NULL DEFAULT 0,
  note_10 INTEGER NOT NULL DEFAULT 0,
  note_5 INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 0,
  total_physical_paise INTEGER NOT NULL,
  system_balance_paise INTEGER NOT NULL,
  discrepancy_paise INTEGER NOT NULL,
  narration TEXT,
  verified_by TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cash_counts_ledger_date ON cash_counts(cash_ledger_id, date);
