export interface DayBookEntryItem {
  id: string;
  voucherNumber: string;
  voucherType: string;
  date: string;
  partyName: string;
  narration?: string | null;
  debitPaise: number;
  creditPaise: number;
  isCancelled: boolean;
  entries: {
    ledgerId: string;
    ledgerName: string;
    type: 'Dr' | 'Cr';
    amountPaise: number;
  }[];
}

export interface DayBookReport {
  items: DayBookEntryItem[];
  totalDebitPaise: number;
  totalCreditPaise: number;
  count: number;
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

export interface ReportGroupMeta {
  id: string;
  name: string;
  parentGroupId: string | null;
  fsLineCode?: string | null;
}

export interface ReportLedgerBreakdownItem {
  ledgerId?: string;
  name: string;
  amountPaise: number;
  isOppositeBalance?: boolean;
  groupId?: string;
  groupName?: string;
  fsLineCode?: string | null;
}

export interface ProfitAndLossReport {
  salesTotalPaise: number;
  directIncomesPaise: number;
  closingStockPaise: number;
  openingStockPaise: number;
  purchasesTotalPaise: number;
  directExpensesPaise: number;
  grossProfitPaise: number;
  indirectIncomesPaise: number;
  indirectExpensesPaise: number;
  netProfitPaise: number;
  salesItems: ReportLedgerBreakdownItem[];
  purchaseItems: ReportLedgerBreakdownItem[];
  directExpenseItems?: ReportLedgerBreakdownItem[];
  directIncomeItems?: ReportLedgerBreakdownItem[];
  indirectExpenseItems: ReportLedgerBreakdownItem[];
  indirectIncomeItems: ReportLedgerBreakdownItem[];
  groups?: ReportGroupMeta[];
}

export interface BalanceSheetReport {
  liabilities: {
    capitalAccountPaise: number;
    capitalItems: ReportLedgerBreakdownItem[];
    netProfitPaise: number;
    openingDiffPaise: number;
    loansLiabilityPaise: number;
    sundryCreditorsPaise: number;
    dutiesAndTaxesPaise: number;
    otherLiabilitiesPaise?: number;
    totalLiabilitiesPaise: number;
    items?: {
      loansLiability?: ReportLedgerBreakdownItem[];
      sundryCreditors?: ReportLedgerBreakdownItem[];
      dutiesAndTaxes?: ReportLedgerBreakdownItem[];
      otherLiabilities?: ReportLedgerBreakdownItem[];
    };
  };
  assets: {
    fixedAssetsPaise: number;
    investmentsPaise: number;
    closingStockPaise: number;
    sundryDebtorsPaise: number;
    bankAccountsPaise: number;
    cashInHandPaise: number;
    dutiesAndTaxesItcPaise: number;
    otherAssetsPaise?: number;
    totalAssetsPaise: number;
    items?: {
      fixedAssets?: ReportLedgerBreakdownItem[];
      investments?: ReportLedgerBreakdownItem[];
      sundryDebtors?: ReportLedgerBreakdownItem[];
      bankAccounts?: ReportLedgerBreakdownItem[];
      cashInHand?: ReportLedgerBreakdownItem[];
      dutiesAndTaxesItc?: ReportLedgerBreakdownItem[];
      otherAssets?: ReportLedgerBreakdownItem[];
    };
  };
  groups?: ReportGroupMeta[];
  differencePaise: number;
  isBalanced: boolean;
}

export interface StockSummaryItem {
  id: string;
  name: string;
  alias?: string | null;
  stockGroupId?: string | null;
  stockGroupName?: string | null;
  hsnCode: string;
  unitSymbol: string;
  compoundDisplay?: string;
  displayClosingQty?: string;
  openingQtyMilli: number;
  openingValuePaise: number;
  inwardQtyMilli: number;
  inwardValuePaise: number;
  outwardQtyMilli: number;
  outwardValuePaise: number;
  closingQtyMilli: number;
  avgRatePaise: number;
  closingValuePaise: number;
  valuationMethod?: string;
}

export interface GstSummaryReport {
  outwardTaxablePaise: number;
  outwardCgstPaise: number;
  outwardSgstPaise: number;
  outwardIgstPaise: number;
  outwardTotalTaxPaise: number;
  outwardInvoiceCount: number;

  inwardTaxablePaise: number;
  inwardCgstPaise: number;
  inwardSgstPaise: number;
  inwardIgstPaise: number;
  inwardTotalTaxPaise: number;
  inwardInvoiceCount: number;

  netCgstLiabilityPaise: number;
  netSgstLiabilityPaise: number;
  netIgstLiabilityPaise: number;
  netTotalLiabilityPaise: number;

  hsnSummary: {
    hsnCode: string;
    description: string;
    qtyMilli: number;
    unitSymbol: string;
    taxablePaise: number;
    gstRatePercent: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    totalPaise: number;
  }[];
}
