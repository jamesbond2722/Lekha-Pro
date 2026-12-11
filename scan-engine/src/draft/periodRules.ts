// path: src/draft/periodRules.ts
import type { IsoDate, CompanyContext, Issue } from '../core/types';

export interface PeriodCheckResult {
  locked: boolean;
  outsideFy: boolean;
  future: boolean;
  issues: Issue[];
}

export function checkPeriod(date: IsoDate, company: Pick<CompanyContext, 'fyStart' | 'fyEnd' | 'today' | 'lockedBefore'>): PeriodCheckResult {
  const issues: Issue[] = [];
  const locked = !!company.lockedBefore && date < company.lockedBefore;
  const outsideFy = date < company.fyStart || date > company.fyEnd;
  const future = date > company.today;

  if (locked) {
    issues.push({
      code: 'PERIOD_LOCKED', severity: 'block',
      message: `Date ${date} is in a locked period (before ${company.lockedBefore}).`,
    });
  }
  if (outsideFy) {
    issues.push({
      code: 'DATE_OUTSIDE_FY', severity: 'warn',
      message: `Date ${date} is outside FY ${company.fyStart}..${company.fyEnd}.`,
    });
  }
  if (future) {
    issues.push({
      code: 'DATE_FUTURE', severity: 'warn',
      message: `Date ${date} is after today (${company.today}).`,
    });
  }
  return { locked, outsideFy, future, issues };
}
