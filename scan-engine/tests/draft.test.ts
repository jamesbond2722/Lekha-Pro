// path: tests/draft.test.ts
import { describe, it, expect } from 'vitest';
import type {
  ScanInvoice, ScanLine, Totals, Field, CompanyContext, LedgerRef, ItemRef,
  Party, ChargeLine, KnownInvoice, Bp,
} from '../src/core/types';
import { buildPurchaseDraft, assertBalanced } from '../src/draft/purchaseDraft';
import { checkPeriod } from '../src/draft/periodRules';
import { collectBlockers } from '../src/draft/blockers';
import { matchSupplier } from '../src/match/supplier';
import { matchItem } from '../src/match/items';

function f<T>(value: T | null, status: Field<T>['status'] = 'ok'): Field<T> {
  return { value, confidence: status === 'ok' ? 0.95 : 0.5, status };
}

function party(over: Partial<Party> = {}): Party {
  return { name: f('Acme Pvt Ltd'), gstin: f('29ABCDE1234F1Z5'), pan: f('ABCDE1234F'), stateCode: f('29'), ...over };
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

function mkTotals(over: Partial<Totals> = {}): Totals {
  return {
    taxableTotal: f(10000), cgst: f(900), sgst: f(900), igst: f(0), cess: f(0),
    roundOff: f(0), grandTotal: f(11800), amountInWords: f(11800), ...over,
  };
}

function mkInv(over: Partial<ScanInvoice> = {}): ScanInvoice {
  const base: ScanInvoice = {
    id: 'x', kind: 'tax_invoice', direction: 'purchase', pages: [1, 1],
    supplier: party(), buyer: party(), invoiceNo: f('INV-1'), invoiceDate: f('2026-04-15'),
    placeOfSupplyState: f('29'), reverseCharge: false, taxMode: 'intra', priceIncludesTax: false,
    lines: [mkLine()], charges: [], totals: mkTotals(),
    issues: [], status: 'ready_for_review',
  };
  return { ...base, ...over };
}

function company(over: Partial<CompanyContext> = {}): CompanyContext {
  return {
    name: 'Me', gstin: '29ABCDE1234F1Z5', stateCode: '29',
    fyStart: '2026-04-01', fyEnd: '2027-03-31',
    ledgers: [
      { id: 'p1', name: 'Purchase - Local', groupName: 'Purchase Accounts' },
      { id: 'c1', name: 'Input CGST 9%', groupName: 'Duties & Taxes' },
      { id: 's1', name: 'Input SGST 9%', groupName: 'Duties & Taxes' },
      { id: 'sp', name: 'Acme Pvt Ltd', groupName: 'Sundry Creditors', gstin: '29ABCDE1234F1Z5' },
    ],
    items: [{ id: 'i1', name: 'Widget A' }],
    knownInvoices: [], templates: [], today: '2026-12-09',
    ...over,
  } as CompanyContext;
}

function buildFor(inv: ScanInvoice, co: CompanyContext = company()) {
  const sm = matchSupplier(inv.supplier, co.ledgers);
  const im = inv.lines.map(l => matchItem(l, co.items));
  return buildPurchaseDraft({
    invoice: inv, company: co, supplierMatch: sm, itemMatches: im,
    attachmentHash: 'HASH', blockedBy: [],
  });
}

describe('S10 purchase draft', () => {
  it('G1 purchase voucher: Dr purchase+tax, Cr supplier, balanced', () => {
    const d = buildFor(mkInv());
    expect(d.voucherType).toBe('Purchase');
    expect(d.totalDrPaise).toBe(d.totalCrPaise);
    assertBalanced(d);
    expect(d.ledgerLines.find(l => l.side === 'Cr' && l.ledgerName === 'Acme Pvt Ltd')?.amountPaise).toBe(11800);
  });

  it('A3 credit note flips direction into Debit Note', () => {
    const d = buildFor(mkInv({ kind: 'credit_note' }));
    expect(d.voucherType).toBe('Debit Note');
    expect(d.totalDrPaise).toBe(d.totalCrPaise);
  });

  it('A6 expense receipt with no GSTIN has no input tax lines', () => {
    const inv = mkInv({
      kind: 'expense_receipt',
      supplier: party({ gstin: f(null, 'missing') }),
      totals: mkTotals({ cgst: f(0), sgst: f(0), igst: f(0), grandTotal: f(10000), amountInWords: f(10000) }),
    });
    const d = buildFor(inv);
    expect(d.voucherType).toBe('Expense');
    expect(d.ledgerLines.some(l => /Input CGST/.test(l.ledgerName))).toBe(false);
    expect(d.totalDrPaise).toBe(d.totalCrPaise);
  });

  it('B6 reverse charge omits input tax lines', () => {
    const d = buildFor(mkInv({ reverseCharge: true }));
    expect(d.ledgerLines.some(l => /Input (CGST|SGST|IGST)/.test(l.ledgerName))).toBe(false);
  });

  it('G3 round-off is included and balanced', () => {
    const d = buildFor(mkInv({
      totals: mkTotals({ roundOff: f(-51), grandTotal: f(11749) }),
    }));
    expect(d.ledgerLines.some(l => l.ledgerName === 'Round Off' && l.side === 'Cr')).toBe(true);
    assertBalanced(d);
  });

  it('G4 freight charge produces its own ledger line', () => {
    const charges: ChargeLine[] = [{ kind: 'freight', label: 'Freight', amountPaise: 50000 }];
    const d = buildFor(mkInv({
      charges,
      totals: mkTotals({ grandTotal: f(11800 + 50000) }),
    }));
    expect(d.ledgerLines.some(l => l.ledgerName === 'Freight')).toBe(true);
    assertBalanced(d);
  });

  it('G2 Dr = Cr is proven on a 100-line invoice', () => {
    const lines: ScanLine[] = [];
    for (let i = 0; i < 100; i++) {
      lines.push(mkLine({ lineNo: i + 1 }));
    }
    const inv = mkInv({
      lines,
      totals: mkTotals({ taxableTotal: f(10000 * 100), cgst: f(90000), sgst: f(90000), grandTotal: f(1180000) }),
    });
    const d = buildFor(inv);
    expect(d.totalDrPaise).toBe(d.totalCrPaise);
  });

  it('all-exempt lines produce zero tax and still balance', () => {
    const inv = mkInv({
      lines: [mkLine({ gstRateBp: f(0), cgstPaise: f(0), sgstPaise: f(0), amountPaise: f(10000) })],
      totals: mkTotals({ cgst: f(0), sgst: f(0), grandTotal: f(10000), amountInWords: f(10000) }),
    });
    const d = buildFor(inv);
    expect(d.totalDrPaise).toBe(d.totalCrPaise);
  });

  it('unbalanced totals are blocked', () => {
    const inv = mkInv({ totals: mkTotals({ grandTotal: f(99999) }) });
    const d = buildFor(inv);
    expect(d.blockedBy.some(b => b.code === 'DRAFT_UNBALANCED')).toBe(true);
  });
});

describe('S10 period rules', () => {
  const co = { fyStart: '2026-04-01', fyEnd: '2027-03-31', today: '2026-12-09', lockedBefore: '2026-04-01' };

  it('G7 locked period is a block', () => {
    const r = checkPeriod('2026-03-15', co);
    expect(r.locked).toBe(true);
    expect(r.issues.some(i => i.severity === 'block')).toBe(true);
  });

  it('G8 outside FY is a warn', () => {
    const r = checkPeriod('2025-12-01', co);
    expect(r.outsideFy).toBe(true);
    expect(r.issues.find(i => i.code === 'DATE_OUTSIDE_FY')?.severity).toBe('warn');
  });

  it('future is a warn', () => {
    const r = checkPeriod('2027-01-01', co);
    expect(r.future).toBe(true);
    expect(r.issues.find(i => i.code === 'DATE_FUTURE')?.severity).toBe('warn');
  });

  it('in-window date has no issues', () => {
    const r = checkPeriod('2026-06-15', co);
    expect(r.issues.length).toBe(0);
  });
});

describe('S10 blockers', () => {
  it('needsChoice supplier yields block', () => {
    const inv = mkInv();
    const dup = { kind: 'none' as const, issues: [] };
    const period = checkPeriod('2026-06-15', { fyStart: '2026-04-01', fyEnd: '2027-03-31', today: '2026-12-09' });
    const block = collectBlockers({
      invoice: inv,
      supplierMatch: { best: null, candidates: [], needsChoice: true, issues: [] },
      duplicate: dup,
      period,
    });
    expect(block.some(b => b.code === 'SUPPLIER_CHOICE_REQUIRED')).toBe(true);
  });

  it('duplicate + locked produce both blocks', () => {
    const inv = mkInv();
    const dup = { kind: 'exact' as const, issues: [{ code: 'DUPLICATE_INVOICE', severity: 'block' as const, message: 'x' }] };
    const period = checkPeriod('2026-03-01', { fyStart: '2026-04-01', fyEnd: '2027-03-31', today: '2026-12-09', lockedBefore: '2026-04-01' });
    const block = collectBlockers({
      invoice: inv,
      supplierMatch: { best: { ledgerId: '1', ledgerName: 'A', score: 100, reason: 'gstin' }, candidates: [], needsChoice: false, issues: [] },
      duplicate: dup,
      period,
    });
    expect(block.some(b => b.code === 'DUPLICATE_INVOICE')).toBe(true);
    expect(block.some(b => b.code === 'PERIOD_LOCKED')).toBe(true);
  });
});
