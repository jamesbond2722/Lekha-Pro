-- Migration 022: Income-Tax Act 1961 <-> Income-Tax Act 2025 Dual Section Mapping (Effective 1 Apr 2026)

INSERT OR REPLACE INTO section_map (id, old_ref, new_ref, topic, created_at) VALUES
  ('sec_194c', '194C', 'Sec 393(1) [1023/1024]', 'Contractor and Sub-contractor payments', CURRENT_TIMESTAMP),
  ('sec_194j_tech', '194J(a)', 'Sec 393(1) [1026]', 'Fees for Technical Services (FTS)', CURRENT_TIMESTAMP),
  ('sec_194j_prof', '194J(b)', 'Sec 393(1) [1027]', 'Fees for Professional Services', CURRENT_TIMESTAMP),
  ('sec_194i_rent', '194I', 'Sec 393(1) [1008/1009]', 'Rent on Land, Building or Plant/Machinery', CURRENT_TIMESTAMP),
  ('sec_194h', '194H', 'Sec 393(1)', 'Commission or Brokerage', CURRENT_TIMESTAMP),
  ('sec_194q', '194Q', 'Sec 393(1)', 'TDS on Purchase of Goods exceeding Rs 50 Lakhs', CURRENT_TIMESTAMP),
  ('sec_206c_1h', '206C(1H)', 'Sec 394', 'TCS on Sale of Goods exceeding Rs 50 Lakhs', CURRENT_TIMESTAMP),
  ('sec_80g', '80G', 'Sec 133', 'Deduction for Donations to Certain Funds & Trusts', CURRENT_TIMESTAMP),
  ('sec_80gg', '80GG', 'Sec 134', 'Deduction in Respect of Rent Paid (Non-HRA)', CURRENT_TIMESTAMP),
  ('sec_32', 'Sec 32', 'Sec 33', 'Depreciation on Tangible and Intangible Assets', CURRENT_TIMESTAMP),
  ('sec_44ad', '44AD', 'Sec 58 (Sl. 1)', 'Presumptive Taxation for Eligible Business', CURRENT_TIMESTAMP),
  ('sec_44ada', '44ADA', 'Sec 58 (Sl. 3)', 'Presumptive Taxation for Eligible Professions', CURRENT_TIMESTAMP),
  ('sec_208_211', '208-211', 'Sec 403-405', 'Advance Tax Liability, Computation and Instalments', CURRENT_TIMESTAMP),
  ('sec_234bc', '234B/234C', 'Sec 424-425', 'Interest for Default or Deferment of Advance Tax', CURRENT_TIMESTAMP);
