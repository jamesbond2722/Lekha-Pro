// src/classify/direction.ts
// S4 / A12, E1, E2: is this bill a purchase (we are the buyer), our own sale, or unclear? Only GSTINs and names are compared.
import type { Issue } from '../core/types.ts';
import { normalizeCompanyName } from '../core/text.ts';

export interface PartyGstins { supplier?: string | null; buyer?: string | null; all?: string[]; supplierName?: string | null; buyerName?: string | null }
export interface CompanyId { gstin?: string; name?: string }
export interface DirectionResult { direction: 'purchase' | 'sale' | 'unknown'; issues: Issue[] }

const norm = (g: string | null | undefined): string => (g ?? '').replace(/\s+/g, '').toUpperCase();
const pan = (g: string): string => (g.length === 15 ? g.slice(2, 12) : '');
const sameName = (a?: string | null, b?: string | null): boolean => {
  if (!a || !b) return false;
  const x = normalizeCompanyName(a); const y = normalizeCompanyName(b);
  return x !== '' && x === y;
};

export function detectDirection(p: PartyGstins, company: CompanyId): DirectionResult {
  const issues: Issue[] = [];
  const ours = norm(company.gstin);
  const sup = norm(p.supplier); const buy = norm(p.buyer);
  const all = [...new Set([sup, buy, ...(p.all ?? []).map(norm)].filter((g) => g !== ''))];
  const sale = (why: string): DirectionResult => ({ direction: 'sale', issues: [{ code: 'SALE_INVOICE_UPLOADED', severity: 'warn', field: 'supplier',
    message: `This looks like your own sales invoice (${why}). It cannot be saved as a purchase.`, fix: 'Upload the supplier\'s bill, or enter this as a sale.' }] });
  if (ours !== '') {
    if (sup === ours && buy === ours) return { direction: 'unknown', issues: [{ code: 'SELF_INVOICE', severity: 'warn', message: 'Your GSTIN is printed as both supplier and buyer. Check the bill.' }] };
    if (sup === ours) return sale('your GSTIN is the supplier');
    if (buy === ours) {
      if (sup !== '' && pan(sup) === pan(ours)) issues.push({ code: 'SAME_PAN_BRANCH', severity: 'info', field: 'supplier', message: 'Supplier shares the PAN of your company (another branch?). Check if this is a stock transfer.' });
      return { direction: 'purchase', issues };
    }
    if (all.includes(ours)) {
      const other = all.filter((g) => g !== ours);
      if (sup === '' && other.length > 0) return { direction: 'purchase', issues };
      if (sup === '' && other.length === 0) return { direction: 'unknown', issues: [{ code: 'PARTY_ROLE_UNCLEAR', severity: 'warn', message: 'Your GSTIN is on the bill but its role is unclear.' }] };
      return { direction: 'unknown', issues: [{ code: 'PARTY_ROLE_UNCLEAR', severity: 'warn', message: 'Your GSTIN is printed but not as supplier or buyer. Check the bill.' }] };
    }
    if (sameName(p.supplierName, company.name)) return sale('your company name is the supplier');
    issues.push({ code: 'BUYER_NOT_US', severity: 'warn', field: 'buyer', message: buy !== '' ? 'This bill is addressed to another GSTIN, not your company.' : 'Your GSTIN was not found on this bill.', fix: 'Check the bill is for your company.' });
    return { direction: sup !== '' ? 'purchase' : 'unknown', issues };
  }
  // our company has no GSTIN: names only
  if (sameName(p.supplierName, company.name)) return sale('your company name is the supplier');
  if (sameName(p.buyerName, company.name)) return { direction: 'purchase', issues };
  if (all.length === 0) return { direction: 'unknown', issues: [{ code: 'NO_PARTY_GSTIN', severity: 'info', message: 'No GSTIN on the bill: cannot confirm it is addressed to your company.' }] };
  issues.push({ code: 'BUYER_NOT_US', severity: 'warn', field: 'buyer', message: 'Your company has no GSTIN on file, so the buyer on the bill could not be confirmed.' });
  return { direction: sup !== '' ? 'purchase' : 'unknown', issues };
}
