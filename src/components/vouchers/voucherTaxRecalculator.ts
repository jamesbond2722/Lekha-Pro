import { VoucherType, VoucherEntry, StockEntry, Ledger, VoucherCharge } from '../../types';
import { generateId } from '../../utils/formatters';
import { sortEntriesDebitFirst } from './voucherGridHelpers';
import { calculateGst } from '../../services/accounting';
import { computeVoucherDiscountAndTotals } from './tradeDiscountEngine';

export type RoundOffMethod = 'nearest' | 'up' | 'down' | 'none';

export function computeRoundOffPaise(amountPaise: number, method: RoundOffMethod): number {
  if (method === 'none' || amountPaise === 0) return 0;
  const rem = Math.abs(amountPaise) % 100;
  if (rem === 0) return 0;
  if (method === 'nearest') return rem >= 50 ? 100 - rem : -rem;
  if (method === 'up') return 100 - rem;
  return -rem;
}

export interface RecalculatedStockResult {
  entries: VoucherEntry[];
  roundOffPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  chargesTotalPaise: number;
}

export function buildChargeGstSplit(charges: VoucherCharge[], isInterState: boolean) {
  let cgst = 0;
  let sgst = 0;
  let igst = 0;
  let total = 0;

  for (const c of charges) {
    if (!c.amountPaise) continue;
    total += c.amountPaise;
    if (c.taxableFlag && c.gstRateBp) {
      const absTax = calculateGst(Math.abs(c.amountPaise), c.gstRateBp / 100, isInterState);
      const sign = c.amountPaise >= 0 ? 1 : -1;
      cgst += sign * absTax.cgstPaise;
      sgst += sign * absTax.sgstPaise;
      igst += sign * absTax.igstPaise;
    }
  }
  return { cgst, sgst, igst, total };
}

