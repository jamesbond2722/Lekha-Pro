import type { TrialBalanceItem } from '../types/reportTypes';
import { sortTrialBalanceLedgers } from './trialBalanceTree';

export * from './trialBalanceTree';

export interface TrialBalanceGroupSummary {
  groupName: string;
  openingDrPaise: number;
  openingCrPaise: number;
  debitPaise: number;
  creditPaise: number;
  closingDrPaise: number;
  closingCrPaise: number;
  ledgers: TrialBalanceItem[];
}

export function buildTrialBalanceGroups(
  items: TrialBalanceItem[],
  sortBy: 'default' | 'alpha_asc' | 'closing_desc' = 'default'
): TrialBalanceGroupSummary[] {
  const map = new Map<string, TrialBalanceGroupSummary>();
  for (const item of items) {
    const key = item.groupName || 'General';
    let grp = map.get(key);
    if (!grp) {
      grp = {
        groupName: key,
        openingDrPaise: 0,
        openingCrPaise: 0,
        debitPaise: 0,
        creditPaise: 0,
        closingDrPaise: 0,
        closingCrPaise: 0,
        ledgers: []
      };
      map.set(key, grp);
    }
    if (item.openingType === 'Dr') grp.openingDrPaise += item.openingPaise;
    else grp.openingCrPaise += item.openingPaise;
    grp.debitPaise += item.debitPaise;
    grp.creditPaise += item.creditPaise;
    grp.closingDrPaise += item.closingDrPaise;
    grp.closingCrPaise += item.closingCrPaise;
    grp.ledgers.push(item);
  }

  const groups = Array.from(map.values()).map((g) => ({
    ...g,
    ledgers: sortTrialBalanceLedgers(g.ledgers, sortBy)
  }));

  if (sortBy === 'alpha_asc') {
    groups.sort((a, b) => a.groupName.localeCompare(b.groupName));
  } else if (sortBy === 'closing_desc') {
    groups.sort(
      (a, b) =>
        Math.max(b.closingDrPaise, b.closingCrPaise) - Math.max(a.closingDrPaise, a.closingCrPaise)
    );
  }
  return groups;
}
