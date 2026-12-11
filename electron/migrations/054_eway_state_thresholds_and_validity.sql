-- Migration 054: E-Way Bill Per-State Intra-State Thresholds & Validity Rules Seed
-- Phase 7A-1: Seeds per-state intra-state e-way thresholds and validity parameters
-- in gst_thresholds (effective-dated, editable, with source references).

INSERT OR IGNORE INTO gst_thresholds (key, value_paise_or_int, value_kind, effective_from, note, source_ref)
VALUES
  ('EWAY_INTRASTATE_STATE_29_PAISE', 10000000, 'paise', '2018-04-01', 'Karnataka (State 29) intra-state E-Way Bill threshold (Rs 1,00,000; UNVERIFIED)', 'Rule 138 / KA Notification'),
  ('EWAY_INTRASTATE_STATE_27_PAISE', 10000000, 'paise', '2018-04-01', 'Maharashtra (State 27) intra-state E-Way Bill threshold (Rs 1,00,000; UNVERIFIED)', 'Rule 138 / MH Notification'),
  ('EWAY_INTRASTATE_STATE_33_PAISE', 10000000, 'paise', '2018-04-01', 'Tamil Nadu (State 33) intra-state E-Way Bill threshold (Rs 1,00,000; UNVERIFIED)', 'Rule 138 / TN Notification'),
  ('EWAY_INTRASTATE_STATE_37_PAISE', 5000000, 'paise', '2018-04-01', 'Andhra Pradesh (State 37) intra-state E-Way Bill threshold (Rs 50,000; UNVERIFIED)', 'Rule 138 / AP Notification'),
  ('EWAY_INTRASTATE_STATE_36_PAISE', 5000000, 'paise', '2018-04-01', 'Telangana (State 36) intra-state E-Way Bill threshold (Rs 50,000; UNVERIFIED)', 'Rule 138 / TS Notification'),
  ('EWAY_VALIDITY_NORMAL_KM_PER_DAY', 200, 'int', '2018-04-01', 'Kilometres per day for normal E-Way Bill validity calculation (200 km/day)', 'Rule 138(10)'),
  ('EWAY_VALIDITY_ODC_KM_PER_DAY', 20, 'int', '2018-04-01', 'Kilometres per day for ODC / multimodal ship E-Way Bill validity (20 km/day)', 'Rule 138(10)');

PRAGMA user_version = 54;