export function recalculateStockVoucherEntries(
  activeType: VoucherType,
  stockEntries: StockEntry[],
  partyLedgerId: string,
  isInterState: boolean,
  ledgers: Ledger[],
  charges: VoucherCharge[] = [],
  roundOffMethod: RoundOffMethod = 'none',
  roundOffLedgerId = '',
  isReverseCharge = false,
  tdsDeduction?: { tdsPaise: number; sectionCode: string },
  salesLedgerId?: string
): RecalculatedStockResult | null {
  const supported = ['Sales', 'Purchase', 'Credit Note', 'Debit Note'];
  const hasValidCharges = charges.some((c) => Boolean(c.ledgerId) && c.amountPaise !== 0);
  if (!supported.includes(activeType) || (stockEntries.length === 0 && !hasValidCharges)) return null;

  // Separate pre-tax bill trade discounts (reduce GST pro-rata) from normal charges & post-tax cash discounts
  const preTaxBillDiscounts = charges.filter((c) => c.discountMode === 'pre_tax_trade' && (c.amountPaise || 0) !== 0);
  const nonPreTaxCharges = charges.filter((c) => c.discountMode !== 'pre_tax_trade');
  const billTradeDiscPaise = preTaxBillDiscounts.reduce((s, c) => s + Math.abs(c.amountPaise || 0), 0);

  let subtotalPaise = 0;
  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;

  if (billTradeDiscPaise > 0 && stockEntries.length > 0) {
    const breakdown = computeVoucherDiscountAndTotals({
      voucherSide: activeType === 'Purchase' || activeType === 'Debit Note' ? 'purchase' : 'sales',
      isInterstate: isInterState,
      lines: stockEntries.map((se, i) => ({
        lineId: se.id || String(i),
        grossAmountPaise: se.amountPaise || 0,
        gstRatePercent: se.gstRatePercent || 0,
      })),
      billTradeDiscountPaise: billTradeDiscPaise,
    });
    subtotalPaise = breakdown.taxableTotalPaise;
    cgstPaise = breakdown.cgstTotalPaise;
    sgstPaise = breakdown.sgstTotalPaise;
    igstPaise = breakdown.igstTotalPaise;
  } else {
    for (const se of stockEntries) {
      subtotalPaise += se.amountPaise;
      cgstPaise += se.cgstPaise;
      sgstPaise += se.sgstPaise;
      igstPaise += se.igstPaise;
    }
  }

  const chgSplit = buildChargeGstSplit(nonPreTaxCharges, isInterState);
  cgstPaise = Math.max(0, cgstPaise + chgSplit.cgst);
  sgstPaise = Math.max(0, sgstPaise + chgSplit.sgst);
  igstPaise = Math.max(0, igstPaise + chgSplit.igst);

  const isPurchaseRcm = activeType === 'Purchase' && isReverseCharge;
  const taxPayableToParty = isPurchaseRcm ? 0 : cgstPaise + sgstPaise + igstPaise;
  const preRoundGrandTotal = subtotalPaise + chgSplit.total + taxPayableToParty;
  const roundLedger =
    ledgers.find((l) => l.id === roundOffLedgerId) ||
    ledgers.find((l) => /round[\s_-]*off/i.test(l.name));

  const rawRoundOff = roundLedger ? computeRoundOffPaise(preRoundGrandTotal, roundOffMethod) : 0;
  const grandTotalPaise = Math.max(0, preRoundGrandTotal + rawRoundOff);

  const party = ledgers.find((l) => l.id === partyLedgerId);
  const partyName = party?.name || 'Party A/c';
  const isOutputTax = ['Sales', 'Credit Note', 'Sales Order', 'Delivery Note', 'Quotation', 'Proforma Invoice'].includes(activeType);
  const pickTaxLedger = (kind: 'IGST' | 'CGST' | 'SGST') => {
    const kindRe = kind === 'IGST' ? /\bigst\b|integrated[\s_-]*tax/i : kind === 'CGST' ? /\bcgst\b|central[\s_-]*tax/i : /\bsgst\b|\butgst\b|state[\s_-]*tax/i;
    const matches = ledgers.filter((l) => kindRe.test(l.name));
    const dirPreferred = matches.find((l) => (isOutputTax ? /\boutput\b/i.test(l.name) : /\binput\b/i.test(l.name)));
    const nonOpposite = matches.find((l) => (isOutputTax ? !/\binput\b/i.test(l.name) : !/\boutput\b/i.test(l.name)));
    const sysId = kind === 'IGST' ? 'led_igst' : kind === 'CGST' ? 'led_cgst' : 'led_sgst';
    return dirPreferred || nonOpposite || ledgers.find((l) => l.id === sysId) || matches[0] || ledgers.find((l) => l.isTaxLedger) || ledgers[0];
  };
  const igstLedger = pickTaxLedger('IGST');
  const cgstLedger = pickTaxLedger('CGST');
  const sgstLedger = pickTaxLedger('SGST');
  const rcmPayableLedger = ledgers.find((l) => /rcm|reverse[\s_-]*charge/i.test(l.name));

  const isPartyDebit = activeType === 'Sales' || activeType === 'Debit Note';
  const baseSide: 'Dr' | 'Cr' = isPartyDebit ? 'Cr' : 'Dr';
  const partySide: 'Dr' | 'Cr' = isPartyDebit ? 'Dr' : 'Cr';

  const explicitSalesLedger = salesLedgerId ? ledgers.find((l) => l.id === salesLedgerId) : undefined;
  const baseLedger =
    explicitSalesLedger ||
    (activeType === 'Sales' || activeType === 'Credit Note'
      ? ledgers.find((l) => l.groupId === 'grp_sales_accounts') || ledgers[0]
      : ledgers.find((l) => l.groupId === 'grp_purchase_accounts') || ledgers[0]);

  const baseLabel =
    explicitSalesLedger
      ? explicitSalesLedger.name
      : activeType === 'Credit Note'
        ? 'Sales Return A/c'
        : activeType === 'Debit Note'
          ? 'Purchase Return A/c'
          : baseLedger?.name || (activeType === 'Sales' ? 'Sales A/c' : 'Purchase A/c');

  const applyTdsPaise =
    activeType === 'Purchase' && tdsDeduction?.tdsPaise && tdsDeduction.tdsPaise > 0 && tdsDeduction.tdsPaise < grandTotalPaise
      ? Math.round(tdsDeduction.tdsPaise)
      : 0;
  const partyAmountPaise = grandTotalPaise - applyTdsPaise;
  const tdsLedger =
    applyTdsPaise > 0
      ? ledgers.find((l) => /tds.*payable/i.test(l.name)) ||
        ledgers.find((l) => l.name.toLowerCase().includes('tds')) ||
        ledgers[0]
      : undefined;

  const entries: VoucherEntry[] = [
    { id: generateId('ve'), ledgerId: partyLedgerId, ledgerName: partyName, type: partySide, amountPaise: partyAmountPaise }
  ];
  if (subtotalPaise > 0) {
    entries.push({ id: generateId('ve'), ledgerId: baseLedger.id, ledgerName: baseLabel, type: baseSide, amountPaise: subtotalPaise });
  }

  if (applyTdsPaise > 0 && tdsLedger) {
    entries.push({
      id: generateId('ve'),
      ledgerId: tdsLedger.id,
      ledgerName: tdsLedger.name,
      type: 'Cr',
      amountPaise: applyTdsPaise,
      narration: `TDS u/s ${tdsDeduction!.sectionCode}`
    });
  }

  for (const chg of nonPreTaxCharges) {
    if (!chg.amountPaise || !chg.ledgerId) continue;
    const chgLed = ledgers.find((l) => l.id === chg.ledgerId);
    const chgSide: 'Dr' | 'Cr' = chg.amountPaise > 0 ? baseSide : partySide;
    entries.push({
      id: generateId('ve'),
      ledgerId: chg.ledgerId,
      ledgerName: chgLed?.name || chg.ledgerName || 'Additional Charge',
      type: chgSide,
      amountPaise: Math.abs(chg.amountPaise)
    });
  }

  if (isInterState && igstPaise > 0) {
    entries.push({ id: generateId('ve'), ledgerId: igstLedger.id, ledgerName: igstLedger.name, type: baseSide, amountPaise: igstPaise });
    if (isPurchaseRcm) {
      entries.push({
        id: generateId('ve'),
        ledgerId: (rcmPayableLedger || igstLedger).id,
        ledgerName: rcmPayableLedger ? rcmPayableLedger.name : `${igstLedger.name} (RCM Payable)`,
        type: 'Cr',
        amountPaise: igstPaise,
        narration: 'RCM Liability Sec 9(3)/9(4)'
      });
    }
  } else {
    if (cgstPaise > 0) {
      entries.push({ id: generateId('ve'), ledgerId: cgstLedger.id, ledgerName: cgstLedger.name, type: baseSide, amountPaise: cgstPaise });
      if (isPurchaseRcm) {
        entries.push({
          id: generateId('ve'),
          ledgerId: (rcmPayableLedger || cgstLedger).id,
          ledgerName: rcmPayableLedger ? rcmPayableLedger.name : `${cgstLedger.name} (RCM Payable)`,
          type: 'Cr',
          amountPaise: cgstPaise,
          narration: 'RCM Liability Sec 9(3)/9(4)'
        });
      }
    }
    if (sgstPaise > 0) {
      entries.push({ id: generateId('ve'), ledgerId: sgstLedger.id, ledgerName: sgstLedger.name, type: baseSide, amountPaise: sgstPaise });
      if (isPurchaseRcm) {
        entries.push({
          id: generateId('ve'),
          ledgerId: (rcmPayableLedger || sgstLedger).id,
          ledgerName: rcmPayableLedger ? rcmPayableLedger.name : `${sgstLedger.name} (RCM Payable)`,
          type: 'Cr',
          amountPaise: sgstPaise,
          narration: 'RCM Liability Sec 9(3)/9(4)'
        });
      }
    }
  }

  if (rawRoundOff !== 0 && roundLedger) {
    const rSide: 'Dr' | 'Cr' = rawRoundOff > 0 ? baseSide : partySide;
    entries.push({
      id: generateId('ve'),
      ledgerId: roundLedger.id,
      ledgerName: roundLedger.name,
      type: rSide,
      amountPaise: Math.abs(rawRoundOff)
    });
  }

  return {
    entries: sortEntriesDebitFirst(entries),
    roundOffPaise: rawRoundOff,
    cgstPaise,
    sgstPaise,
    igstPaise,
    chargesTotalPaise: chgSplit.total
  };
}
