-- Migration 035: SQLite-persisted user print defaults ("Save as Default")
ALTER TABLE settings ADD COLUMN print_defaults_json TEXT;

PRAGMA user_version = 35;
