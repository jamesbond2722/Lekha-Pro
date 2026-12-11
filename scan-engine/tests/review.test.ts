// path: tests/review.test.ts
import { describe, it, expect } from 'vitest';
import type { ScanInvoice, ScanLine, Totals, Field, PurchaseVoucherDraft, Issue } from '../src/core/types';
import { buildReviewModel, markConfirmed, nextUnconfirmed, applyEdit } from '../src/review/reviewModel';

function f<T>(value: T | null, status: Field<T>['status'] = 'ok'): Field<T> {
  return { value, confidence: status === 'ok' ? 0.95 : 0.5, status };
}

function mkLine(over: Partial<ScanLine> = {}): ScanLine {
  const base: ScanLine = {
    lineNo: 1, description: f('Widget'), hsn: f('1001'),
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
    id: 'inv', kind: 'tax_invoice', direction: 'purchase', pages: [1, 1],
    supplier: { name: f('A'), gstin: f('29ABCDE1234F1Z5'), pan: f('ABCDE1234F'), stateCode: f('29') },
    buyer: { name: f('B'), gstin: f('29ABCDE1234F1Z5'), pan: f('ABCDE1234F'), stateCode: f('29') },
    invoiceNo: f('INV-1'), invoiceDate: f('2026-04-15'),
    placeOfSupplyState: f('29'), reverseCharge: false, taxMode: 'intra', priceIncludesTax: false,
    lines: [mkLine()], charges: [], totals: mkTotals(),
    issues: [], status: 'ready_for_review',
  };
  return { ...base, ...over };
}

function mkDraft(blockers: Issue[] = []): PurchaseVoucherDraft {
  return {
    voucherType: 'Purchase', date: '2026-04-15',
    supplierName: 'A', supplierInvoiceNo: 'INV-1', narration: 'x',
    stockLines: [], ledgerLines: [],
    totalDrPaise: 11800, totalCrPaise: 11800,
    attachmentHash: 'H', blockedBy: blockers,
  };
}

describe('S13 review model', () => {
  it('orders items block first', () => {
    const inv = mkInv({
      totals: mkTotals({ grandTotal: f(null, 'missing'), cgst: f(900, 'low') }),
      issues: [{ code: 'X', severity: 'block', message: 'bad' }],
    });
    const model = buildReviewModel(inv, mkDraft());
    const first = model.items[0];
    expect(first.priority).toBe('block');
    expect(model.blockCount).toBeGreaterThan(0);
    expect(model.canConfirmAndPost).toBe(false);
  });

  it('canConfirmAndPost false when draft has block', () => {
    const model = buildReviewModel(mkInv(), mkDraft([{ code: 'DRAFT_UNBALANCED', severity: 'block', message: 'bad' }]));
    expect(model.canConfirmAndPost).toBe(false);
  });

  it('all fields confirmed unlocks canConfirmAndPost', () => {
    let model = buildReviewModel(mkInv({ totals: mkTotals({ grandTotal: f(11800, 'low') }) }), mkDraft());
    expect(model.canConfirmAndPost).toBe(false);
    while (true) {
      const nextId = nextUnconfirmed(model);
      if (!nextId) break;
      model = markConfirmed(model, nextId);
    }
    expect(model.canConfirmAndPost).toBe(true);
  });

  it('applyEdit updates totals grand total', () => {
    const inv = mkInv();
    const next = applyEdit(inv, 'totals:grandTotal', 99900);
    expect(next.totals.grandTotal.value).toBe(99900);
  });

  it('editing a line recomputes to integer paise only when value provided', () => {
    const inv = mkInv();
    const next = applyEdit(inv, 'line1.amountPaise', 12345);
    expect(next.lines[0].amountPaise.value).toBe(12345);
  });

  it('keyboard order excludes info items', () => {
    const inv = mkInv({ issues: [{ code: 'X', severity: 'info', message: 'note' }] });
    const model = buildReviewModel(inv, mkDraft());
    const infoIds = model.items.filter(i => i.priority === 'info').map(i => i.id);
    for (const id of infoIds) expect(model.keyboardOrder).not.toContain(id);
  });

  it('grand total view shows both digits and words', () => {
    const model = buildReviewModel(mkInv(), mkDraft());
    expect(model.totalsView.grandTotalDigits).toMatch(/\d/);
    expect(model.totalsView.grandTotalWords.length).toBeGreaterThan(0);
  });
});
