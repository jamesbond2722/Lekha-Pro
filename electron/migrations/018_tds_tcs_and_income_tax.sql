-- Migration 018: TDS, TCS and Income Tax Engine
-- Phase 13: Section Map, TDS Sections, Deductions, Challans, TCS, Tax Asset Blocks

-- 1. Section Mapping (1961 Act vs 2025 Act - Rule 1.8)
CREATE TABLE IF NOT EXISTS section_map (
  id TEXT PRIMARY KEY,
  old_ref TEXT NOT NULL,
  new_ref TEXT,
  topic TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_section_map_old ON section_map(old_ref);

-- Seed Initial Section Mappings
INSERT OR IGNORE INTO section_map (id, old_ref, new_ref, topic, created_at) VALUES
  ('sec_194c', '194C', '194C', 'Contractor and Sub-contractor payments', CURRENT_TIMESTAMP),
  ('sec_194j_tech', '194J(a)', '194J(a)', 'Fees for Technical Services (FTS)', CURRENT_TIMESTAMP),
  ('sec_194j_prof', '194J(b)', '194J(b)', 'Fees for Professional Services', CURRENT_TIMESTAMP),
  ('sec_194i_rent', '194I', '194I', 'Rent on Land, Building or Furniture', CURRENT_TIMESTAMP),
  ('sec_194h', '194H', '194H', 'Commission or Brokerage', CURRENT_TIMESTAMP),
  ('sec_194q', '194Q', '194Q', 'TDS on Purchase of Goods exceeding Rs 50 Lakhs', CURRENT_TIMESTAMP),
  ('sec_206c_1h', '206C(1H)', '206C(1H)', 'TCS on Sale of Goods exceeding Rs 50 Lakhs', CURRENT_TIMESTAMP);

-- 2. Extend ledgers with TDS/TCS & PAN attributes
ALTER TABLE ledgers ADD COLUMN deductee_type TEXT CHECK(deductee_type IN ('company', 'individual', 'huf', 'partnership', 'trust', 'foreign'));
ALTER TABLE ledgers ADD COLUMN pan_status TEXT DEFAULT 'valid' CHECK(pan_status IN ('valid', 'invalid', 'applied', 'not_available'));
ALTER TABLE ledgers ADD COLUMN default_tds_section TEXT;

-- 3. TDS Sections Master (13.1)
CREATE TABLE IF NOT EXISTS tds_sections (
  id TEXT PRIMARY KEY,
  section_code TEXT NOT NULL UNIQUE,
  nature_of_payment TEXT NOT NULL,
  rate_bp_company INTEGER NOT NULL,
  rate_bp_individual INTEGER NOT NULL,
  rate_bp_no_pan INTEGER NOT NULL DEFAULT 2000,
  threshold_single_paise INTEGER NOT NULL DEFAULT 0,
  threshold_annual_paise INTEGER NOT NULL DEFAULT 0,
  effective_from TEXT NOT NULL,
  effective_to TEXT,
  source_note TEXT,
  verified_on TEXT
);
CREATE INDEX IF NOT EXISTS idx_tds_sec_code ON tds_sections(section_code);

-- Seed standard TDS sections
INSERT OR IGNORE INTO tds_sections (id, section_code, nature_of_payment, rate_bp_company, rate_bp_individual, rate_bp_no_pan, threshold_single_paise, threshold_annual_paise, effective_from)
VALUES
  ('tds_sec_194c', '194C', 'Contractor Payments', 200, 100, 2000, 3000000, 10000000, '2024-04-01'),
  ('tds_sec_194j_tech', '194J_TECH', 'Technical Services', 200, 200, 2000, 3000000, 3000000, '2024-04-01'),
  ('tds_sec_194j_prof', '194J_PROF', 'Professional Services', 1000, 1000, 2000, 3000000, 3000000, '2024-04-01'),
  ('tds_sec_194i', '194I', 'Rent on Real Estate', 1000, 1000, 2000, 24000000, 24000000, '2024-04-01'),
  ('tds_sec_194h', '194H', 'Commission / Brokerage', 500, 500, 2000, 1500000, 1500000, '2024-04-01'),
  ('tds_sec_194q', '194Q', 'Purchase of Goods', 10, 10, 500, 500000000, 500000000, '2024-04-01');

-- 4. Lower / Nil Deduction Certificates (13.1)
CREATE TABLE IF NOT EXISTS tds_certificates (
  id TEXT PRIMARY KEY,
  party_id TEXT NOT NULL REFERENCES ledgers(id),
  cert_no TEXT NOT NULL,
  section_code TEXT NOT NULL,
  rate_bp INTEGER NOT NULL,
  valid_from TEXT NOT NULL,
  valid_to TEXT NOT NULL,
  limit_paise INTEGER NOT NULL,
  utilized_paise INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tds_cert_party ON tds_certificates(party_id);

-- 5. TDS Challans (13.3)
CREATE TABLE IF NOT EXISTS tds_challans (
  id TEXT PRIMARY KEY,
  challan_no TEXT NOT NULL,
  bsr_code TEXT NOT NULL,
  date TEXT NOT NULL,
  section_code TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  interest_paise INTEGER NOT NULL DEFAULT 0,
  fee_paise INTEGER NOT NULL DEFAULT 0,
  total_paid_paise INTEGER NOT NULL,
  filing_quarter TEXT NOT NULL,
  voucher_id TEXT REFERENCES vouchers(id),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tds_ch_quarter ON tds_challans(filing_quarter);

-- 6. TDS Deductions (13.2)
CREATE TABLE IF NOT EXISTS tds_deductions (
  id TEXT PRIMARY KEY,
  voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
  voucher_entry_id TEXT REFERENCES voucher_entries(id),
  party_id TEXT NOT NULL REFERENCES ledgers(id),
  section_code TEXT NOT NULL,
  base_paise INTEGER NOT NULL,
  rate_bp INTEGER NOT NULL,
  tds_paise INTEGER NOT NULL,
  surcharge_paise INTEGER NOT NULL DEFAULT 0,
  cess_paise INTEGER NOT NULL DEFAULT 0,
  total_tds_paise INTEGER NOT NULL,
  deducted_on TEXT NOT NULL,
  challan_id TEXT REFERENCES tds_challans(id),
  is_cancelled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tds_ded_voucher ON tds_deductions(voucher_id);
CREATE INDEX IF NOT EXISTS idx_tds_ded_party ON tds_deductions(party_id);
CREATE INDEX IF NOT EXISTS idx_tds_ded_sec ON tds_deductions(section_code);
CREATE INDEX IF NOT EXISTS idx_tds_ded_date ON tds_deductions(deducted_on);

-- 7. TDS Receivable (13.4)
CREATE TABLE IF NOT EXISTS tds_receivable (
  id TEXT PRIMARY KEY,
  voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
  party_id TEXT NOT NULL REFERENCES ledgers(id),
  section_code TEXT NOT NULL,
  gross_amount_paise INTEGER NOT NULL,
  tds_deducted_paise INTEGER NOT NULL,
  certificate_no TEXT,
  date TEXT NOT NULL,
  matched_in_26as INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tds_rec_party ON tds_receivable(party_id);
CREATE INDEX IF NOT EXISTS idx_tds_rec_date ON tds_receivable(date);

-- 8. TCS Rules & Rates (13.5)
CREATE TABLE IF NOT EXISTS tcs_rules (
  id TEXT PRIMARY KEY,
  section_code TEXT NOT NULL UNIQUE,
  nature_of_goods TEXT NOT NULL,
  rate_bp INTEGER NOT NULL,
  rate_bp_no_pan INTEGER NOT NULL DEFAULT 500,
  threshold_paise INTEGER NOT NULL DEFAULT 500000000,
  effective_from TEXT NOT NULL,
  effective_to TEXT
);

INSERT OR IGNORE INTO tcs_rules (id, section_code, nature_of_goods, rate_bp, rate_bp_no_pan, threshold_paise, effective_from)
VALUES
  ('tcs_206c_1h', '206C_1H', 'Sale of Any Goods', 10, 100, 500000000, '2024-04-01'),
  ('tcs_206c_scrap', '206C_SCRAP', 'Scrap', 100, 500, 0, '2024-04-01'),
  ('tcs_206c_timber', '206C_TIMBER', 'Timber', 250, 500, 0, '2024-04-01');

-- 9. Tax Asset Blocks (Income-tax Depreciation Schedule - 13.6)
CREATE TABLE IF NOT EXISTS tax_asset_blocks (
  id TEXT PRIMARY KEY,
  block_name TEXT NOT NULL,
  depreciation_rate_bp INTEGER NOT NULL,
  opening_wdv_paise INTEGER NOT NULL DEFAULT 0,
  additions_more_than_180_days_paise INTEGER NOT NULL DEFAULT 0,
  additions_less_than_180_days_paise INTEGER NOT NULL DEFAULT 0,
  deletions_paise INTEGER NOT NULL DEFAULT 0,
  fy_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tax_blocks_fy ON tax_asset_blocks(fy_id);
