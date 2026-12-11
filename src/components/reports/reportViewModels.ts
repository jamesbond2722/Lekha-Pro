/**
 * The shapes the Profit and Loss and Balance Sheet screens read from the
 * database engine, plus the all-zero starting values used before the first
 * answer arrives. Kept here so neither screen exceeds the 300-line rule.
 */

import type { ReportGroupMeta, ReportLedgerBreakdownItem } from '../../../electron/engine/reports/types';

export interface PnlView {
  salesTotalPaise: number;
  purchasesTotalPaise: number;
  directExpensesPaise: number;
  directIncomesPaise?: number;
  indirectExpensesPaise: number;
  indirectIncomesPaise: number;
  closingStockPaise: number;
  openingStockPaise: number;
  grossProfitPaise: number;
  netProfitPaise: number;
  salesItems?: ReportLedgerBreakdownItem[];
  purchaseItems?: ReportLedgerBreakdownItem[];
  directExpenseItems?: ReportLedgerBreakdownItem[];
  directIncomeItems?: ReportLedgerBreakdownItem[];
  indirectExpenseItems?: ReportLedgerBreakdownItem[];
  indirectIncomeItems?: ReportLedgerBreakdownItem[];
  groups?: ReportGroupMeta[];
}

export const EMPTY_PNL: PnlView = {
  salesTotalPaise: 0,
  purchasesTotalPaise: 0,
  directExpensesPaise: 0,
  indirectExpensesPaise: 0,
  indirectIncomesPaise: 0,
  closingStockPaise: 0,
  openingStockPaise: 0,
  grossProfitPaise: 0,
  netProfitPaise: 0
};

export interface BsView {
  liabilities: {
    capitalAccountPaise: number;
    capitalItems?: ReportLedgerBreakdownItem[];
    netProfitPaise: number;
    openingDiffPaise?: number;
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
    investmentsPaise?: number;
    closingStockPaise: number;
    sundryDebtorsPaise: number;
    bankAccountsPaise: number;
    cashInHandPaise: number;
    dutiesAndTaxesItcPaise?: number;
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

export const EMPTY_BS: BsView = {
  liabilities: {
    capitalAccountPaise: 0,
    netProfitPaise: 0,
    loansLiabilityPaise: 0,
    sundryCreditorsPaise: 0,
    dutiesAndTaxesPaise: 0,
    totalLiabilitiesPaise: 0
  },
  assets: {
    fixedAssetsPaise: 0,
    closingStockPaise: 0,
    sundryDebtorsPaise: 0,
    bankAccountsPaise: 0,
    cashInHandPaise: 0,
    totalAssetsPaise: 0
  },
  differencePaise: 0,
  isBalanced: true
};
