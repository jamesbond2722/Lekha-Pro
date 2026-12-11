import { describe, expect, test } from 'vitest';
import { extractParties } from '../../src/extract/parties.ts';
import { segmentPage } from '../../src/layout/zones.ts';
import type { CompanyContext } from '../../src/core/types.ts';
import { G1, G2, OURS, gstin, mkPage, type Row } from './mini.ts';

const company = (g?: string): CompanyContext => ({ name: 'Our Co', gstin: g, stateCode: '29', fyStart: '2026-04-01', fyEnd: '2027-03-31', ledgers: [], items: [], knownInvoices: [], templates: [], today: '2026-12-09' });
const TABLE: Row[] = [[40, 300, 'S.No Description HSN Qty Rate Amount'], [40, 316, '1 Cement 2523 10 300.00 3000.00'], [40, 332, '2 Sand 2505 5 100.00 500.00'], [40, 348, 'Total 3500.00']];
const run = (rows: Row[], c: CompanyContext | null = company(OURS)) => extractParties(segmentPage(mkPage([...rows, ...TABLE])), c);
const SUP: Row[] = [[40, 30, 'TAX INVOICE', 12], [40, 50, 'RAMESH TRADERS PVT LTD', 14], [40, 68, 'No. 5, Main Road'], [40, 82, 'Pune - 411001'], [40, 96, 'GSTIN: ' + G1], [350, 50, 'Invoice No : 77'], [350, 64, 'Date : 10-10-2026']];
const BUY: Row[] = [[40, 130, 'Bill To:'], [40, 144, 'Our Co'], [40, 158, 'MG Road, Bengaluru'], [40, 172, 'GSTIN: ' + OURS], [40, 186, 'State: Karnataka, Code: 29']];

