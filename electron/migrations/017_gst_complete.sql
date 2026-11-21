-- Migration 017: GST Complete
-- Phase 12: GST masters, voucher GST lines, RCM, GSTR-1, GSTR-3B, GSTR-2B, E-Way Bill & E-Invoice

-- 1. Extend vouchers table with GST & Compliance fields
ALTER TABLE vouchers ADD COLUMN is_rcm INTEGER NOT NULL DEFAULT 0;
ALTER TABLE vouchers ADD COLUMN place_of_supply TEXT;
ALTER TABLE vouchers ADD COLUMN eway_bill_no TEXT;
ALTER TABLE vouchers ADD COLUMN eway_bill_date TEXT;
ALTER TABLE vouchers ADD COLUMN irn TEXT;
ALTER TABLE vouchers ADD COLUMN irn_ack_no TEXT;
ALTER TABLE vouchers ADD COLUMN irn_ack_date TEXT;
ALTER TABLE vouchers ADD COLUMN irn_qr_code TEXT;

-- 2. GST Rates Table (HSN / SAC Master)
CREATE TABLE IF NOT EXISTS gst_rates (
  id TEXT PRIMARY KEY,
  hsn_or_sac TEXT NOT NULL,
  description TEXT,
  rate_bp INTEGER NOT NULL,
  cess_bp INTEGER NOT NULL DEFAULT 0,
  effective_from TEXT NOT NULL,
  effective_to TEXT,
  source_note TEXT,
  verified_on TEXT
);
CREATE INDEX IF NOT EXISTS idx_gst_rates_hsn ON gst_rates(hsn_or_sac);
CREATE INDEX IF NOT EXISTS idx_gst_rates_dates ON gst_rates(effective_from, effective_to);

-- 3. Company GST Registrations (Multiple Branches / GSTINs)
CREATE TABLE IF NOT EXISTS company_gst_registrations (
  id TEXT PRIMARY KEY,
  gstin TEXT NOT NULL UNIQUE,
  legal_name TEXT NOT NULL,
  trade_name TEXT,
  state_code TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  composition_scheme INTEGER NOT NULL DEFAULT 0,
  qrmp_scheme INTEGER NOT NULL DEFAULT 0,
  e_invoice_applicable INTEGER NOT NULL DEFAULT 0,
  e_way_applicable INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_company_gst_state ON company_gst_registrations(state_code);

-- 4. Statutory Thresholds (Rule 1.7)
CREATE TABLE IF NOT EXISTS statutory_thresholds (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  threshold_paise INTEGER NOT NULL,
  description TEXT,
  effective_from TEXT NOT NULL,
  effective_to TEXT
);

-- Seed Initial Statutory Thresholds
INSERT OR IGNORE INTO statutory_thresholds (id, key, threshold_paise, description, effective_from)
VALUES
  ('th_eway_interstate', 'EWAY_INTERSTATE', 5000000, 'E-way bill threshold for interstate movement (Rs 50,000)', '2018-04-01'),
  ('th_eway_intrastate', 'EWAY_INTRASTATE', 10000000, 'E-way bill threshold for intrastate movement (Rs 1,00,000 in major states)', '2018-04-01'),
  ('th_einvoice_turnover', 'EINVOICE_TURNOVER', 500000000, 'E-invoice applicability turnover threshold (Rs 5 Crore)', '2023-08-01');

-- 5. Voucher GST Lines (12.2)
CREATE TABLE IF NOT EXISTS voucher_gst_lines (
  id TEXT PRIMARY KEY,
  voucher_id TEXT NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
  line_no INTEGER NOT NULL,
  hsn TEXT NOT NULL,
  taxable_paise INTEGER NOT NULL,
  rate_bp INTEGER NOT NULL,
  cgst_paise INTEGER NOT NULL DEFAULT 0,
  sgst_paise INTEGER NOT NULL DEFAULT 0,
  igst_paise INTEGER NOT NULL DEFAULT 0,
  cess_paise INTEGER NOT NULL DEFAULT 0,
  itc_class TEXT NOT NULL DEFAULT 'eligible' CHECK(itc_class IN ('eligible', 'ineligible_17_5', 'partial', 'reversed', 'imported')),
  supply_type TEXT NOT NULL DEFAULT 'B2B' CHECK(supply_type IN ('B2B', 'B2CL', 'B2CS', 'EXPWP', 'EXPWOP', 'SEZWP', 'SEZWOP', 'NIL', 'EXEMPT', 'NON_GST', 'RCM')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_vch_gst_voucher ON voucher_gst_lines(voucher_id);
CREATE INDEX IF NOT EXISTS idx_vch_gst_hsn ON voucher_gst_lines(hsn);
CREATE INDEX IF NOT EXISTS idx_vch_gst_supply ON voucher_gst_lines(supply_type);

-- 6. GSTR-2B Reconciliations (12.7)
CREATE TABLE IF NOT EXISTS gstr2b_reconciliations (
  id TEXT PRIMARY KEY,
  gstin TEXT NOT NULL,
  supplier_name TEXT,
  invoice_no TEXT NOT NULL,
  invoice_date TEXT NOT NULL,
  invoice_type TEXT NOT NULL DEFAULT 'R',
  invoice_value_paise INTEGER NOT NULL,
  taxable_value_paise INTEGER NOT NULL,
  igst_paise INTEGER NOT NULL DEFAULT 0,
  cgst_paise INTEGER NOT NULL DEFAULT 0,
  sgst_paise INTEGER NOT NULL DEFAULT 0,
  cess_paise INTEGER NOT NULL DEFAULT 0,
  filing_period TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'in_2b_only' CHECK(status IN ('matched', 'mismatch', 'in_books_only', 'in_2b_only', 'duplicate')),
  matched_voucher_id TEXT REFERENCES vouchers(id),
  tolerance_flag INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gstr2b_gstin ON gstr2b_reconciliations(gstin);
CREATE INDEX IF NOT EXISTS idx_gstr2b_inv ON gstr2b_reconciliations(invoice_no);
CREATE INDEX IF NOT EXISTS idx_gstr2b_period ON gstr2b_reconciliations(filing_period);
CREATE INDEX IF NOT EXISTS idx_gstr2b_status ON gstr2b_reconciliations(status);
