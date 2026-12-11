import { rupeesToPaise } from '../../src/utils/formatters';
import {
  parseTallyAmount,
  parseTallyDate,
  parseTallyQtyAndUnit,
  parseTallyRatePaise
} from '../../src/services/tallyVoucherXmlParser';
import {
  extractXmlBlocks,
  readAllXmlTagTexts,
  readTopTagText,
  readXmlTagText
} from './tallyNodeXmlHelpers';
import type {
  TallyParsedBillRef,
  TallyParsedGodownOpening,
  TallyParsedOpeningBillRef
} from '../../src/shared/tallyImportTypes';

function normalizeBillType(raw: string): TallyParsedBillRef['refType'] {
  const t = (raw || '').trim().toLowerCase();
  if (t.includes('agst') || t.includes('against')) return 'AgstRef';
  if (t.includes('advance')) return 'Advance';
  if (t.includes('account')) return 'OnAccount';
  return 'NewRef';
}

/**
 * Extracts Tally bill-by-bill allocations (`BILLALLOCATIONS.LIST`) on a ledger entry.
 */
export function extractEntryBillAllocations(entryBody: string): TallyParsedBillRef[] {
  const bills: TallyParsedBillRef[] = [];
  for (const bb of extractXmlBlocks(entryBody, 'BILLALLOCATIONS.LIST')) {
    const refName = readXmlTagText(bb.body, 'NAME');
    if (!refName) continue;
    const amtNum = parseTallyAmount(readXmlTagText(bb.body, 'AMOUNT'));
    const amountPaise = rupeesToPaise(Math.abs(amtNum));
    if (amountPaise <= 0) continue;
    bills.push({
      refName,
      refType: normalizeBillType(readXmlTagText(bb.body, 'BILLTYPE')),
      amountPaise,
      type: amtNum < 0 ? 'Dr' : 'Cr'
    });
  }
  return bills;
}

/**
 * Extracts opening bill-by-bill allocations (`BILLALLOCATIONS.LIST`) on a `<LEDGER>` master.
 */
export function extractLedgerOpeningBillAllocations(
  ledgerBody: string,
  fallbackType: 'Dr' | 'Cr',
  fallbackDate: string
): TallyParsedOpeningBillRef[] {
  const out: TallyParsedOpeningBillRef[] = [];
  for (const bb of extractXmlBlocks(ledgerBody, 'BILLALLOCATIONS.LIST')) {
    const refName = readXmlTagText(bb.body, 'NAME');
    if (!refName) continue;
    const rawAmt = readXmlTagText(bb.body, 'OPENINGBALANCE') || readXmlTagText(bb.body, 'AMOUNT');
    const amtNum = parseTallyAmount(rawAmt);
    const amountPaise = rupeesToPaise(Math.abs(amtNum));
    if (amountPaise <= 0) continue;
    const billDateRaw = readXmlTagText(bb.body, 'BILLDATE') || readXmlTagText(bb.body, 'DATE');
    const dueDateRaw = readXmlTagText(bb.body, 'BILLCREDITPERIOD') || readXmlTagText(bb.body, 'CREDITPERIOD');
    const billDate = billDateRaw ? parseTallyDate(billDateRaw, fallbackDate) : fallbackDate;
    const dueDate = dueDateRaw && /^\d{8}$/.test(dueDateRaw.trim()) ? parseTallyDate(dueDateRaw, billDate) : undefined;
    out.push({
      refName: refName.trim(),
      amountPaise,
      type: amtNum !== 0 ? (amtNum < 0 ? 'Dr' : 'Cr') : fallbackType,
      billDate,
      dueDate
    });
  }
  return out;
}

/**
 * Extracts per-godown opening quantities and values from `<STOCKITEM>` `BATCHALLOCATIONS.LIST`.
 */
export function extractStockItemGodownOpenings(stockItemBody: string): TallyParsedGodownOpening[] {
  const list: TallyParsedGodownOpening[] = [];
  for (const gb of extractXmlBlocks(stockItemBody, 'BATCHALLOCATIONS.LIST')) {
    const godownName = readXmlTagText(gb.body, 'GODOWNNAME');
    if (!godownName) continue;
    const opQty = parseTallyQtyAndUnit(readXmlTagText(gb.body, 'OPENINGBALANCE'));
    const openingQtyMilli = opQty.qtyMilli;
    const openingRatePaise = parseTallyRatePaise(readXmlTagText(gb.body, 'OPENINGRATE'));
    const rawValPaise = rupeesToPaise(Math.abs(parseTallyAmount(readXmlTagText(gb.body, 'OPENINGVALUE'))));
    const openingValuePaise = openingQtyMilli < 0 ? -rawValPaise : rawValPaise;
    if (openingQtyMilli === 0 && openingValuePaise === 0) continue;
    list.push({
      godownName,
      openingQtyMilli,
      openingRatePaise,
      openingValuePaise
    });
  }
  return list;
}

export function extractStockItemGstAndHsn(body: string): { hsnCode: string; gstRatePercent: number } {
  const hsnDirect = readTopTagText(body, 'HSNCODE');
  const hsnNested = extractXmlBlocks(body, 'HSNDETAILS.LIST')
    .map((b) => readXmlTagText(b.body, 'HSNCODE'))
    .find(Boolean);
  const hsnCode = hsnDirect || hsnNested || readXmlTagText(body, 'HSNCODE') || '9999';

  const rateDirect = parseFloat(readTopTagText(body, 'GSTRATE') || '0') || 0;
  if (rateDirect > 0) return { hsnCode, gstRatePercent: rateDirect };

  let igstRate = 0;
  let cgstRate = 0;
  let sgstRate = 0;
  for (const rb of extractXmlBlocks(body, 'RATEDETAILS.LIST')) {
    const head = readXmlTagText(rb.body, 'GSTRATEDUTYHEAD').toLowerCase();
    const rate = parseFloat(readXmlTagText(rb.body, 'GSTRATE') || '0') || 0;
    if (head.includes('integrated') || head.includes('igst')) igstRate = Math.max(igstRate, rate);
    else if (head.includes('central') || head.includes('cgst')) cgstRate = Math.max(cgstRate, rate);
    else if (head.includes('state') || head.includes('ut') || head.includes('sgst')) sgstRate = Math.max(sgstRate, rate);
  }
  const fallbackRate =
    igstRate ||
    cgstRate + sgstRate ||
    readAllXmlTagTexts(body, 'GSTRATE')
      .map((s) => parseFloat(s) || 0)
      .find((r) => r > 0) ||
    0;
  return { hsnCode, gstRatePercent: fallbackRate };
}
