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

export interface TrialBalanceItem {
  ledgerId: string;
  ledgerName: string;
  groupName: string;
  openingPaise: number;
  openingType: 'Dr' | 'Cr';
  debitPaise: number;
  creditPaise: number;
  closingDrPaise: number;
  closingCrPaise: number;
}

export interface TrialBalanceReport {
  items: TrialBalanceItem[];
  totalOpeningDrPaise: number;
  totalOpeningCrPaise: number;
  totalDebitPaise: number;
  totalCreditPaise: number;
  totalClosingDrPaise: number;
  totalClosingCrPaise: number;
  isBalanced: boolean;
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
  salesItems: { name: string; amountPaise: number }[];
  purchaseItems: { name: string; amountPaise: number }[];
  indirectExpenseItems: { name: string; amountPaise: number }[];
  indirectIncomeItems: { name: string; amountPaise: number }[];
}

export interface BalanceSheetReport {
  liabilities: {
    capitalAccountPaise: number;
    capitalItems: { name: string; amountPaise: number }[];
    netProfitPaise: number;
    openingDiffPaise: number;
    loansLiabilityPaise: number;
    sundryCreditorsPaise: number;
    dutiesAndTaxesPaise: number;
    totalLiabilitiesPaise: number;
  };
  assets: {
    fixedAssetsPaise: number;
    investmentsPaise: number;
    closingStockPaise: number;
    sundryDebtorsPaise: number;
    bankAccountsPaise: number;
    cashInHandPaise: number;
    dutiesAndTaxesItcPaise: number;
    totalAssetsPaise: number;
  };
  differencePaise: number;
  isBalanced: boolean;
}

export interface StockSummaryItem {
  id: string;
  name: string;
  alias?: string | null;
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
