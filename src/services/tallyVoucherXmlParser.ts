import { rupeesToPaise } from '../utils/formatters';
import { cleanTallyText } from './tallyXmlSanitizer';
import { consolidateParsedVoucher } from './tallyVoucherConsolidator';
import type {
  TallyParsedInventoryEntry,
  TallyParsedVoucher,
  TallyParsedVoucherEntry
} from '../shared/tallyImportTypes';

export function xmlTagText(node: Element, tagName: string): string {
  const els = node.getElementsByTagName(tagName);
  return els.length > 0 ? cleanTallyText(els[0].textContent) : '';
}

export function directChildrenByTag(parent: Element, tagName: string): Element[] {
  const target = tagName.toUpperCase();
  return Array.from(parent.children).filter((ch) => ch.tagName.toUpperCase() === target);
}

export function parseTallyDate(raw: string, fallback = '2024-04-01'): string {
  const digits = cleanTallyText(raw).replace(/[^0-9]/g, '');
  if (digits.length === 8) {
    return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
  }
  const iso = cleanTallyText(raw);
  return /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : fallback;
}

export function parseTallyAmount(raw: string): number {
  const cleaned = cleanTallyText(raw).replace(/,/g, '').replace(/^=/, '').trim();
  const isNeg = /^\(.*\)$/.test(cleaned) || /^-\s*/.test(cleaned) || /\(-\)/.test(cleaned);
  const noCurrency = cleaned.replace(/[₹$]/g, '').replace(/\bRs\.?\b/gi, '').replace(/\bINR\b/gi, '');
  const match = noCurrency.match(/-?\d+(?:\.\d+)?/);
  if (!match) return 0;
  const val = parseFloat(match[0]);
  return isNeg && val > 0 ? -val : val;
}

export function parseTallyOpeningBalance(raw: string): { paise: number; type: 'Dr' | 'Cr' } {
  const text = cleanTallyText(raw);
  const num = parseTallyAmount(text);
  const paise = rupeesToPaise(Math.abs(num));
  if (/\bdr\b/i.test(text)) return { paise, type: 'Dr' };
  if (/\bcr\b/i.test(text)) return { paise, type: 'Cr' };
  return { paise, type: num < 0 ? 'Dr' : 'Cr' };
}

export function parseTallyQtyAndUnit(raw: string): { qtyMilli: number; unitSymbol: string } {
  const text = cleanTallyText(raw);
  const numMatch = text.match(/-?\d+(?:\.\d+)?/);
  const qtyNum = numMatch ? parseFloat(numMatch[0]) : 0;
  const unitPart = text.replace(numMatch?.[0] || '', '').replace(/=/g, '').trim();
  return {
    qtyMilli: Math.round(qtyNum * 1000),
    unitSymbol: unitPart || 'PCS'
  };
}

export function parseTallyRatePaise(raw: string): number {
  const beforeSlash = cleanTallyText(raw).split('/')[0] || '';
  return rupeesToPaise(Math.abs(parseTallyAmount(beforeSlash)));
}

export function normalizeTallyVoucherType(rawType: string): string {
  const t = cleanTallyText(rawType).toLowerCase();
  if (t.includes('sales order')) return 'Sales Order';
  if (t.includes('purchase order')) return 'Purchase Order';
  if (t.includes('sales return')) return 'Sales Return';
  if (t.includes('purchase return')) return 'Purchase Return';
  if (t.includes('credit note')) return 'Credit Note';
  if (t.includes('debit note')) return 'Debit Note';
  if (t.includes('delivery note') || t.includes('challan')) return 'Delivery Note';
  if (t.includes('receipt note')) return 'Receipt Note';
  if (t.includes('stock journal')) return 'Stock Journal';
  if (t.includes('physical stock')) return 'Physical Stock';
  if (t.includes('sales') || t.includes('invoice') || t.includes('pos')) return 'Sales';
  if (t.includes('purchase')) return 'Purchase';
  if (t.includes('payment')) return 'Payment';
  if (t.includes('receipt')) return 'Receipt';
  if (t.includes('contra')) return 'Contra';
  if (t.includes('memorandum')) return 'Memorandum';
  return 'Journal';
}

