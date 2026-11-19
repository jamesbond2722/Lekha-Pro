import { Ledger, AccountGroup, StockItem, Voucher } from '../types';
import { calculateAllLedgerBalances } from './accounting';
import { generateProfitAndLoss } from './financialReports';

export interface BalanceSheetSection {
  title: string;
  items: { name: string; amountPaise: number }[];
  totalPaise: number;
}

export interface BalanceSheetReport {
  liabilities: {
    capitalAccountPaise: number;
    capitalItems: { name: string; amountPaise: number }[];
    netProfitPaise: number;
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

export function generateBalanceSheet(
  ledgers: Ledger[], 
  groups: AccountGroup[], 
  stockItems: StockItem[], 
  vouchers: Voucher[],
  upToDate?: string
): BalanceSheetReport {
  const pnl = generateProfitAndLoss(ledgers, groups, stockItems, vouchers, upToDate);
  const balances = calculateAllLedgerBalances(ledgers, vouchers, upToDate);

  let capitalAccountPaise = 0;
  const capitalItems: { name: string; amountPaise: number }[] = [];
  let loansLiabilityPaise = 0;
  let sundryCreditorsPaise = 0;
  let dutiesAndTaxesPaise = 0;
  let dutiesAndTaxesItcPaise = 0;

  let fixedAssetsPaise = 0;
  let investmentsPaise = 0;
  let sundryDebtorsPaise = 0;
  let bankAccountsPaise = 0;
  let cashInHandPaise = 0;

  for (const ledger of ledgers) {
    const b = balances[ledger.id];
    if (!b || b.closingBalancePaise === 0) continue;

    switch (ledger.groupId) {
      case 'grp_capital':
        capitalAccountPaise += b.closingBalancePaise;
        capitalItems.push({ name: ledger.name, amountPaise: b.closingBalancePaise });
        break;
      case 'grp_loans_liab':
        loansLiabilityPaise += b.closingBalancePaise;
        break;
      case 'grp_sundry_creditors':
        sundryCreditorsPaise += b.closingBalancePaise;
        break;
      case 'grp_duties_taxes':
        if (b.closingType === 'Cr') {
          dutiesAndTaxesPaise += b.closingBalancePaise;
        } else {
          dutiesAndTaxesItcPaise += b.closingBalancePaise;
        }
        break;
      case 'grp_fixed_assets':
        fixedAssetsPaise += b.closingBalancePaise;
        break;
      case 'grp_investments':
        investmentsPaise += b.closingBalancePaise;
        break;
      case 'grp_sundry_debtors':
        sundryDebtorsPaise += b.closingBalancePaise;
        break;
      case 'grp_bank_accounts':
        bankAccountsPaise += b.closingBalancePaise;
        break;
      case 'grp_cash_in_hand':
        cashInHandPaise += b.closingBalancePaise;
        break;
    }
  }

  const totalLiabilitiesPaise = 
    capitalAccountPaise + 
    pnl.netProfitPaise + 
    loansLiabilityPaise + 
    sundryCreditorsPaise + 
    dutiesAndTaxesPaise;

  const totalAssetsPaise = 
    fixedAssetsPaise + 
    investmentsPaise + 
    pnl.closingStockPaise + 
    sundryDebtorsPaise + 
    bankAccountsPaise + 
    cashInHandPaise + 
    dutiesAndTaxesItcPaise;

  const differencePaise = Math.abs(totalLiabilitiesPaise - totalAssetsPaise);

  return {
    liabilities: {
      capitalAccountPaise,
      capitalItems,
      netProfitPaise: pnl.netProfitPaise,
      loansLiabilityPaise,
      sundryCreditorsPaise,
      dutiesAndTaxesPaise,
      totalLiabilitiesPaise
    },
    assets: {
      fixedAssetsPaise,
      investmentsPaise,
      closingStockPaise: pnl.closingStockPaise,
      sundryDebtorsPaise,
      bankAccountsPaise,
      cashInHandPaise,
      dutiesAndTaxesItcPaise,
      totalAssetsPaise
    },
    differencePaise,
    isBalanced: differencePaise === 0
  };
}
