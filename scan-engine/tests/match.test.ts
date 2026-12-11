// path: tests/match.test.ts
import { describe, it, expect } from 'vitest';
import type { LedgerRef, Party, ScanLine, ItemRef, Field, KnownInvoice, SupplierTemplate } from '../src/core/types';
import { matchSupplier } from '../src/match/supplier';
import { matchItem, normalizeUnit } from '../src/match/items';
import { findDuplicate, normalizeInvoiceNo } from '../src/match/duplicates';
import { learnFromCorrection, forget } from '../src/match/templates';
import { suggestPurchaseLedger } from '../src/match/ledgers';

function f<T>(value: T | null, status: Field<T>['status'] = 'ok'): Field<T> {
  return { value, confidence: status === 'ok' ? 0.95 : 0.5, status };
}

function party(over: Partial<Party> = {}): Party {
  return {
    name: f('Acme Pvt Ltd'), gstin: f('27AAPFU0939F1ZV'), pan: f('AAPFU0939F'), stateCode: f('27'),
    ...over,
  };
}

function ledger(id: string, name: string, gstin?: string, stateCode?: string): LedgerRef {
  return { id, name, groupName: 'Sundry Creditors', gstin, stateCode };
}

function mkLine(over: Partial<ScanLine> = {}): ScanLine {
  const base: ScanLine = {
    lineNo: 1, description: f('Widget A'), hsn: f('1001'),
    qtyMilli: f(1000), unit: f('NOS'), ratePaise: f(10000), discountPaise: f(0),
    taxableValuePaise: f(10000), gstRateBp: f(1800),
    cgstPaise: f(900), sgstPaise: f(900), igstPaise: f(0), cessPaise: f(0),
    amountPaise: f(11800),
  };
  return { ...base, ...over };
}

describe('S9 supplier matching', () => {
  it('E5 matches by exact GSTIN', () => {
    const r = matchSupplier(party(), [ledger('1', 'Whatever', '27AAPFU0939F1ZV', '27')]);
    expect(r.best?.reason).toBe('gstin');
    expect(r.needsChoice).toBe(false);
  });

  it('E6 same name different GSTIN returns needsChoice', () => {
    const r = matchSupplier(
      party({ gstin: f(null, 'missing'), name: f('Ram Traders') }),
      [ledger('1', 'Ram Traders', '29ZZZZZ1111Z1Z1', '29'), ledger('2', 'Ram Traders', '29YYYYY2222Z1Z2', '29')],
    );
    expect(r.needsChoice).toBe(true);
    expect(r.issues.some(i => i.code === 'SUPPLIER_AMBIGUOUS')).toBe(true);
  });

  it('G9 supplier not found suggests create-new', () => {
    const r = matchSupplier(party({ gstin: f(null, 'missing'), name: f('Totally New Co') }), []);
    expect(r.best).toBe(null);
    expect(r.createNew?.groupName).toBe('Sundry Creditors');
  });

  it('name + state match when GSTIN absent', () => {
    const r = matchSupplier(
      party({ gstin: f(null, 'missing'), name: f('Acme Pvt Ltd'), stateCode: f('29') }),
      [ledger('1', 'Acme Private Limited', undefined, '29')],
    );
    expect(r.best?.ledgerId).toBe('1');
  });
});

describe('S9 item matching', () => {
  function item(id: string, name: string, hsn?: string): ItemRef {
    return { id, name, hsn };
  }

  it('C16 exact name beats fuzzy', () => {
    const r = matchItem(mkLine({ description: f('Widget A') }), [item('1', 'Widget A'), item('2', 'Widget AB')]);
    expect(r.best?.itemId).toBe('1');
  });

  it('C16 ambiguous returns needsChoice', () => {
    const r = matchItem(mkLine({ description: f('Widget') }), [item('1', 'Widget A'), item('2', 'Widget B')]);
    expect(r.needsChoice || !r.best).toBe(true);
  });

  it('normalizeUnit maps pcs and nos', () => {
    expect(normalizeUnit('Pcs.')).toBe('PCS');
    expect(normalizeUnit('Nos')).toBe('NOS');
  });

  it('supplier alias is honoured', () => {
    const tpl: SupplierTemplate = { supplierKey: 'S', itemAliases: { 'Widget A': 'Widget Alpha' }, lastUsed: '2026-01-01' };
    const r = matchItem(mkLine({ description: f('Widget A') }), [item('1', 'Widget Alpha')], tpl);
    expect(r.best?.reason).toBe('alias');
  });
});

