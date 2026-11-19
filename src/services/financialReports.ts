import { Ledger, AccountGroup, StockItem, Voucher } from '../types';
import { calculateAllLedgerBalances } from './accounting';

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

export function generateTrialBalance(
  ledgers: Ledger[], 
  groups: AccountGroup[], 
  vouchers: Voucher[],
  upToDate?: string
): TrialBalanceReport {
  const groupMap = new Map(groups.map(g => [g.id, g.name]));
  const balances = calculateAllLedgerBalances(ledgers, vouchers, upToDate);

  const items: TrialBalanceItem[] = [];
  let totalOpeningDrPaise = 0;
  let totalOpeningCrPaise = 0;
  let totalDebitPaise = 0;
  let totalCreditPaise = 0;
  let totalClosingDrPaise = 0;
  let totalClosingCrPaise = 0;

  for (const ledger of ledgers) {
    const b = balances[ledger.id];
    if (!b) continue;

    if (
      b.openingDrPaise === 0 &&
      b.openingCrPaise === 0 &&
      b.debitMovementPaise === 0 &&
      b.creditMovementPaise === 0
    ) {
      continue;
    }

    const item: TrialBalanceItem = {
      ledgerId: ledger.id,
      ledgerName: ledger.name,
      groupName: ledger.groupName || groupMap.get(ledger.groupId) || 'General',
      openingPaise: b.openingDrPaise > 0 ? b.openingDrPaise : b.openingCrPaise,
      openingType: b.openingDrPaise > 0 ? 'Dr' : 'Cr',
      debitPaise: b.debitMovementPaise,
      creditPaise: b.creditMovementPaise,
      closingDrPaise: b.closingType === 'Dr' ? b.closingBalancePaise : 0,
      closingCrPaise: b.closingType === 'Cr' ? b.closingBalancePaise : 0
    };

    items.push(item);

    totalOpeningDrPaise += b.openingDrPaise;
    totalOpeningCrPaise += b.openingCrPaise;
    totalDebitPaise += b.debitMovementPaise;
    totalCreditPaise += b.creditMovementPaise;
    totalClosingDrPaise += item.closingDrPaise;
    totalClosingCrPaise += item.closingCrPaise;
  }

  const isBalanced = totalClosingDrPaise === totalClosingCrPaise;

  return {
    items,
    totalOpeningDrPaise,
    totalOpeningCrPaise,
    totalDebitPaise,
    totalCreditPaise,
    totalClosingDrPaise,
    totalClosingCrPaise,
    isBalanced
  };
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

export function generateProfitAndLoss(
  ledgers: Ledger[], 
  groups: AccountGroup[], 
  stockItems: StockItem[], 
  vouchers: Voucher[],
  upToDate?: string
): ProfitAndLossReport {
  const groupMap = new Map(groups.map(g => [g.id, g]));
  const balances = calculateAllLedgerBalances(ledgers, vouchers, upToDate);

  let salesTotalPaise = 0;
  let purchasesTotalPaise = 0;
  let directExpensesPaise = 0;
  let directIncomesPaise = 0;
  let indirectExpensesPaise = 0;
  let indirectIncomesPaise = 0;

  const salesItems: { name: string; amountPaise: number }[] = [];
  const purchaseItems: { name: string; amountPaise: number }[] = [];
  const indirectExpenseItems: { name: string; amountPaise: number }[] = [];
  const indirectIncomeItems: { name: string; amountPaise: number }[] = [];

  for (const ledger of ledgers) {
    const b = balances[ledger.id];
    if (!b || b.closingBalancePaise === 0) continue;

    const grp = groupMap.get(ledger.groupId);
    if (!grp) continue;

    if (ledger.groupId === 'grp_sales_accounts' || grp.name === 'Sales Accounts') {
      salesTotalPaise += b.closingBalancePaise;
      salesItems.push({ name: ledger.name, amountPaise: b.closingBalancePaise });
    } else if (ledger.groupId === 'grp_purchase_accounts' || grp.name === 'Purchase Accounts') {
      purchasesTotalPaise += b.closingBalancePaise;
      purchaseItems.push({ name: ledger.name, amountPaise: b.closingBalancePaise });
    } else if (ledger.groupId === 'grp_direct_expenses' || grp.name === 'Direct Expenses') {
      directExpensesPaise += b.closingBalancePaise;
    } else if (ledger.groupId === 'grp_direct_incomes' || grp.name === 'Direct Incomes') {
      directIncomesPaise += b.closingBalancePaise;
    } else if (ledger.groupId === 'grp_indirect_expenses' || grp.name === 'Indirect Expenses') {
      indirectExpensesPaise += b.closingBalancePaise;
      indirectExpenseItems.push({ name: ledger.name, amountPaise: b.closingBalancePaise });
    } else if (ledger.groupId === 'grp_indirect_incomes' || grp.name === 'Indirect Incomes') {
      indirectIncomesPaise += b.closingBalancePaise;
      indirectIncomeItems.push({ name: ledger.name, amountPaise: b.closingBalancePaise });
    }
  }

  let openingStockPaise = 0;
  let closingStockPaise = 0;

  for (const item of stockItems) {
    openingStockPaise += item.openingValuePaise;
    let currentQty = item.openingQty;
    for (const vch of vouchers) {
      if (upToDate && vch.date > upToDate) continue;
      if (vch.stockEntries) {
        for (const se of vch.stockEntries) {
          if (se.itemId === item.id) {
            if (vch.voucherType === 'Sales') {
              currentQty -= se.qty;
            } else if (vch.voucherType === 'Purchase') {
              currentQty += se.qty;
            }
          }
        }
      }
    }
    const val = Math.max(0, currentQty) * item.standardPurchasePricePaise;
    closingStockPaise += val;
  }

  const tradingCredit = salesTotalPaise + directIncomesPaise + closingStockPaise;
  const tradingDebit = openingStockPaise + purchasesTotalPaise + directExpensesPaise;
  const grossProfitPaise = tradingCredit - tradingDebit;
  const netProfitPaise = grossProfitPaise + indirectIncomesPaise - indirectExpensesPaise;

  return {
    salesTotalPaise,
    directIncomesPaise,
    closingStockPaise,
    openingStockPaise,
    purchasesTotalPaise,
    directExpensesPaise,
    grossProfitPaise,
    indirectIncomesPaise,
    indirectExpensesPaise,
    netProfitPaise,
    salesItems,
    purchaseItems,
    indirectExpenseItems,
    indirectIncomeItems
  };
}

export * from './balanceSheet';
