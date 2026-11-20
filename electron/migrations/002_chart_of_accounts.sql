-- Migration 002: Chart of Accounts and ICAI Financial Statement Mapping
-- Supports Non-Corporate Entities (Proprietorships & Partnerships) and ICAI Guidance Note Format

-- 1. Entity Profile (One row per company database)
CREATE TABLE IF NOT EXISTS entity_profile (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL CHECK(entity_type IN ('PROPRIETORSHIP', 'PARTNERSHIP', 'LLP', 'HUF_AOP', 'COMPANY', 'TRUST')),
  business_type TEXT NOT NULL CHECK(business_type IN ('TRADING', 'MANUFACTURING', 'SERVICE', 'RETAIL')),
  icai_level TEXT NOT NULL CHECK(icai_level IN ('LEVEL_I', 'LEVEL_II', 'LEVEL_III', 'LEVEL_IV')),
  gst_scheme TEXT NOT NULL CHECK(gst_scheme IN ('REGULAR', 'COMPOSITION', 'UNREGISTERED')),
  statement_format TEXT NOT NULL DEFAULT 'ICAI_NCE',
  partner_interest_placement TEXT NOT NULL DEFAULT 'APPROPRIATION' CHECK(partner_interest_placement IN ('FINANCE_COST', 'APPROPRIATION')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 2. Partners Table (For Partnership Firms)
-- Profit share and interest rates are stored as INTEGER basis points (10000 = 100.00%)
CREATE TABLE IF NOT EXISTS partners (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  pan TEXT,
  profit_share_bp INTEGER NOT NULL DEFAULT 0, -- 10000 = 100%
  interest_rate_bp INTEGER NOT NULL DEFAULT 0, -- 1000 = 10%
  agreed_capital_paise INTEGER NOT NULL DEFAULT 0,
  remuneration_terms TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 3. Financial Statement Formats Table
CREATE TABLE IF NOT EXISTS fs_formats (
  format_code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  version TEXT NOT NULL,
  source_note TEXT,
  created_at TEXT NOT NULL
);

-- 4. Financial Statement Lines Table
CREATE TABLE IF NOT EXISTS fs_lines (
  id TEXT PRIMARY KEY,
  format_code TEXT NOT NULL REFERENCES fs_formats(format_code) ON DELETE CASCADE,
  line_code TEXT NOT NULL,
  label TEXT NOT NULL,
  parent_line_code TEXT,
  section TEXT NOT NULL CHECK(section IN ('BS_LIABILITY', 'BS_ASSET', 'PL_INCOME', 'PL_EXPENSE', 'PL_APPROPRIATION')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  note_no TEXT,
  formula TEXT,
  UNIQUE(format_code, line_code)
);

CREATE INDEX IF NOT EXISTS idx_fs_lines_format ON fs_lines(format_code, sort_order);

-- 5. Extend account_groups with ICAI Statement Mapping & System Flags
ALTER TABLE account_groups ADD COLUMN is_system INTEGER NOT NULL DEFAULT 0;
ALTER TABLE account_groups ADD COLUMN is_template INTEGER NOT NULL DEFAULT 0;
ALTER TABLE account_groups ADD COLUMN fs_line_code TEXT;
ALTER TABLE account_groups ADD COLUMN maturity_class TEXT DEFAULT 'NA' CHECK(maturity_class IN ('CURRENT', 'NON_CURRENT', 'NA'));

CREATE INDEX IF NOT EXISTS idx_account_groups_fs_line ON account_groups(fs_line_code);

-- 6. Extend ledgers with Line Overrides, MSME Details, and Partner Tags
ALTER TABLE ledgers ADD COLUMN fs_line_override TEXT;
ALTER TABLE ledgers ADD COLUMN maturity TEXT DEFAULT 'NA' CHECK(maturity IN ('CURRENT', 'NON_CURRENT', 'NA'));
ALTER TABLE ledgers ADD COLUMN msme_status TEXT DEFAULT 'NONE' CHECK(msme_status IN ('NONE', 'MICRO', 'SMALL', 'MEDIUM'));
ALTER TABLE ledgers ADD COLUMN udyam_no TEXT;
ALTER TABLE ledgers ADD COLUMN partner_id TEXT REFERENCES partners(id) ON DELETE SET NULL;
ALTER TABLE ledgers ADD COLUMN partner_role TEXT DEFAULT 'NONE' CHECK(partner_role IN ('CAPITAL', 'CURRENT', 'DRAWINGS', 'INTEREST', 'REMUNERATION', 'LOAN', 'NONE'));
ALTER TABLE ledgers ADD COLUMN is_reserved INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_ledgers_partner ON ledgers(partner_id);
