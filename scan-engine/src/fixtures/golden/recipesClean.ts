// src/fixtures/golden/recipesClean.ts
// The 60 clean cases: no damage. Order follows the plan in STATE.md.
import { buildBill } from '../fromSpec.ts';
import { asScan } from '../docOps.ts';
import * as S from '../specialCases.ts';
import { findBill, fromBill } from '../specialCommon.ts';
import type { TemplateId } from '../templates/index.ts';
import type { Recipe } from './recipe.ts';

const c = (make: Recipe['make'], x: Partial<Recipe> = {}): Recipe => ({ tier: 'clean', make, ...x });
const base = (id: TemplateId) => c((s) => fromBill(buildBill(id, s), `${id} plain bill`, []));

export const CLEAN: Recipe[] = [
  base('T1'), base('T2'), base('T3'), base('T5'), base('T6'), base('T7'), base('T8'),
  c((s) => { const g = findBill('T4', (b) => b.truth.priceIncludesTax, s); return fromBill(g, 'T4 thermal bill with GSTIN (prices include tax)', ['B15']); }),
  c((s) => { const g = findBill('T4', (b) => b.truth.kind === 'expense_receipt', s); return fromBill(g, 'T4 thermal cash bill without GSTIN', ['A6'], { flags: ['no_tax', 'no_input_tax'] }); }),
  c((s) => { const g = buildBill('T1', s); return fromBill(g, 'F2 clean scan: source ocr, high confidence', ['F2'], { doc: asScan(g.doc, s) }); }),
  c(S.billOfSupply), c(S.creditNote), c(S.debitNote), c(S.ownSalesInvoice), c((s) => S.multiInvoice(s, 2)), c(S.invoiceWithExtraPages),
  c(S.utgst), c(S.mixedRates), c(S.exemptLines), c(S.reverseCharge), c(S.cess), c(S.placeOfSupplyDiffers), c(S.unknownRate), c(S.taxedFreight),
  c(S.discountBeforeTax), c(S.discountAfterTax), c(S.tcsCharge), c(S.rateOnly), c(S.amountsNoRate),
  c(S.longDescription), c(S.qtyLikeNumbers), c(S.hsnAndUnits), c(S.missingHsn), c(S.fractionalQty), c(S.batchMrp), c(S.serialLists), c(S.freeGoods), c(S.negativeLines),
  c(S.serviceBill), c(S.subTotalRows), c((s) => S.columnOrder(s, 'C12')), c((s) => S.columnOrder(s, 'C13')), c((s) => S.columnOrder(s, 'C14')), c(S.twoHundredLines), c(S.itemAlias),
  c(S.westernGrouping), c((s) => S.currencyPrefix(s, 'glued')), c((s) => S.negativeStyle(s, 'brackets')), c(S.paiseInWords), c(S.ambiguousDate), c(S.invoiceNoForm), c(S.decoyNumbers), c(S.kannadaLine),
  c(S.buyerNotOurs), c(S.unregisteredSupplier), c(S.nameVariant), c(S.twoLedgersSameName), c(S.panMismatch), c(S.stateMismatch), c(S.duplicateBill),
];
