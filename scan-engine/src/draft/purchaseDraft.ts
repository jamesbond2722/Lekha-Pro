// path: src/draft/purchaseDraft.ts
import type {
  ScanInvoice, CompanyContext, PurchaseVoucherDraft, DraftLedgerLine, DraftStockLine,
  Issue, Paise, QtyMilli, Bp,
} from '../core/types';
import { suggestPurchaseLedger } from '../match/ledgers';
import type { SupplierMatchResult } from '../match/supplier';
import type { ItemMatchResult } from '../match/items';

export interface BuildDraftInput {
  invoice: ScanInvoice;
  company: CompanyContext;
  supplierMatch: SupplierMatchResult;
  itemMatches: ItemMatchResult[];
  attachmentHash: string;
  blockedBy: Issue[];
}

export function buildPurchaseDraft(input: BuildDraftInput): PurchaseVoucherDraft {
  const { invoice, company, supplierMatch, itemMatches, attachmentHash } = input;
  let blockedBy = [...input.blockedBy];

  const isCreditNote = invoice.kind === 'credit_note';
  const isExpense = invoice.kind === 'expense_receipt';
  const reverseCharge = invoice.reverseCharge;

  const voucherType: PurchaseVoucherDraft['voucherType'] =
    isCreditNote ? 'Debit Note' : isExpense ? 'Expense' : 'Purchase';

  const ledgerLines: DraftLedgerLine[] = [];
  const stockLines: DraftStockLine[] = [];

  for (let i = 0; i < invoice.lines.length; i++) {
    const line = invoice.lines[i];
    const match = itemMatches[i];
    const qty = line.qtyMilli.value ?? 0;
    const rate = line.ratePaise.value ?? 0;
    const amount = line.taxableValuePaise.value ?? 0;
    if (amount === 0 && qty === 0) continue;
    stockLines.push({
      itemId: match?.best?.itemId,
      itemName: match?.best?.itemName ?? (line.description.value ?? ''),
      hsn: line.hsn.value ?? undefined,
      unit: line.unit.value ?? undefined,
      qtyMilli: qty as QtyMilli,
      ratePaise: rate,
      amountPaise: amount,
      gstRateBp: (line.gstRateBp.value ?? undefined) as Bp | undefined,
      suggested: !match?.best,
    });
  }

  const totalTaxable = stockLines.reduce((s, l) => s + l.amountPaise, 0);

  // Dr purchase / stock
  if (totalTaxable !== 0) {
    const suggestion = invoice.lines.length
      ? suggestPurchaseLedger(invoice.lines[0], company).stockOrPurchase
      : null;
    ledgerLines.push({
      ledgerId: suggestion?.ledgerId,
      ledgerName: suggestion?.ledgerName ?? 'Purchase',
      side: 'Dr',
      amountPaise: totalTaxable,
      suggested: true,
      note: 'purchase value',
    });
  }

  // Dr charges (freight, packing, insurance, tcs, other)
  for (const c of invoice.charges) {
    if (c.kind === 'roundoff' || c.kind === 'discount') continue;
    ledgerLines.push({
      ledgerName: capitalize(c.kind),
      side: 'Dr',
      amountPaise: c.amountPaise,
      suggested: true,
      note: c.label,
    });
  }

  // Dr input tax (unless reverse charge; then no tax credit)
  if (!reverseCharge) {
    const taxParts: [string, Paise | null][] = [
      ['Input CGST', invoice.totals.cgst.value],
      ['Input SGST', invoice.totals.sgst.value],
      ['Input IGST', invoice.totals.igst.value],
      ['Input Cess', invoice.totals.cess.value],
    ];
    for (const [name, amt] of taxParts) {
      if (!amt) continue;
      ledgerLines.push({ ledgerName: name, side: 'Dr', amountPaise: amt, suggested: true, note: 'input tax' });
    }
  }

  // Round-off: apply only when it moves Dr and Cr equally
  const roundOff = invoice.totals.roundOff.value ?? 0;
  if (roundOff !== 0) {
    ledgerLines.push({
      ledgerName: 'Round Off',
      side: roundOff > 0 ? 'Dr' : 'Cr',
      amountPaise: Math.abs(roundOff),
      suggested: true,
    });
  }

  // Dr discount (or Cr if the supplier charged a discount that reduces payable)
  const discTotal = invoice.charges.filter(c => c.kind === 'discount').reduce((s, c) => s + c.amountPaise, 0);
  if (discTotal !== 0) {
    ledgerLines.push({
      ledgerName: 'Discount Received',
      side: 'Cr',
      amountPaise: Math.abs(discTotal),
      suggested: true,
    });
  }

  // Cr supplier (or Dr if credit-note received)
  const grand = invoice.totals.grandTotal.value ?? 0;
  const supplierName = supplierMatch.best?.ledgerName ?? supplierMatch.createNew?.name ?? invoice.supplier.name.value ?? 'Supplier';
  ledgerLines.push({
    ledgerId: supplierMatch.best?.ledgerId,
    ledgerName: supplierName,
    side: isCreditNote ? 'Dr' : 'Cr',
    amountPaise: grand,
    suggested: !!supplierMatch.best,
    note: isCreditNote ? 'purchase return' : 'supplier',
  });

  if (isCreditNote) {
    // Flip stock + tax sides for a Debit Note voucher.
    for (const l of ledgerLines) {
      if (l.side === 'Dr' && l.ledgerName !== supplierName) l.side = 'Cr';
      else if (l.side === 'Cr' && l.ledgerName === supplierName) l.side = 'Dr';
    }
  }

  const totalDr = ledgerLines.filter(l => l.side === 'Dr').reduce((s, l) => s + l.amountPaise, 0);
  const totalCr = ledgerLines.filter(l => l.side === 'Cr').reduce((s, l) => s + l.amountPaise, 0);

  if (totalDr !== totalCr) {
    // The kit forbids emitting an unbalanced draft. Surface as a block, keep the draft as a hint.
    blockedBy = [
      ...blockedBy,
      {
        code: 'DRAFT_UNBALANCED', severity: 'block',
        message: `Dr ${totalDr} != Cr ${totalCr}. Nothing will post until this is fixed.`,
      },
    ];
  }

  const narration = `${voucherType} from ${supplierName} Inv ${invoice.invoiceNo.value ?? ''} dt ${invoice.invoiceDate.value ?? ''}`.replace(/\s+/g, ' ').trim();

  return {
    voucherType,
    date: invoice.invoiceDate.value ?? company.today,
    supplierLedgerId: supplierMatch.best?.ledgerId,
    supplierName,
    supplierGstin: invoice.supplier.gstin.value ?? undefined,
    supplierInvoiceNo: invoice.invoiceNo.value ?? '',
    narration,
    stockLines,
    ledgerLines,
    totalDrPaise: totalDr,
    totalCrPaise: totalCr,
    attachmentHash,
    blockedBy,
  };
}

export function assertBalanced(draft: PurchaseVoucherDraft): void {
  if (draft.totalDrPaise !== draft.totalCrPaise) {
    throw new Error(`Unbalanced draft: Dr ${draft.totalDrPaise} Cr ${draft.totalCrPaise}`);
  }
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
