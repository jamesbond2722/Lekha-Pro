export interface Partner {
  id: string;
  name: string;
  pan: string | null;
  profit_share_bp: number; // 10000 = 100.00%
  interest_rate_bp: number; // 1000 = 10.00%
  agreed_capital_paise: number;
  remuneration_terms: string | null;
  is_active: number;
  created_at?: string;
  updated_at?: string;
}

export interface PartnerAllocationBreakdown {
  partnerId: string;
  partnerName: string;
  profitShareBp: number;
  interestRateBp: number;
  capitalBalancePaise: number;
  interestPaise: number;
  remunerationPaise: number;
  profitSharePaise: number;
  totalAllocationPaise: number;
}

export interface AllocationSummary {
  netProfitPaise: number;
  totalInterestPaise: number;
  totalRemunerationPaise: number;
  remainingProfitPaise: number;
  allocations: PartnerAllocationBreakdown[];
}

export interface CapitalNoteRow {
  partnerId: string;
  name: string;
  profitShareBp: number;
  openingBalancePaise: number;
  capitalIntroducedPaise: number;
  remunerationPaise: number;
  interestPaise: number;
  withdrawalsPaise: number;
  shareOfProfitPaise: number;
  closingBalancePaise: number;
}

export interface CapitalAccountsNoteReport {
  entityType: 'PROPRIETORSHIP' | 'PARTNERSHIP' | string;
  asOfDate: string;
  rows: CapitalNoteRow[];
  totals: CapitalNoteRow;
  ownersFundBalanceSheetPaise: number;
  differencePaise: number;
  isTiedOut: boolean;
}
