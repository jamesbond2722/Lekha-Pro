-- Migration 053: e-Invoice IRN Cancellation Audit Columns
-- Phase 5B: Stores IRN cancellation timestamp, NIC reason code, and reason on vouchers.

ALTER TABLE vouchers ADD COLUMN irn_cancelled_at TEXT;
ALTER TABLE vouchers ADD COLUMN irn_cancel_reason TEXT;
ALTER TABLE vouchers ADD COLUMN irn_cancel_code TEXT;

PRAGMA user_version = 53;
