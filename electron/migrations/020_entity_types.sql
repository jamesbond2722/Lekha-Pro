-- Migration 020: a company file can now belong to any organisation type the
-- product offers. The old list allowed only six values, so HUF, trusts and
-- companies were refused by the database itself even though templates existed.
-- SQLite cannot widen a CHECK constraint in place, so the table is rebuilt.

CREATE TABLE entity_profile_new (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL CHECK(entity_type IN (
    'PROPRIETORSHIP',
    'INDIVIDUAL_PROFESSIONAL',
    'PARTNERSHIP',
    'LLP',
    'HUF',
    'HUF_AOP',
    'AOP_BOI',
    'CHARITABLE_TRUST',
    'EDU_TRUST',
    'TRUST',
    'SECTION_8',
    'COOP_SOCIETY',
    'HOUSING_SOCIETY',
    'PVT_LTD',
    'COMPANY',
    'ONE_PERSON_COMPANY'
  )),
  business_type TEXT NOT NULL CHECK(business_type IN ('TRADING', 'MANUFACTURING', 'SERVICE', 'RETAIL')),
  icai_level TEXT NOT NULL CHECK(icai_level IN ('LEVEL_I', 'LEVEL_II', 'LEVEL_III', 'LEVEL_IV')),
  gst_scheme TEXT NOT NULL CHECK(gst_scheme IN ('REGULAR', 'COMPOSITION', 'UNREGISTERED')),
  statement_format TEXT NOT NULL DEFAULT 'ICAI_NCE',
  partner_interest_placement TEXT NOT NULL DEFAULT 'APPROPRIATION' CHECK(partner_interest_placement IN ('FINANCE_COST', 'APPROPRIATION')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

INSERT INTO entity_profile_new (
  id, entity_type, business_type, icai_level, gst_scheme,
  statement_format, partner_interest_placement, created_at, updated_at
)
SELECT
  id, entity_type, business_type, icai_level, gst_scheme,
  statement_format, partner_interest_placement, created_at, updated_at
FROM entity_profile;

DROP TABLE entity_profile;
ALTER TABLE entity_profile_new RENAME TO entity_profile;
