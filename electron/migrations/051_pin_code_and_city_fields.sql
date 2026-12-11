-- Migration 051: Company & Party PIN Code and City (Location) for e-Invoicing
-- Phase 4A-2: Adds city and pincode columns to settings and ledgers without data loss.

ALTER TABLE settings ADD COLUMN city TEXT;
ALTER TABLE settings ADD COLUMN pincode TEXT;

ALTER TABLE ledgers ADD COLUMN city TEXT;
ALTER TABLE ledgers ADD COLUMN pincode TEXT;

PRAGMA user_version = 51;
