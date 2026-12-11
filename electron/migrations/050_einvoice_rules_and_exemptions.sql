-- Migration 050: e-Invoice Dated Rules Seed & Company Exempt Category
-- Phase 4A-1: Adds exempt_category to company_gst_registrations and seeds
-- official e-Invoice thresholds/windows in gst_thresholds with source references.

ALTER TABLE company_gst_registrations ADD COLUMN exempt_category TEXT NOT NULL DEFAULT 'none';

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
  ('EINVOICE_TURNOVER_PAISE', 500000000, 'paise', '2023-08-01', 'Aggregate annual turnover threshold in any preceding FY from 2017-18 for mandatory e-invoicing (Rs 5 Crore)', 'Notification 10/2023-CT'),
  ('EINVOICE_REPORTING_WINDOW_DAYS', 30, 'days', '2025-04-01', 'Maximum days from document date allowed to report e-invoices on IRP for AATO >= Rs 10 Crore', 'GSTN Advisory 05-Nov-2024'),
  ('EINVOICE_REPORTING_WINDOW_TURNOVER_PAISE', 1000000000, 'paise', '2025-04-01', 'AATO threshold above which 30-day IRP reporting time limit applies (Rs 10 Crore; UNVERIFIED for Rs 5-10 Cr)', 'GSTN Advisory 05-Nov-2024'),
  ('EINVOICE_CANCEL_WINDOW_HOURS', 24, 'int', '2020-10-01', 'Maximum hours after IRN generation within which an e-invoice can be cancelled on IRP', 'IRP Operational Guidelines'),
  ('HSN_6_DIGIT_TURNOVER_PAISE', 500000000, 'paise', '2021-04-01', 'Aggregate turnover above which 6-digit HSN is mandatory (Rs 5 Crore; else 4 digits)', 'Notification 78/2020-CT');

PRAGMA user_version = 50;
