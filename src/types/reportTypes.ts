export type ColumnDataType = 'text' | 'number' | 'money' | 'qty' | 'date' | 'rate' | 'badge';
export type ColumnAlign = 'left' | 'right' | 'center';

export interface ReportColumnDef {
  key: string;
  label: string;
  type: ColumnDataType;
  align?: ColumnAlign;
  width?: number;
  total?: boolean;
  hidden?: boolean;
}

export interface ReportDrilldownDef {
  targetReport: string;
  paramsMap: Record<string, string>;
}

export interface ReportSortDef {
  column: string;
  direction: 'asc' | 'desc';
}

export interface ReportDef {
  id: string;
  title: string;
  category?: 'financial' | 'accounting' | 'inventory' | 'statutory' | 'registers' | 'exceptions';
  source: string;
  params: string[];
  columns: ReportColumnDef[];
  groupBy?: string[];
  defaultSort?: ReportSortDef;
  drilldown?: ReportDrilldownDef;
  filters: string[];
  exports: string[];
  printTemplate?: string;
}

export interface ReportFilterParams {
  fromDate?: string;
  toDate?: string;
  voucherType?: string;
  partyId?: string;
  partyName?: string;
  groupId?: string;
  ledgerId?: string;
  status?: string;
  user?: string;
  costCentreId?: string;
  amountMinPaise?: number;
  amountMaxPaise?: number;
  narration?: string;
  filterQuery?: string;
  isDetailed?: boolean;
  auditPill?: 'ALL' | 'CREATED' | 'ALTERED' | 'CANCELLED';
  [key: string]: any;
}

export interface ReportRow {
  id?: string;
  [key: string]: any;
  _isTotal?: boolean;
  _isGroupHeader?: boolean;
  _drilldownParams?: Record<string, any>;
}

export interface ReportResult {
  def: ReportDef;
  rows: ReportRow[];
  totals: Record<string, number>;
  metadata: {
    reportId: string;
    title: string;
    companyName?: string;
    generatedAt: string;
    recordCount: number;
    period?: { fromDate?: string; toDate?: string };
    isBalanced?: boolean;
    raw?: any;
    [key: string]: any;
  };
}

export interface TrialBalanceGroupMeta {
  id: string;
  name: string;
  localName?: string | null;
  parentGroupId: string | null;
  nature?: string;
}

export interface TrialBalanceItem {
  ledgerId: string;
  ledgerName: string;
  groupId?: string;
  groupName: string;
  openingPaise: number;
  openingType: 'Dr' | 'Cr';
  debitPaise: number;
  creditPaise: number;
  closingDrPaise: number;
  closingCrPaise: number;
}

export interface TrialBalanceDiagCause {
  title: string;
  detail: string;
  amountPaise?: number;
  severity: 'error' | 'warning' | 'info';
}

export interface TrialBalanceDiagnostics {
  openingDrPaise: number;
  openingCrPaise: number;
  openingDiffPaise: number;
  stockItemsOpeningPaise: number;
  stockLedgerOpeningPaise: number;
  suspenseLedgerCount: number;
  suspenseClosingPaise: number;
  unbalancedVoucherCount: number;
  unbalancedVouchers: Array<{
    voucherType: string;
    voucherNumber: string;
    date: string;
    drPaise: number;
    crPaise: number;
  }>;
  voucherDateSummary: {
    totalVouchers: number;
    inPeriodVouchers: number;
    minDate: string | null;
    maxDate: string | null;
  };
  causes: TrialBalanceDiagCause[];
}

export interface TrialBalanceReport {
  items: TrialBalanceItem[];
  groups?: TrialBalanceGroupMeta[];
  totalOpeningDrPaise: number;
  totalOpeningCrPaise: number;
  totalDebitPaise: number;
  totalCreditPaise: number;
  totalClosingDrPaise: number;
  totalClosingCrPaise: number;
  isBalanced: boolean;
  diagnostics?: TrialBalanceDiagnostics;
}
