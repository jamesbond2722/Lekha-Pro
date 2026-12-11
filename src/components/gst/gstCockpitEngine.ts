export type JourneyStepStatus = 'done' | 'attention' | 'waiting' | 'na';

export interface JourneyStep {
  id: string;
  stepNo: number;
  title: string;
  countText: string;
  status: JourneyStepStatus;
  targetTab: 'gstr1' | 'gstr3b' | 'gstr2bRecon' | 'itcReversal' | 'mismatches' | 'dueDates';
}

export interface AttentionItem {
  id: string;
  sentence: string;
  impactPaise: number;
  actionLabel: string;
  targetTab: JourneyStep['targetTab'];
}

export interface CockpitFacts {
  isRegistered: boolean;
  salesCount: number;
  purchasesCount: number;
  imported2bCount: number;
  matched2bCount: number;
  unmatched2bCount: number;
  itcAtRiskPaise: number;
  healthIssueCount: number;
  variancePaise: number;
  outputTaxPaise: number;
  eligibleItcPaise: number;
  netCashPayablePaise: number;
  dueDateDisplay: string;
  gstr1Filed: boolean;
  gstr3bFiled: boolean;
}

export function buildJourney(facts: CockpitFacts): { steps: JourneyStep[]; nextStep: JourneyStep | null } {
  if (!facts.isRegistered) {
    return { steps: [], nextStep: null };
  }

  const steps: JourneyStep[] = [
    {
      id: 'sales',
      stepNo: 1,
      title: 'Sales recorded',
      countText: `${facts.salesCount} sales`,
      status: facts.salesCount > 0 ? 'done' : 'waiting',
      targetTab: 'gstr1',
    },
    {
      id: 'purchases',
      stepNo: 2,
      title: 'Purchases recorded',
      countText: `${facts.purchasesCount} bills`,
      status: facts.purchasesCount > 0 ? 'done' : 'waiting',
      targetTab: 'gstr2bRecon',
    },
    {
      id: 'import2b',
      stepNo: 3,
      title: '2B imported',
      countText: facts.imported2bCount > 0 ? `${facts.imported2bCount} rows` : 'Not imported',
      status: facts.imported2bCount > 0 ? 'done' : 'attention',
      targetTab: 'gstr2bRecon',
    },
    {
      id: 'match2b',
      stepNo: 4,
      title: 'Matched with 2B',
      countText: facts.imported2bCount === 0
        ? 'Waiting for 2B'
        : facts.unmatched2bCount > 0
          ? `${facts.unmatched2bCount} need review`
          : `${facts.matched2bCount} matched`,
      status: facts.imported2bCount === 0 ? 'waiting' : facts.unmatched2bCount > 0 ? 'attention' : 'done',
      targetTab: 'gstr2bRecon',
    },
    {
      id: 'health',
      stepNo: 5,
      title: 'Issues fixed',
      countText: facts.healthIssueCount > 0 ? `${facts.healthIssueCount} open` : 'Clean',
      status: facts.healthIssueCount > 0 ? 'attention' : 'done',
      targetTab: 'mismatches',
    },
    {
      id: 'gstr1',
      stepNo: 6,
      title: 'GSTR-1 ready',
      countText: facts.gstr1Filed ? 'Filed' : 'Prepared',
      status: facts.gstr1Filed ? 'done' : facts.healthIssueCount > 0 ? 'attention' : 'done',
      targetTab: 'gstr1',
    },
    {
      id: 'gstr3b',
      stepNo: 7,
      title: 'GSTR-3B ready',
      countText: facts.gstr3bFiled ? 'Filed' : 'Prepared',
      status: facts.gstr3bFiled ? 'done' : facts.unmatched2bCount > 0 ? 'attention' : 'done',
      targetTab: 'gstr3b',
    },
    {
      id: 'filed',
      stepNo: 8,
      title: 'Returns filed',
      countText: facts.gstr1Filed && facts.gstr3bFiled ? 'Complete' : `Due ${facts.dueDateDisplay}`,
      status: facts.gstr1Filed && facts.gstr3bFiled ? 'done' : 'waiting',
      targetTab: 'dueDates',
    },
  ];

  const nextStep = steps.find((s) => s.status === 'attention' || s.status === 'waiting') || null;
  return { steps, nextStep };
}

export function buildAttentionList(facts: CockpitFacts): AttentionItem[] {
  if (!facts.isRegistered) return [];
  const items: AttentionItem[] = [];

  if (facts.imported2bCount === 0 && facts.purchasesCount > 0) {
    items.push({
      id: 'missing-2b',
      sentence: 'GSTR-2B has not been imported yet for this month',
      impactPaise: facts.eligibleItcPaise,
      actionLabel: 'Import 2B',
      targetTab: 'gstr2bRecon',
    });
  }
  if (facts.unmatched2bCount > 0) {
    items.push({
      id: 'unmatched-2b',
      sentence: `${facts.unmatched2bCount} purchase bill(s) need GSTR-2B reconciliation`,
      impactPaise: facts.itcAtRiskPaise,
      actionLabel: 'Review Exceptions',
      targetTab: 'gstr2bRecon',
    });
  }
  if (facts.variancePaise !== 0) {
    items.push({
      id: 'books-variance',
      sentence: 'Books and GST return lines have a difference',
      impactPaise: Math.abs(facts.variancePaise),
      actionLabel: 'Inspect & Fix',
      targetTab: 'mismatches',
    });
  }
  if (facts.healthIssueCount > 0) {
    items.push({
      id: 'health-issues',
      sentence: `${facts.healthIssueCount} GST diagnostic check(s) need attention`,
      impactPaise: Math.abs(facts.variancePaise) || 100,
      actionLabel: 'Check Issues',
      targetTab: 'mismatches',
    });
  }

  return items.sort((a, b) => b.impactPaise - a.impactPaise).slice(0, 8);
}

/**
 * Computes the GSTR-3B monthly-filer due date (20th of the following month).
 * Example: '2026-03' (March 2026) -> '2026-04-20'; '2026-12' -> '2027-01-20'.
 */
export function computeGstr3bDueDateIso(periodMonth: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec((periodMonth || '').trim());
  if (!m) return `${periodMonth}-20`;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}-20`;
}
