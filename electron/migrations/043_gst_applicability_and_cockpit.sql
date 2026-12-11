-- Migration 043: GST Applicability Profile, Editable Thresholds & Monthly Cockpit Status

ALTER TABLE company_gst_registrations ADD COLUMN registration_type TEXT NOT NULL DEFAULT 'regular';
ALTER TABLE company_gst_registrations ADD COLUMN filing_frequency TEXT NOT NULL DEFAULT 'monthly';
ALTER TABLE company_gst_registrations ADD COLUMN aggregate_turnover_paise INTEGER NOT NULL DEFAULT 0;
ALTER TABLE company_gst_registrations ADD COLUMN turnover_as_on TEXT;
ALTER TABLE company_gst_registrations ADD COLUMN has_exports INTEGER NOT NULL DEFAULT 0;
ALTER TABLE company_gst_registrations ADD COLUMN has_sez_supplies INTEGER NOT NULL DEFAULT 0;
ALTER TABLE company_gst_registrations ADD COLUMN deals_in_exempt_or_nil INTEGER NOT NULL DEFAULT 0;
ALTER TABLE company_gst_registrations ADD COLUMN makes_rcm_purchases INTEGER NOT NULL DEFAULT 0;
ALTER TABLE company_gst_registrations ADD COLUMN is_ecommerce_operator INTEGER NOT NULL DEFAULT 0;
ALTER TABLE company_gst_registrations ADD COLUMN e_invoice_override INTEGER;

CREATE TABLE IF NOT EXISTS gst_thresholds (
  key TEXT PRIMARY KEY,
  value_paise_or_int INTEGER NOT NULL,
  value_kind TEXT NOT NULL DEFAULT 'paise',
  effective_from TEXT NOT NULL,
  effective_to TEXT,
  note TEXT NOT NULL,
  source_ref TEXT
);

INSERT OR IGNORE INTO gst_thresholds (key, value_paise_or_int, value_kind, effective_from, note, source_ref)
VALUES
  ('EINVOICE_TURNOVER_PAISE', 500000000, 'paise', '2023-08-01', 'Aggregate annual turnover threshold for mandatory e-invoicing (Rs 5 Crore)', 'Notification 10/2023-CT'),
  ('EWAY_INTERSTATE_PAISE', 5000000, 'paise', '2018-04-01', 'Consignment value threshold for inter-state E-Way Bill (Rs 50,000)', 'Rule 138(1)'),
  ('EWAY_INTRASTATE_PAISE', 10000000, 'paise', '2018-04-01', 'Default intra-state E-Way Bill threshold (Rs 1,00,000; varies by state)', 'Rule 138'),
  ('RULE_86B_MONTHLY_TAXABLE_PAISE', 50000000, 'paise', '2021-01-01', 'Monthly taxable supply threshold above which max 99% ITC can offset output tax (Rs 50 Lakh)', 'Rule 86B'),
  ('HSN_6_DIGIT_TURNOVER_PAISE', 500000000, 'paise', '2021-04-01', 'Aggregate turnover above which 6-digit HSN is mandatory (Rs 5 Crore; else 4 digits)', 'Notification 78/2020-CT'),
  ('RULE_37_UNPAID_DAYS', 180, 'days', '2017-07-01', 'Days from supplier invoice date within which consideration must be paid to retain ITC', 'Sec 16(2) / Rule 37'),
  ('B2CL_INTERSTATE_PAISE', 25000000, 'paise', '2017-07-01', 'Inter-state unregistered invoice threshold for GSTR-1 Table 5 B2CL (Rs 2.5 Lakh)', 'GSTR-1 Instructions');

CREATE TABLE IF NOT EXISTS gst_period_filing_status (
  filing_period TEXT PRIMARY KEY,
  gstr1_filed_at TEXT,
  gstr1_arn TEXT,
  gstr3b_filed_at TEXT,
  gstr3b_arn TEXT,
  updated_at TEXT NOT NULL
);