describe('parties', () => {
  test('supplier from the header, buyer from Bill To, consignee kept apart (E3)', () => {
    const ship: Row[] = [[320, 130, 'Ship To:'], [320, 144, 'Other Godown'], [320, 158, 'Mysuru'], [320, 172, 'GSTIN: ' + G2]];
    const r = run([...SUP, ...BUY, ...ship]);
    expect(r.supplier.name.value).toBe('RAMESH TRADERS PVT LTD');
    expect(r.supplier.gstin.value).toBe(G1);
    expect(r.buyer.name.value).toBe('Our Co');
    expect(r.buyer.gstin.value).toBe(OURS);
    expect(r.buyer.stateCode.value).toBe('29');
    expect(r.consignee?.name.value).toBe('Other Godown');
    expect(r.consignee?.gstin.value).toBe(G2);
    expect(r.issues.filter((i) => i.severity === 'block')).toEqual([]);
  });
  test('E1 purchase: no warning when the buyer is us', () => {
    const r = run([...SUP, ...BUY]);
    expect(r.issues.some((i) => i.code === 'SUPPLIER_IS_US' || i.code === 'BUYER_NOT_US')).toBe(false);
    expect(r.ourGstinSeen).toBe(true);
  });
  test('E1 our GSTIN as supplier: SUPPLIER_IS_US', () => {
    const r = run([[40, 50, 'OUR CO', 14], [40, 68, 'GSTIN: ' + OURS], ...BUY.map((x) => x).slice(0, 0), [40, 130, 'Bill To:'], [40, 144, 'Someone Else'], [40, 158, 'GSTIN: ' + G2]]);
    expect(r.issues.some((i) => i.code === 'SUPPLIER_IS_US')).toBe(true);
  });
  test('E2 our GSTIN nowhere: BUYER_NOT_US', () => {
    const r = run([...SUP, [40, 130, 'Bill To:'], [40, 144, 'Someone Else'], [40, 158, 'GSTIN: ' + G2]]);
    expect(r.issues.some((i) => i.code === 'BUYER_NOT_US')).toBe(true);
  });
  test('E1 no Bill To block but our GSTIN is on the page: it is the buyer', () => {
    const r = run([...SUP, [40, 120, 'Customer GSTIN ' + OURS]]);
    expect(r.buyer.gstin.value).toBe(OURS);
  });
  test('E4 supplier without GSTIN: missing + SUPPLIER_UNREGISTERED', () => {
    const r = run([[40, 50, 'SMALL SHOP', 14], [40, 68, 'Market Road'], ...BUY]);
    expect(r.supplier.gstin.status).toBe('missing');
    expect(r.issues.some((i) => i.code === 'SUPPLIER_UNREGISTERED')).toBe(true);
    expect(r.supplier.name.value).toBe('SMALL SHOP');
  });
  test('E5 a GSTIN misread (O for 0, S for 5) is repaired and marked', () => {
    const raw = G1.slice(0, 7) + 'I' + G1.slice(8);
    const r = run([[40, 50, 'SHOP', 14], [40, 68, 'GSTIN: ' + raw], ...BUY]);
    expect(r.supplier.gstin.status).toBe('repaired');
    expect(r.supplier.gstin.value).toBe(G1);
    expect(r.supplier.gstin.raw).toBe(raw);
    expect(r.issues.some((i) => i.code === 'SUPPLIER_GSTIN_REPAIRED')).toBe(true);
  });
  test('E6 a wrong check character is never accepted as ok', () => {
    const wrong = G1.slice(0, 14) + (G1[14] === 'A' ? 'B' : 'A');
    const r = run([[40, 50, 'SHOP', 14], [40, 68, 'GSTIN: ' + wrong], ...BUY]);
    expect(r.supplier.gstin.value).toBeNull(); expect(r.supplier.gstin.status).toBe('low');
    expect(r.supplier.gstin.raw).toBe(wrong);
    expect(r.issues.some((i) => i.code === 'SUPPLIER_GSTIN_INVALID')).toBe(true);
  });
  test('E7 PAN that is not the PAN inside the GSTIN: conflict; matching PAN: ok', () => {
    const c = run([[40, 50, 'SHOP', 14], [40, 68, 'GSTIN: ' + G1 + ' PAN: ZZZZZ9999Z'], ...BUY]);
    expect(c.supplier.pan.status).toBe('conflict'); expect(c.issues.some((i) => i.code === 'PAN_GSTIN_MISMATCH')).toBe(true);
    const ok = run([[40, 50, 'SHOP', 14], [40, 68, 'GSTIN: ' + G1], [40, 82, 'PAN: ' + G1.slice(2, 12)], ...BUY]);
    expect(ok.supplier.pan.value).toBe(G1.slice(2, 12));
  });
  test('E8 state code against state name: agree, and disagree', () => {
    const buyOk = run([...SUP, ...BUY]);
    expect(buyOk.buyer.stateCode.value).toBe('29'); expect(buyOk.buyer.stateCode.confidence).toBeGreaterThan(0.9);
    const bad = run([...SUP, [40, 130, 'Bill To:'], [40, 144, 'Our Co'], [40, 158, 'GSTIN: ' + OURS], [40, 172, 'State: Kerala, Code: 32']]);
    expect(bad.buyer.stateCode.status).toBe('conflict'); expect(bad.buyer.stateCode.value).toBeNull();
    expect(bad.issues.some((i) => i.code === 'STATE_CODE_MISMATCH')).toBe(true);
  });
  test('supplier name wrapped over two lines of the same size is one name', () => {
    const r = run([[40, 50, 'LAKSHMI ENGINEERING WORKS', 14], [40, 67, 'PRIVATE LIMITED', 14], [40, 84, 'No. 244, Station Road'], [40, 98, 'GSTIN: ' + G1], ...BUY]);
    expect(r.supplier.name.value).toBe('LAKSHMI ENGINEERING WORKS PRIVATE LIMITED');
    expect(r.supplier.address?.value).toContain('Station Road');
  });
  test('invoice number and date lines never leak into the supplier block', () => {
    const r = run([...SUP, ...BUY]);
    expect(r.supplier.address?.value ?? '').not.toContain('Invoice');
    expect(r.supplier.address?.value ?? '').not.toContain('10-10-2026');
  });
  test('explicit Supplier / Sold By block wins over the header', () => {
    const r = run([[40, 30, 'TAX INVOICE', 12], [40, 50, 'Sold By:'], [40, 64, 'REAL SELLER LLP'], [40, 78, 'GSTIN: ' + G1], ...BUY]);
    expect(r.supplier.name.value).toBe('REAL SELLER LLP');
  });
  test('empty page and no company do not crash', () => {
    const r = extractParties(segmentPage(mkPage([])), null);
    expect(r.supplier.name.status).toBe('missing'); expect(r.buyer.name.status).toBe('missing'); expect(r.consignee).toBeNull();
    expect(r.issues.some((i) => i.code === 'SUPPLIER_NAME_MISSING')).toBe(true);
  });
  test('GSTIN label with a space-split value', () => {
    const half = G1.slice(0, 8) + ' ' + G1.slice(8);
    const r = run([[40, 50, 'SHOP', 14], [40, 68, 'GSTIN: ' + half], ...BUY]);
    expect(r.supplier.gstin.value).toBe(G1);
  });
  test('Gstin helper values are valid', () => { expect(gstin('27', 'AAAPA1234A')).toBe(G1); });
});
