import { 
  Ledger, 
  Voucher, 
  VoucherEntry, 
  StockItem, 
  StockEntry, 
  AccountGroup 
} from '../types';

export interface DoubleEntryValidation {
  isBalanced: boolean;
  totalDrPaise: number;
  totalCrPaise: number;
  diffPaise: number;
}

export function validateDoubleEntry(entries: VoucherEntry[]): DoubleEntryValidation {
  let totalDrPaise = 0;
  let totalCrPaise = 0;

  for (const entry of entries) {
    const amt = Math.round(entry.amountPaise || 0);
    if (entry.type === 'Dr') {
      totalDrPaise += amt;
    } else {
      totalCrPaise += amt;
    }
  }

  const diffPaise = Math.abs(totalDrPaise - totalCrPaise);
  // Integer arithmetic: exact match
  const isBalanced = totalDrPaise > 0 && diffPaise === 0;

  return {
    isBalanced,
    totalDrPaise,
    totalCrPaise,
    diffPaise
  };
}

export interface GstCalculation {
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  grandTotalPaise: number;
}

export function calculateGst(
  taxablePaise: number, 
  gstRatePercent: number, 
  isInterState: boolean
): GstCalculation {
  const taxable = Math.round(taxablePaise || 0);
  const rate = gstRatePercent || 0;

  if (rate === 0 || taxable === 0) {
    return {
      taxablePaise: taxable,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0,
      totalTaxPaise: 0,
      grandTotalPaise: taxable
    };
  }

  if (isInterState) {
    const igst = Math.round((taxable * rate) / 100);
    return {
      taxablePaise: taxable,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: igst,
      totalTaxPaise: igst,
      grandTotalPaise: taxable + igst
    };
  } else {
    const halfRate = rate / 2;
    const cgst = Math.round((taxable * halfRate) / 100);
    const sgst = Math.round((taxable * halfRate) / 100);
    const totalTax = cgst + sgst;
    return {
      taxablePaise: taxable,
      cgstPaise: cgst,
      sgstPaise: sgst,
      igstPaise: 0,
      totalTaxPaise: totalTax,
      grandTotalPaise: taxable + totalTax
    };
  }
}

export interface LedgerBalance {
  ledgerId: string;
  ledgerName: string;
  groupId: string;
  openingDrPaise: number;
  openingCrPaise: number;
  debitMovementPaise: number;
  creditMovementPaise: number;
  closingBalancePaise: number;
  closingType: 'Dr' | 'Cr';
}

export function calculateAllLedgerBalances(
  ledgers: Ledger[], 
  vouchers: Voucher[],
  upToDate?: string
): Record<string, LedgerBalance> {
  const result: Record<string, LedgerBalance> = {};

  for (const ledger of ledgers) {
    const isDr = ledger.openingBalanceType === 'Dr';
    result[ledger.id] = {
      ledgerId: ledger.id,
      ledgerName: ledger.name,
      groupId: ledger.groupId,
      openingDrPaise: isDr ? ledger.openingBalancePaise : 0,
      openingCrPaise: !isDr ? ledger.openingBalancePaise : 0,
      debitMovementPaise: 0,
      creditMovementPaise: 0,
      closingBalancePaise: 0,
      closingType: 'Dr'
    };
  }

  for (const vch of vouchers) {
    if (upToDate && vch.date > upToDate) continue;

    for (const entry of vch.entries) {
      const b = result[entry.ledgerId];
      if (!b) continue;

      const amt = Math.round(entry.amountPaise || 0);
      if (entry.type === 'Dr') {
        b.debitMovementPaise += amt;
      } else {
        b.creditMovementPaise += amt;
      }
    }
  }

  for (const id in result) {
    const b = result[id];
    const totalDr = b.openingDrPaise + b.debitMovementPaise;
    const totalCr = b.openingCrPaise + b.creditMovementPaise;

    if (totalDr >= totalCr) {
      b.closingBalancePaise = totalDr - totalCr;
      b.closingType = 'Dr';
    } else {
      b.closingBalancePaise = totalCr - totalDr;
      b.closingType = 'Cr';
    }
  }

  return result;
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

    // Skip if all values zero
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
  grossProfitPaise: number; // positive = Profit, negative = Loss
  indirectIncomesPaise: number;
  indirectExpensesPaise: number;
  netProfitPaise: number;   // positive = Profit, negative = Loss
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

  // Stock valuation
  let openingStockPaise = 0;
  let closingStockPaise = 0;

  for (const item of stockItems) {
    openingStockPaise += item.openingValuePaise;
    // Calculate current qty based on sales and purchases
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
    qty: number;
    unitSymbol: string;
    taxablePaise: number;
    gstRate: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    totalPaise: number;
  }[];
}