describe('S9 duplicates', () => {
  it('G6 exact duplicate detected', () => {
    const known: KnownInvoice[] = [{
      supplierGstin: '27AAPFU0939F1ZV', invoiceNo: 'INV-001', date: '2026-04-10',
      totalPaise: 11800, voucherId: 'V1',
    }];
    const r = findDuplicate(
      { invoiceNo: f('INV-001'), invoiceDate: f('2026-04-10'), totals: { grandTotal: f(11800) } as any, supplier: party() },
      known,
    );
    expect(r.kind).toBe('exact');
    expect(r.issues[0].severity).toBe('block');
  });

  it('file hash duplicate detected', () => {
    const known: KnownInvoice[] = [{
      supplierGstin: '29ABCDE1234F1Z5', invoiceNo: 'X', date: '2026-04-10',
      totalPaise: 11800, fileHash: 'HASH123',
    }];
    const r = findDuplicate(
      { invoiceNo: f('OTHER'), invoiceDate: f('2026-04-12'), totals: { grandTotal: f(11800) } as any, supplier: party() },
      known, 'HASH123',
    );
    expect(r.kind).toBe('file_hash');
  });

  it('normalizeInvoiceNo collapses spaces/slashes and leading zeros', () => {
    expect(normalizeInvoiceNo('INV/24-25/0456')).toBe('INV24250456');
    expect(normalizeInvoiceNo(' 45 ')).toBe('45');
    expect(normalizeInvoiceNo('0045')).toBe('45');
  });
});

describe('S9 templates', () => {
  it('learnFromCorrection accumulates label fixes', () => {
    const t1 = learnFromCorrection(undefined, 'S', {}, { labelFixes: { 'Inv No': 'invoiceNo' } }, '2026-04-01');
    const t2 = learnFromCorrection(t1, 'S', {}, { labelFixes: { 'Bill No': 'invoiceNo' } }, '2026-04-02');
    expect(t2.labelFixes!['Inv No']).toBe('invoiceNo');
    expect(t2.labelFixes!['Bill No']).toBe('invoiceNo');
    expect(t2.lastUsed).toBe('2026-04-02');
  });

  it('forget clears a chosen section', () => {
    const t = learnFromCorrection(undefined, 'S', {}, { labelFixes: { A: 'B' } }, '2026-04-01');
    const cleared = forget(t, ['labelFixes']);
    expect(cleared.labelFixes).toEqual({});
  });
});

describe('S9 ledger suggestions', () => {
  it('suggests purchase ledger and rate-wise tax ledgers', () => {
    const ledgers: LedgerRef[] = [
      { id: 'p1', name: 'Purchase - Local', groupName: 'Purchase Accounts' },
      { id: 't1', name: 'Input CGST 9%', groupName: 'Duties & Taxes' },
      { id: 't2', name: 'Input SGST 9%', groupName: 'Duties & Taxes' },
    ];
    const r = suggestPurchaseLedger(mkLine(), { ledgers });
    expect(r.stockOrPurchase?.side).toBe('Dr');
    expect(r.inputTax.length).toBeGreaterThanOrEqual(2);
  });

  it('G9 no purchase ledger yields warn', () => {
    const r = suggestPurchaseLedger(mkLine(), { ledgers: [] });
    expect(r.issues.some(i => i.code === 'NO_PURCHASE_LEDGER')).toBe(true);
  });
});
