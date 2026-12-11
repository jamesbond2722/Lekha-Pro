// path: src/draft/blockers.ts
import type { Issue, ScanInvoice, PurchaseVoucherDraft } from '../core/types';
import type { SupplierMatchResult } from '../match/supplier';
import type { DuplicateResult } from '../match/duplicates';
import type { PeriodCheckResult } from './periodRules';

export interface BlockersInput {
  invoice: ScanInvoice;
  supplierMatch: SupplierMatchResult;
  duplicate: DuplicateResult;
  period: PeriodCheckResult;
  extra?: Issue[];
}

export function collectBlockers(input: BlockersInput): Issue[] {
  const out: Issue[] = [];
  out.push(...input.duplicate.issues.filter(i => i.severity === 'block'));
  out.push(...input.period.issues.filter(i => i.severity === 'block'));
  if (input.supplierMatch.needsChoice) {
    out.push({
      code: 'SUPPLIER_CHOICE_REQUIRED', severity: 'block',
      message: 'Supplier matches more than one ledger; user must pick.',
    });
  }
  if (input.invoice.totals.grandTotal.status === 'conflict') {
    out.push({
      code: 'GRAND_TOTAL_CONFLICT', severity: 'block',
      message: 'Grand Total has competing readings; fix before posting.',
    });
  }
  if (input.invoice.totals.amountInWords.status === 'conflict') {
    out.push({
      code: 'WORDS_CONFLICT', severity: 'block',
      message: 'Amount in words has competing readings; fix before posting.',
    });
  }
  if (input.extra) out.push(...input.extra.filter(i => i.severity === 'block'));
  return dedupe(out);
}

export function draftBlockers(draft: PurchaseVoucherDraft): Issue[] {
  const blocks = draft.blockedBy.filter(i => i.severity === 'block');
  if (draft.totalDrPaise !== draft.totalCrPaise) {
    blocks.push({
      code: 'DRAFT_UNBALANCED', severity: 'block',
      message: 'Draft Dr and Cr differ; cannot post.',
    });
  }
  return blocks;
}

function dedupe(xs: Issue[]): Issue[] {
  const seen = new Set<string>();
  const out: Issue[] = [];
  for (const x of xs) {
    const k = x.code + '|' + (x.field ?? '');
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(x);
  }
  return out;
}
