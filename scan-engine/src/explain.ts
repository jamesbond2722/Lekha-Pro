// path: src/explain.ts
import type { ScanInvoice, Issue } from './core/types';

export interface ExplainLine {
  key: string;
  text: string;
  severity: Issue['severity'];
  field?: string;
}

export function explain(inv: ScanInvoice): ExplainLine[] {
  const out: ExplainLine[] = [];
  for (const i of inv.issues) {
    out.push({
      key: i.code,
      severity: i.severity,
      field: i.field,
      text: humanize(i),
    });
  }
  if (!out.length) {
    out.push({ key: 'OK', text: 'All checks passed. Please review and confirm.', severity: 'info' });
  }
  return out;
}

function humanize(i: Issue): string {
  switch (i.code) {
    case 'REFUSED_KIND': return 'This document is not a purchase invoice, so no purchase entry is made.';
    case 'TABLE_HEADER_NOT_FOUND': return 'The item table was not found on the page.';
    case 'GRAND_TOTAL_MISSING': return 'The Grand Total was not found. Please type it.';
    case 'GRAND_TOTAL_AMBIGUOUS': return 'Two Grand Total values appear on the bill. Please pick the correct one.';
    case 'V08_WORDS_MISMATCH': return 'The amount in words and the Grand Total do not match. Please check both.';
    case 'V06_GRAND_TOTAL': return 'The printed Grand Total does not equal taxable + tax + round-off.';
    case 'V01_LINE_MATH': return 'A line total does not equal qty × rate − discount.';
    case 'V13_SUPPLIER_GSTIN': return 'The supplier GSTIN is not valid.';
    case 'V13_SUPPLIER_GSTIN_MISSING': return 'The supplier GSTIN is missing. This may be a reverse-charge bill.';
    case 'V14_BUYER_NOT_US': return 'The buyer GSTIN on the bill is not our company.';
    case 'V17_PERIOD_LOCKED': return 'The bill date falls in a locked period.';
    case 'DUPLICATE_INVOICE': return 'A bill with the same invoice number from this supplier was already entered.';
    case 'DUPLICATE_PROBABLE': return 'Same supplier, same amount, within 3 days of an earlier entry. Please check.';
    case 'DUPLICATE_FILE_HASH': return 'This exact file was already imported.';
    case 'REPAIRED': return 'A value was auto-corrected. Please confirm the new value.';
    case 'REPAIR_AMBIGUOUS': return 'Two possible corrections fit. Please pick the correct one.';
    case 'SUPPLIER_AMBIGUOUS': return 'More than one supplier ledger matches; please choose.';
    case 'SUPPLIER_CHOICE_REQUIRED': return 'Pick the supplier ledger before posting.';
    case 'ITEM_AMBIGUOUS': return 'More than one item matches a line; please choose.';
    case 'ITEM_NOT_FOUND': return 'No item matched a line; a new item may be needed.';
    case 'SUPPLIER_NOT_FOUND': return 'The supplier was not found; a new ledger may be needed.';
    case 'DRAFT_UNBALANCED': return 'Dr and Cr totals do not match. Posting is blocked.';
    case 'STAGE_FAILED': return 'A processing step failed; review is needed.';
    default: return i.message;
  }
}
