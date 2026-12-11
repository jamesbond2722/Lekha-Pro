-- Migration 031: Dated SQLite Income Tax Slab Rules (FY 2024-25, FY 2025-26 Budget New Regime, Old Regime, Sec 115BAA)

CREATE TABLE IF NOT EXISTS income_tax_rules (
  id TEXT PRIMARY KEY,
  rule_code TEXT NOT NULL UNIQUE,
  entity_type TEXT NOT NULL CHECK(entity_type IN ('proprietorship', 'partnership', 'company')),
  regime TEXT NOT NULL,
  fy_label TEXT NOT NULL,
  slabs_json TEXT NOT NULL,
  rebate_87a_limit_paise INTEGER NOT NULL DEFAULT 0,
  rebate_87a_max_paise INTEGER NOT NULL DEFAULT 0,
  cess_bp INTEGER NOT NULL DEFAULT 400,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO income_tax_rules (
  id, rule_code, entity_type, regime, fy_label, slabs_json,
  rebate_87a_limit_paise, rebate_87a_max_paise, cess_bp, is_default
) VALUES
(
  'itr_prop_new_2024',
  'IT_PROP_NEW_2024',
  'proprietorship',
  'NEW_2024',
  '2024-25',
  '[[0,30000000,0],[30000000,70000000,500],[70000000,100000000,1000],[100000000,120000000,1500],[120000000,150000000,2000],[150000000,null,3000]]',
  70000000,
  2500000,
  400,
  1
),
(
  'itr_prop_new_2025',
  'IT_PROP_NEW_2025',
  'proprietorship',
  'NEW_2025',
  '2025-26',
  '[[0,40000000,0],[40000000,80000000,500],[80000000,120000000,1000],[120000000,160000000,1500],[160000000,200000000,2000],[200000000,240000000,2500],[240000000,null,3000]]',
  120000000,
  6000000,
  400,
  0
),
(
  'itr_prop_old',
  'IT_PROP_OLD',
  'proprietorship',
  'OLD',
  'ALL',
  '[[0,25000000,0],[25000000,50000000,500],[50000000,100000000,2000],[100000000,null,3000]]',
  50000000,
  1250000,
  400,
  0
),
(
  'itr_partnership',
  'IT_PARTNERSHIP',
  'partnership',
  'STANDARD',
  'ALL',
  '[[0,null,3000]]',
  0,
  0,
  400,
  1
),
(
  'itr_company_std',
  'IT_COMPANY_STD',
  'company',
  'STANDARD',
  'ALL',
  '[[0,null,2500]]',
  0,
  0,
  400,
  1
),
(
  'itr_company_115baa',
  'IT_COMPANY_115BAA',
  'company',
  'SEC_115BAA',
  'ALL',
  '[[0,null,2200]]',
  0,
  0,
  400,
  0
);
