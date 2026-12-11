import { describe, expect, test } from 'vitest';
import * as S from '../../src/fixtures/specialCases.ts';
import type { SpecialBuild } from '../../src/fixtures/golden/types.ts';

const BUILDERS: [string, (seed: number) => SpecialBuild][] = [
  ['billOfSupply', S.billOfSupply], ['creditNote', S.creditNote], ['debitNote', S.debitNote],
  ['proforma', (s) => S.refusedDocument('proforma', s)], ['quotation', (s) => S.refusedDocument('quotation', s)], ['purchaseOrder', (s) => S.refusedDocument('purchase_order', s)], ['challan', (s) => S.refusedDocument('delivery_challan', s)],
  ['bankStatement', S.bankStatement], ['extraPages', S.invoiceWithExtraPages], ['blankAfter', S.invoiceWithBlank], ['blankOnly', S.blankOnly],
  ['multi2', (s) => S.multiInvoice(s, 2)], ['multi3', (s) => S.multiInvoice(s, 3)], ['ownSales', S.ownSalesInvoice],
  ['utgst', S.utgst], ['mixedRates', S.mixedRates], ['exemptLines', S.exemptLines], ['reverseCharge', S.reverseCharge], ['cess', S.cess], ['posDiffers', S.placeOfSupplyDiffers],
  ['unknownRate', S.unknownRate], ['taxedFreight', S.taxedFreight], ['discountBefore', S.discountBeforeTax], ['discountAfter', S.discountAfterTax], ['tcs', S.tcsCharge],
  ['rateOnly', S.rateOnly], ['amountsNoRate', S.amountsNoRate], ['inclusive', S.inclusiveT1], ['sez', S.sezExport], ['foreign', S.foreignCurrency],
  ['longDesc', S.longDescription], ['qtyLike', S.qtyLikeNumbers], ['hsnUnits', S.hsnAndUnits], ['missingHsn', S.missingHsn], ['fractional', S.fractionalQty], ['batchMrp', S.batchMrp],
  ['serials', S.serialLists], ['free', S.freeGoods], ['negative', S.negativeLines], ['service', S.serviceBill], ['subTotal', S.subTotalRows],
  ['C12', (s) => S.columnOrder(s, 'C12')], ['C13', (s) => S.columnOrder(s, 'C13')], ['C14', (s) => S.columnOrder(s, 'C14')], ['alias', S.itemAlias],
  ['western', S.westernGrouping], ['glued', (s) => S.currencyPrefix(s, 'glued')], ['separate', (s) => S.currencyPrefix(s, 'separate')],
  ['brackets', (s) => S.negativeStyle(s, 'brackets')], ['trailing', (s) => S.negativeStyle(s, 'trailing')], ['cr', (s) => S.negativeStyle(s, 'cr')],
  ['paiseWords', S.paiseInWords], ['ambiguousDate', S.ambiguousDate], ['invoiceNo', S.invoiceNoForm], ['decoys', S.decoyNumbers], ['kannada', S.kannadaLine],
  ['buyerNotOurs', S.buyerNotOurs], ['unregistered', S.unregisteredSupplier], ['nameVariant', S.nameVariant], ['twoLedgers', S.twoLedgersSameName],
  ['panMismatch', S.panMismatch], ['stateMismatch', S.stateMismatch], ['duplicate', S.duplicateBill], ['locked', S.lockedPeriod], ['outsideYear', S.outsideYear],
];
const sumOk = (b: SpecialBuild): boolean => b.truth.invoices.every((t) => {
  const untaxed = t.charges.filter((c) => c.taxablePaise === 0).reduce((a, c) => a + c.amountPaise, 0);
  const t0 = t.totals;
  return t0.taxableTotal + t0.cgst + t0.sgst + t0.igst + t0.cess + untaxed + t0.roundOff === t0.grandTotal
    && t.lines.reduce((a, l) => a + l.taxableValuePaise, 0) + t.charges.reduce((a, c) => a + c.taxablePaise, 0) === t0.taxableTotal;
});

describe('special-case builders', () => {
  for (const [name, make] of BUILDERS) {
    test(`${name}: 12 seeds build, are deterministic and have a sound truth`, () => {
      for (let seed = 1; seed <= 12; seed++) {
        const a = make(seed), b = make(seed);
        expect(JSON.stringify(a)).toBe(JSON.stringify(b));
        expect(a.doc.pages.length).toBeGreaterThan(0);
        expect(a.tags.length).toBeGreaterThan(0);
        expect(sumOk(a)).toBe(true);
        for (const p of a.doc.pages) for (const w of p.words) expect([w.x, w.y, w.w, w.h].every(Number.isFinite)).toBe(true);
        expect(a.acceptable.includes(a.outcome)).toBe(true);
      }
    });
  }
  test('refused documents have no invoice and name the kind', () => {
    for (const k of ['proforma', 'quotation', 'purchase_order', 'delivery_challan'] as const) {
      const b = S.refusedDocument(k, 3);
      expect(b.truth.invoices).toHaveLength(0); expect(b.truth.refusedKind).toBe(k); expect(b.outcome).toBe('refuse');
    }
  });
  test('extra pages: invoice page range and ignored pages are consistent', () => {
    const b = S.invoiceWithExtraPages(2);
    expect(b.doc.pages.map((p) => p.index)).toEqual([0, 1, 2, 3]);
    expect(b.truth.invoicePages).toEqual([[1, 1]]); expect(b.truth.ignoredPages.map((x) => x.page)).toEqual([0, 2, 3]);
  });
  test('multi invoice: n invoices, one page each', () => {
    expect(S.multiInvoice(4, 3).truth.invoices).toHaveLength(3);
    expect(S.multiInvoice(4, 2).doc.pages).toHaveLength(2);
  });
  test('cess case keeps cess in the truth, discount-after-tax has a negative charge, 200-line bill has 200 lines', () => {
    expect(S.cess(3).truth.invoices[0]!.totals.cess).toBeGreaterThan(0);
    expect(S.discountAfterTax(3).truth.invoices[0]!.charges[0]!.amountPaise).toBeLessThan(0);
    expect(S.twoHundredLines(3).truth.invoices[0]!.lines).toHaveLength(200);
  });
  test('duplicate, locked, alias and twin-ledger cases carry their context', () => {
    expect(S.duplicateBill(2).company.knownInvoices).toHaveLength(1);
    expect(S.lockedPeriod(2).company.lockedBefore).toBe('2026-12-31');
    expect(S.itemAlias(2).company.items[0]!.aliases).toHaveLength(1);
    const t = S.twoLedgersSameName(2); expect(t.company.ledgers).toHaveLength(2); expect(t.expectedMatch?.supplierLedgerId).toBe('led-right');
  });
});
