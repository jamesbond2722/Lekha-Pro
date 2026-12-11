// src/fixtures/specialE.ts
// Coverage groups E and G (parties and context): buyer not ours, name variants, two ledgers with one name, PAN and state mismatch, duplicate, locked period, date outside the year.
import type { LedgerRef } from '../core/types.ts';
import { buildBill } from './fromSpec.ts';
import { addFootnote } from './docOps.ts';
import { cityByName, fromBill, ledgerFor, partyIn, rngFor, withCompany } from './specialCommon.ts';
import type { SpecialBuild } from './golden/types.ts';

export function buyerNotOurs(seed: number): SpecialBuild {
  const g = buildBill('T1', seed), other = partyIn(rngFor(seed, 'other'), cityByName('Jaipur'));
  const b = fromBill(g, 'E2 the bill is made out to another company', ['E2']);
  return { ...b, company: withCompany(b.company, { name: other.name, ...(other.gstin ? { gstin: other.gstin } : {}), stateCode: '08' }), flags: ['buyer_not_ours'], outcome: 'needs_attention', acceptable: ['needs_attention', 'blocked'], note: 'Buyer GSTIN is not our GSTIN.' };
}
export function unregisteredSupplier(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { wishes: { kind: 'bill_of_supply', taxMode: 'none', withSupplierGstin: false } });
  return fromBill(g, 'E4 supplier without GSTIN', ['E4'], { flags: ['supplier_unregistered', 'no_tax', 'no_input_tax'], note: 'No input tax can be claimed.' });
}
export function nameVariant(seed: number): SpecialBuild {
  const base = `Kaveri Traders ${seed}`;
  const g = buildBill('T1', seed, { spec: (s) => ({ ...s, supplier: { ...s.supplier, name: `M/s ${base} Pvt Ltd` } }) });
  const b = fromBill(g, 'E5 ledger says Private Limited, bill says M/s ... Pvt Ltd', ['E5']);
  const led: LedgerRef = { id: 'led-sup', name: `${base} Private Limited`, groupName: 'Sundry Creditors' };
  return { ...b, company: withCompany(b.company, { ledgers: [led] }), flags: ['name_variant_match'], expectedMatch: { supplierLedgerId: 'led-sup' }, note: 'No GSTIN on the ledger. Match by name only.' };
}
export function twoLedgersSameName(seed: number): SpecialBuild {
  const g = buildBill('T1', seed), b = fromBill(g, 'E6 two ledgers with the same name, GSTIN tells them apart', ['E6']);
  const other = partyIn(rngFor(seed, 'twin'), cityByName('Chennai'));
  const a = ledgerFor(g.truth.supplier, 'led-right'), c = ledgerFor({ ...other, name: g.truth.supplier.name }, 'led-twin');
  return { ...b, company: withCompany(b.company, { ledgers: [c, a] }), flags: ['match_by_gstin'], expectedMatch: { supplierLedgerId: 'led-right' }, note: 'The ledger with the printed GSTIN is the right one.' };
}
export function panMismatch(seed: number): SpecialBuild {
  const g = buildBill('T1', seed), f = addFootnote(g.doc, 0, 'PAN: ZZZZZ9999Z');
  return fromBill(g, 'E7 printed PAN differs from the PAN inside the GSTIN', ['E7'], { doc: f.doc, flags: ['pan_mismatch'], outcome: 'needs_attention', acceptable: ['needs_attention'], note: 'Printed PAN is wrong or the GSTIN is.' });
}
export function stateMismatch(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { spec: (s) => ({ ...s, supplier: { ...s.supplier, address: [s.supplier.address[0] as string, 'Chennai - 600001'] } }) });
  return fromBill(g, 'E8 supplier address in Chennai, GSTIN of another state', ['E8'], { flags: ['state_mismatch'], outcome: 'needs_attention', acceptable: ['needs_attention', 'ready'], note: 'Address state and GSTIN state code disagree.' });
}
export function duplicateBill(seed: number): SpecialBuild {
  const g = buildBill('T1', seed), b = fromBill(g, 'G6 the same bill was entered before', ['G6']), t = g.truth;
  const known = { ...(t.supplier.gstin ? { supplierGstin: t.supplier.gstin } : {}), invoiceNo: t.invoiceNo, date: t.invoiceDate, totalPaise: t.totals.grandTotal, voucherId: 'v-1001' };
  return { ...b, company: withCompany(b.company, { knownInvoices: [known] }), flags: ['duplicate'], outcome: 'blocked', acceptable: ['blocked', 'needs_attention'], note: 'Same supplier, number, date and total exist already.' };
}
export function lockedPeriod(seed: number): SpecialBuild {
  const g = buildBill('T1', seed), b = fromBill(g, 'G7 books are locked up to a date after the invoice date', ['G7']);
  return { ...b, company: withCompany(b.company, { lockedBefore: '2026-12-31' }), flags: ['period_locked'], outcome: 'blocked', acceptable: ['blocked'], note: 'No voucher can be made in a locked period.' };
}
export function outsideYear(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { spec: (s) => ({ ...s, invoiceDate: '2025-12-15' }) });
  return fromBill(g, 'G8 invoice date before the financial year', ['G8'], { flags: ['outside_fy'], outcome: 'needs_attention', acceptable: ['needs_attention', 'blocked'], note: 'Date 15-12-2025 is outside 2026-27.' });
}
