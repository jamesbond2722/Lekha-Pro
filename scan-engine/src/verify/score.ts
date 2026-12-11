// path: src/verify/score.ts
import type { Issue, ScanInvoice, FieldStatus } from '../core/types';
import type { CheckResult } from './checks';

const READY_CHECKS = ['V04', 'V06', 'V08', 'V09', 'V10', 'V13', 'V19'] as const;

export type InvoiceStatus = 'ready_for_review' | 'needs_attention' | 'blocked';

export interface ScoreResult {
  status: InvoiceStatus;
  reasons: Issue[];
}

const MONEY_FIELDS = [
  'taxableTotal', 'cgst', 'sgst', 'igst', 'cess', 'roundOff', 'grandTotal', 'amountInWords',
] as const;

export function finalStatus(inv: ScanInvoice, results: CheckResult[]): ScoreResult {
  const reasons: Issue[] = [];

  const blockIssues = inv.issues.filter(i => i.severity === 'block');
  if (blockIssues.length) {
    reasons.push(...blockIssues);
    return { status: 'blocked', reasons };
  }
  const blockingCheckIssues = results.flatMap(r => r.issues).filter(i => i.severity === 'block');
  if (blockingCheckIssues.length) {
    reasons.push(...blockingCheckIssues);
    return { status: 'blocked', reasons };
  }

  const passedIds = new Set(results.filter(r => r.passed).map(r => r.code));
  const counted = READY_CHECKS.filter(id => passedIds.has(id)).length;
  const checkable = results.filter(r => READY_CHECKS.includes(r.code as any)).length;

  if (checkable > 0 && counted < Math.min(4, checkable)) {
    reasons.push({
      code: 'FEW_CHECKS', severity: 'info',
      message: `Only ${counted} of ${checkable} independent checks passed; needs human review.`,
    });
  }

  const badMoney = MONEY_FIELDS.filter(f => {
    const field = (inv.totals as any)[f];
    return field && (field.status === 'low' || field.status === 'conflict');
  });
  if (badMoney.length) {
    reasons.push({
      code: 'MONEY_FIELD_UNSURE', severity: 'warn',
      message: `Fields not certain: ${badMoney.join(', ')}`,
    });
  }

  const lineBad = inv.lines.some(l =>
    l.amountPaise.status === 'low' || l.amountPaise.status === 'conflict'
    || l.taxableValuePaise.status === 'low' || l.taxableValuePaise.status === 'conflict'
    || l.ratePaise.status === 'low' || l.ratePaise.status === 'conflict'
  );
  if (lineBad) {
    reasons.push({ code: 'LINE_FIELD_UNSURE', severity: 'warn', message: 'Some line money fields are not certain.' });
  }

  const unclear = badMoney.length > 0 || lineBad;
  const tooFewChecks = checkable > 0 && counted < Math.min(4, checkable);

  if (unclear || tooFewChecks) {
    return { status: 'needs_attention', reasons };
  }

  return { status: 'ready_for_review', reasons: [] };
}

export function silentErrorRisk(inv: ScanInvoice, truth: { grandTotalPaise: number | null }): boolean {
  if (!truth.grandTotalPaise) return false;
  if (inv.status !== 'ready_for_review') return false;
  if (inv.totals.grandTotal.value === null) return false;
  if (inv.totals.grandTotal.value !== truth.grandTotalPaise) return true;
  return false;
}

export function isBlockingField(status: FieldStatus): boolean {
  return status === 'conflict';
}