function directTagText(node: Element, tagName: string): string {
  const direct = directChildrenByTag(node, tagName);
  return direct.length > 0 ? cleanTallyText(direct[0].textContent) : '';
}

function parseLedgerEntryElement(entNode: Element): TallyParsedVoucherEntry | null {
  const ledgerName = directTagText(entNode, 'LEDGERNAME') || xmlTagText(entNode, 'LEDGERNAME');
  if (!ledgerName) return null;
  const amtRaw = directTagText(entNode, 'AMOUNT') || xmlTagText(entNode, 'AMOUNT');
  const amtNum = parseTallyAmount(amtRaw);
  const amountPaise = rupeesToPaise(Math.abs(amtNum));
  if (amountPaise === 0) return null;
  const deemedPos = (directTagText(entNode, 'ISDEEMEDPOSITIVE') || xmlTagText(entNode, 'ISDEEMEDPOSITIVE')).toLowerCase();
  const isDr = amtNum < 0 || (amtNum === 0 && deemedPos === 'yes');
  return { ledgerName, type: isDr ? 'Dr' : 'Cr', amountPaise };
}

export function parseTallyVouchersFromDoc(xmlDoc: XMLDocument, fallbackDate: string): TallyParsedVoucher[] {
  const vouchers: TallyParsedVoucher[] = [];
  const voucherNodes = Array.from(xmlDoc.getElementsByTagName('VOUCHER'));

  voucherNodes.forEach((node, idx) => {
    const actionAttr = cleanTallyText(node.getAttribute('ACTION')).toLowerCase();
    const isDeleted = xmlTagText(node, 'ISDELETED').toLowerCase() === 'yes' || actionAttr === 'delete';
    if (isDeleted) return;
    if ((directTagText(node, 'ISOPTIONAL') || xmlTagText(node, 'ISOPTIONAL')).toLowerCase() === 'yes') return;

    const rawType = node.getAttribute('VCHTYPE') || xmlTagText(node, 'VOUCHERTYPENAME') || 'Journal';
    if (/memorandum|reversing journal/i.test(rawType)) return;
    const voucherType = normalizeTallyVoucherType(rawType);
    const date = parseTallyDate(xmlTagText(node, 'DATE') || xmlTagText(node, 'EFFECTIVEDATE'), fallbackDate);
    const voucherNumber = xmlTagText(node, 'VOUCHERNUMBER') || `IMP-${idx + 1}`;
    const isCancelled = xmlTagText(node, 'ISCANCELLED').toLowerCase() === 'yes' || actionAttr === 'cancel';

    const directLedgerNodes = [
      ...directChildrenByTag(node, 'ALLLEDGERENTRIES.LIST'),
      ...directChildrenByTag(node, 'LEDGERENTRIES.LIST')
    ];
    const fallbackLedgerNodes =
      directLedgerNodes.length > 0
        ? directLedgerNodes
        : [
            ...Array.from(node.getElementsByTagName('ALLLEDGERENTRIES.LIST')),
            ...Array.from(node.getElementsByTagName('LEDGERENTRIES.LIST'))
          ];

    const entries: TallyParsedVoucherEntry[] = [];
    for (const entNode of fallbackLedgerNodes) {
      const parsed = parseLedgerEntryElement(entNode);
      if (parsed) entries.push(parsed);
    }

    const directInvNodes = [
      ...directChildrenByTag(node, 'ALLINVENTORYENTRIES.LIST'),
      ...directChildrenByTag(node, 'INVENTORYENTRIES.LIST')
    ];
    const invNodes =
      directInvNodes.length > 0
        ? directInvNodes
        : [
            ...Array.from(node.getElementsByTagName('ALLINVENTORYENTRIES.LIST')),
            ...Array.from(node.getElementsByTagName('INVENTORYENTRIES.LIST'))
          ];

    const inventoryEntries: TallyParsedInventoryEntry[] = [];
    const invAccountingAllocEntries: TallyParsedVoucherEntry[] = [];

    for (const invNode of invNodes) {
      const itemName = xmlTagText(invNode, 'STOCKITEMNAME');
      if (itemName) {
        const qtyParsed = parseTallyQtyAndUnit(xmlTagText(invNode, 'BILLEDQTY') || xmlTagText(invNode, 'ACTUALQTY'));
        const ratePaise = parseTallyRatePaise(xmlTagText(invNode, 'RATE'));
        const amtPaise = rupeesToPaise(Math.abs(parseTallyAmount(xmlTagText(invNode, 'AMOUNT'))));
        let itemGstRate = parseFloat(xmlTagText(invNode, 'GSTRATE') || '0') || 0;
        if (itemGstRate <= 0) {
          let igst = 0; let cgst = 0; let sgst = 0;
          for (const rb of Array.from(invNode.getElementsByTagName('RATEDETAILS.LIST'))) {
            const head = xmlTagText(rb, 'GSTRATEDUTYHEAD').toLowerCase();
            const r = parseFloat(xmlTagText(rb, 'GSTRATE') || '0') || 0;
            if (head.includes('integrated') || head.includes('igst')) igst = Math.max(igst, r);
            else if (head.includes('central') || head.includes('cgst')) cgst = Math.max(cgst, r);
            else if (head.includes('state') || head.includes('ut') || head.includes('sgst')) sgst = Math.max(sgst, r);
          }
          itemGstRate = igst || cgst + sgst;
        }
        inventoryEntries.push({
          itemName,
          godownName: xmlTagText(invNode, 'GODOWNNAME') || undefined,
          unitSymbol: qtyParsed.unitSymbol,
          qtyMilli: Math.abs(qtyParsed.qtyMilli),
          ratePaise,
          amountPaise: amtPaise,
          gstRatePercent: itemGstRate
        });
      }
      for (const accNode of Array.from(invNode.getElementsByTagName('ACCOUNTINGALLOCATIONS.LIST'))) {
        const parsed = parseLedgerEntryElement(accNode);
        if (parsed) invAccountingAllocEntries.push(parsed);
      }
    }

    // In Tally Item Invoices, Sales/Purchase ledgers often sit inside inventory ACCOUNTINGALLOCATIONS.LIST
    // while Party/Tax ledgers sit in LEDGERENTRIES.LIST. Append inventory allocations if direct rows don't balance.
    const totalDr = entries.filter((e) => e.type === 'Dr').reduce((s, e) => s + e.amountPaise, 0);
    const totalCr = entries.filter((e) => e.type === 'Cr').reduce((s, e) => s + e.amountPaise, 0);
    if (invAccountingAllocEntries.length > 0 && (entries.length <= 1 || totalDr !== totalCr)) {
      entries.push(...invAccountingAllocEntries);
    }

    const consolidated = consolidateParsedVoucher({ entries, inventoryEntries, voucherType });

    vouchers.push({
      guid: xmlTagText(node, 'GUID') || cleanTallyText(node.getAttribute('REMOTEID')) || undefined,
      voucherNumber,
      voucherType,
      date,
      referenceNo: xmlTagText(node, 'REFERENCE') || undefined,
      partyLedgerName: xmlTagText(node, 'PARTYLEDGERNAME') || xmlTagText(node, 'PARTYNAME') || undefined,
      narration: xmlTagText(node, 'NARRATION'),
      isCancelled,
      isInterState: consolidated.isInterState,
      entries: consolidated.entries,
      inventoryEntries: consolidated.inventoryEntries,
      totalAmountPaise: consolidated.totalAmountPaise,
      subtotalPaise: consolidated.subtotalPaise,
      cgstPaise: consolidated.cgstPaise,
      sgstPaise: consolidated.sgstPaise,
      igstPaise: consolidated.igstPaise,
      roundOffPaise: consolidated.roundOffPaise
    });
  });

  return vouchers;
}
