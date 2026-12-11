-- Migration 023: School / Trust DCB Fee Register, Fund Accounting & Sec 133 (80G) Donation Receipts

CREATE TABLE IF NOT EXISTS institution_students (
  id TEXT PRIMARY KEY,
  admission_no TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  class_name TEXT NOT NULL,
  demand_paise INTEGER NOT NULL DEFAULT 0,
  concession_paise INTEGER NOT NULL DEFAULT 0,
  collected_paise INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS institution_fee_receipts (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES institution_students(id),
  receipt_no TEXT NOT NULL,
  receipt_date TEXT NOT NULL,
  payment_mode TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_inst_fee_student ON institution_fee_receipts(student_id);

CREATE TABLE IF NOT EXISTS trust_funds (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  fund_type TEXT NOT NULL CHECK(fund_type IN ('CORPUS', 'EARMARKED', 'GENERAL', 'GRANT')),
  opening_balance_paise INTEGER NOT NULL DEFAULT 0,
  received_paise INTEGER NOT NULL DEFAULT 0,
  utilized_paise INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS trust_donations (
  id TEXT PRIMARY KEY,
  receipt_no TEXT NOT NULL UNIQUE,
  donation_date TEXT NOT NULL,
  donor_name TEXT NOT NULL,
  donor_pan TEXT,
  donor_address TEXT,
  section_code TEXT NOT NULL DEFAULT 'Sec 133 (80G)',
  fund_id TEXT REFERENCES trust_funds(id),
  payment_mode TEXT NOT NULL DEFAULT 'Bank Transfer',
  amount_paise INTEGER NOT NULL,
  form10bd_reported INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_trust_don_date ON trust_donations(donation_date);
