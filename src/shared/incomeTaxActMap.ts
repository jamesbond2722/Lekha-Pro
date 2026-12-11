/**
 * LekhaPro: Income-Tax Act 1961 <-> Income-Tax Act 2025 Dual Section Helper
 * Effective April 1, 2026 (FY 2026-27 onwards). Rule: Strictly < 300 lines.
 */

export type TaxActPreference = 'auto' | 'both' | '2025' | '1961';
export type ResolvedTaxAct = 'both' | '2025' | '1961';

export interface DualSectionEntry {
  key: string;
  act1961: string;
  act2025: string;
  paymentCode?: string;
  topic: string;
  category: 'TDS' | 'TCS' | 'DEDUCTION' | 'BUSINESS' | 'ADVANCE_TAX';
}

export const DUAL_TAX_SECTIONS: DualSectionEntry[] = [
  { key: '194C', act1961: 'Sec 194C', act2025: 'Sec 393(1) [1023/1024]', paymentCode: '1023 / 1024', topic: 'Contractors & Sub-contractors', category: 'TDS' },
  { key: '194J_TECH', act1961: 'Sec 194J(a)', act2025: 'Sec 393(1) [1026]', paymentCode: '1026', topic: 'Technical Services / Call Centre', category: 'TDS' },
  { key: '194J_PROF', act1961: 'Sec 194J(b)', act2025: 'Sec 393(1) [1027]', paymentCode: '1027', topic: 'Professional Fees / Royalty', category: 'TDS' },
  { key: '194I', act1961: 'Sec 194I', act2025: 'Sec 393(1) [1008/1009]', paymentCode: '1008 / 1009', topic: 'Rent (Plant, Land & Building)', category: 'TDS' },
  { key: '194H', act1961: 'Sec 194H', act2025: 'Sec 393(1)', topic: 'Commission or Brokerage', category: 'TDS' },
  { key: '194Q', act1961: 'Sec 194Q', act2025: 'Sec 393(1)', topic: 'Purchase of Goods (> Rs 50L)', category: 'TDS' },
  { key: '206C_1H', act1961: 'Sec 206C(1H)', act2025: 'Sec 394', topic: 'TCS on Sale of Goods', category: 'TCS' },
  { key: '80G', act1961: 'Sec 80G', act2025: 'Sec 133', topic: 'Donations to Approved Funds & Trusts', category: 'DEDUCTION' },
  { key: '80GG', act1961: 'Sec 80GG', act2025: 'Sec 134', topic: 'Rent Paid (Non-HRA)', category: 'DEDUCTION' },
  { key: '32', act1961: 'Sec 32', act2025: 'Sec 33', topic: 'Business Depreciation Blocks', category: 'BUSINESS' },
  { key: '44AD', act1961: 'Sec 44AD', act2025: 'Sec 58 (Sl. 1)', topic: 'Presumptive Tax — Business', category: 'BUSINESS' },
  { key: '44ADA', act1961: 'Sec 44ADA', act2025: 'Sec 58 (Sl. 3)', topic: 'Presumptive Tax — Professions', category: 'BUSINESS' },
  { key: '208-211', act1961: 'Sec 208-211', act2025: 'Sec 403-405', topic: 'Advance Tax Instalments (15/45/75/100%)', category: 'ADVANCE_TAX' },
  { key: '234B/234C', act1961: 'Sec 234B/234C', act2025: 'Sec 424-425', topic: 'Advance Tax Interest on Shortfall', category: 'ADVANCE_TAX' },
];

const ENTRY_INDEX = new Map<string, DualSectionEntry>();
for (const entry of DUAL_TAX_SECTIONS) {
  ENTRY_INDEX.set(entry.key.toUpperCase(), entry);
  ENTRY_INDEX.set(entry.act1961.toUpperCase(), entry);
  ENTRY_INDEX.set(entry.act1961.replace(/^SEC\s+/i, '').toUpperCase(), entry);
  ENTRY_INDEX.set(entry.act2025.toUpperCase(), entry);
}

/** Resolve 'auto' based on FY start date ('YYYY-MM-DD' or 'YYYY'). Returns 'both' for FY 2026-27+, '1961' for earlier FYs. */
export function resolveActMode(pref: TaxActPreference, fyStart?: string): ResolvedTaxAct {
  if (pref !== 'auto') return pref;
  const yearMatch = fyStart?.match(/\d{4}/);
  const startYear = yearMatch ? Number(yearMatch[0]) : 2026;
  return startYear >= 2026 ? 'both' : '1961';
}

export function lookupDualSection(codeOrRef: string): DualSectionEntry | undefined {
  const norm = codeOrRef.trim().toUpperCase();
  return ENTRY_INDEX.get(norm)
    || (norm === '194J(A)' ? ENTRY_INDEX.get('194J_TECH') : undefined)
    || (norm === '194J(B)' ? ENTRY_INDEX.get('194J_PROF') : undefined)
    || (norm === '206C(1H)' ? ENTRY_INDEX.get('206C_1H') : undefined);
}

export function formatDualSection(codeOrRef: string, mode: ResolvedTaxAct = 'both'): string {
  const entry = lookupDualSection(codeOrRef);
  if (!entry) return codeOrRef;
  if (mode === '1961') return entry.act1961;
  if (mode === '2025') return entry.act2025;
  return `${entry.act2025} (${entry.act1961})`;
}
