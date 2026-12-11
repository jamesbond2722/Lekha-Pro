/**
 * gstr2bMatchIms.ts
 * ---------------------------------------------------------------------------
 * Split from gstr2bMatcherEngine.ts (Batch 3). IMS credit-note pending
 * incrementer (Advisory 631, Oct 2025: 1 tax period pending, then deemed
 * accepted).
 * ---------------------------------------------------------------------------
 */
import type { MatchedRow } from './gstr2bMatchCore';
import type { StatutoryWarning } from '../../../src/shared/gstBatch2Types';

export function advanceImsCnPending(row: MatchedRow): MatchedRow {
  if (row.matchBucket !== 'matched') return row;
  if (row.twoB?.invoiceType !== 'CR' && row.twoB?.invoiceType !== 'DR') return row;
  const next = Math.min(row.cnPendingPeriods + 1, 99);
  const warnings: StatutoryWarning[] = [...row.warnings];
  if (next >= 1) {
    warnings.push({
      code: 'IMS_CN_DEEMED_ACCEPTED',
      severity: 'warning',
      title: 'IMS Credit Note deemed accepted',
      message: 'Credit Note has been pending for 1 tax period. Under IMS Advisory 631 (Oct 2025), it is deemed accepted.',
      citation: 'IMS Advisory 631 (Oct 2025)',
    });
  }
  return { ...row, cnPendingPeriods: next, warnings };
}