export function generateGstSummary(vouchers: Voucher[]): GstSummaryReport {
  let outwardTaxablePaise = 0;
  let outwardCgstPaise = 0;
  let outwardSgstPaise = 0;
  let outwardIgstPaise = 0;
  let outwardInvoiceCount = 0;

  let inwardTaxablePaise = 0;
  let inwardCgstPaise = 0;
  let inwardSgstPaise = 0;
  let inwardIgstPaise = 0;
  let inwardInvoiceCount = 0;

  const hsnMap = new Map<string, {
    hsnCode: string;
    description: string;
    qty: number;
    unitSymbol: string;
    taxablePaise: number;
    gstRate: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    totalPaise: number;
  }>();

  for (const vch of vouchers) {
    if (vch.voucherType === 'Sales') {
      outwardInvoiceCount++;
      outwardTaxablePaise += vch.subtotalPaise || 0;
      outwardCgstPaise += vch.cgstTotalPaise || 0;
      outwardSgstPaise += vch.sgstTotalPaise || 0;
      outwardIgstPaise += vch.igstTotalPaise || 0;

      if (vch.stockEntries) {
        for (const se of vch.stockEntries) {
          const key = `${se.hsnCode}_${se.gstRatePercent}`;
          const existing = hsnMap.get(key) || {
            hsnCode: se.hsnCode,
            description: se.itemName,
            qty: 0,
            unitSymbol: se.unitSymbol,
            taxablePaise: 0,
            gstRate: se.gstRatePercent,
            cgstPaise: 0,
            sgstPaise: 0,
            igstPaise: 0,
            totalPaise: 0
          };
          existing.qty += se.qty;
          existing.taxablePaise += se.amountPaise;
          existing.cgstPaise += se.cgstPaise;
          existing.sgstPaise += se.sgstPaise;
          existing.igstPaise += se.igstPaise;
          existing.totalPaise += se.totalPaise;
          hsnMap.set(key, existing);
        }
      }
    } else if (vch.voucherType === 'Purchase') {
      inwardInvoiceCount++;
      inwardTaxablePaise += vch.subtotalPaise || 0;
      inwardCgstPaise += vch.cgstTotalPaise || 0;
      inwardSgstPaise += vch.sgstTotalPaise || 0;
      inwardIgstPaise += vch.igstTotalPaise || 0;
    }
  }

  const outwardTotalTaxPaise = outwardCgstPaise + outwardSgstPaise + outwardIgstPaise;
  const inwardTotalTaxPaise = inwardCgstPaise + inwardSgstPaise + inwardIgstPaise;

  const netCgstLiabilityPaise = outwardCgstPaise - inwardCgstPaise;
  const netSgstLiabilityPaise = outwardSgstPaise - inwardSgstPaise;
  const netIgstLiabilityPaise = outwardIgstPaise - inwardIgstPaise;
  const netTotalLiabilityPaise = outwardTotalTaxPaise - inwardTotalTaxPaise;

  return {
    outwardTaxablePaise,
    outwardCgstPaise,
    outwardSgstPaise,
    outwardIgstPaise,
    outwardTotalTaxPaise,
    outwardInvoiceCount,

    inwardTaxablePaise,
    inwardCgstPaise,
    inwardSgstPaise,
    inwardIgstPaise,
    inwardTotalTaxPaise,
    inwardInvoiceCount,

    netCgstLiabilityPaise,
    netSgstLiabilityPaise,
    netIgstLiabilityPaise,
    netTotalLiabilityPaise,

    hsnSummary: Array.from(hsnMap.values())
  };
}

export interface StockSummaryItem {
  id: string;
  name: string;
  alias?: string;
  hsnCode: string;
  unitSymbol: string;
  openingQty: number;
  openingValuePaise: number;
  inwardQty: number;
  inwardValuePaise: number;
  outwardQty: number;
  outwardValuePaise: number;
  closingQty: number;
  avgRatePaise: number;
  closingValuePaise: number;
}

export function generateStockSummary(
  stockItems: StockItem[], 
  vouchers: Voucher[]
): StockSummaryItem[] {
  const result: StockSummaryItem[] = [];

  for (const item of stockItems) {
    let inwardQty = 0;
    let inwardValuePaise = 0;
    let outwardQty = 0;
    let outwardValuePaise = 0;

    for (const vch of vouchers) {
      if (!vch.stockEntries) continue;
      for (const se of vch.stockEntries) {
        if (se.itemId === item.id) {
          if (vch.voucherType === 'Purchase') {
            inwardQty += se.qty;
            inwardValuePaise += se.amountPaise;
          } else if (vch.voucherType === 'Sales') {
            outwardQty += se.qty;
            outwardValuePaise += se.amountPaise;
          }
        }
      }
    }

    const closingQty = item.openingQty + inwardQty - outwardQty;
    const avgRatePaise = item.standardPurchasePricePaise || item.openingRatePaise;
    const closingValuePaise = Math.max(0, closingQty) * avgRatePaise;

    result.push({
      id: item.id,
      name: item.name,
      alias: item.alias,
      hsnCode: item.hsnCode,
      unitSymbol: item.unitSymbol,
      openingQty: item.openingQty,
      openingValuePaise: item.openingValuePaise,
      inwardQty,
      inwardValuePaise,
      outwardQty,
      outwardValuePaise,
      closingQty,
      avgRatePaise,
      closingValuePaise
    });
  }

  return result;
}
