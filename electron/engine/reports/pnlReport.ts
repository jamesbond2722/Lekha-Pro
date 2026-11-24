import type { SqliteDatabase } from '../../db/types';
import type { ProfitAndLossReport } from './types';
import { generateTrialBalanceReport } from './trialBalanceReport';

export function generateProfitAndLossReport(
  db: SqliteDatabase,
  filter?: { fromDate?: string; toDate?: string }
): ProfitAndLossReport {
  const tb = generateTrialBalanceReport(db, filter);
  const tbMap = new Map(tb.items.map((item) => [item.ledgerId, item]));

  const ledgersWithGroups = db.prepare(`
    SELECT l.id, l.name, l.group_id, g.name as group_name, g.nature, g.affects_gross_profit
    FROM ledgers l
    INNER JOIN account_groups g ON l.group_id = g.id
    WHERE l.is_active = 1
  `).all() as any[];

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

  for (const l of ledgersWithGroups) {
    const item = tbMap.get(l.id);
    if (!item) continue;

    // A Profit and Loss account is a PERIOD statement: it must use the movement
    // inside the chosen period, never the cumulative closing balance. Otherwise
    // a June P&L would repeat April and May.
    const balancePaise = Math.abs(item.debitPaise - item.creditPaise);
    if (balancePaise === 0) continue;

    const grpName = l.group_name.toLowerCase();

    if (grpName.includes('sales')) {
      salesTotalPaise += balancePaise;
      salesItems.push({ name: l.name, amountPaise: balancePaise });
    } else if (grpName.includes('purchase')) {
      purchasesTotalPaise += balancePaise;
      purchaseItems.push({ name: l.name, amountPaise: balancePaise });
    } else if (l.nature === 'Expense' && l.affects_gross_profit === 1) {
      directExpensesPaise += balancePaise;
    } else if (l.nature === 'Income' && l.affects_gross_profit === 1) {
      directIncomesPaise += balancePaise;
    } else if (l.nature === 'Expense' && l.affects_gross_profit === 0) {
      indirectExpensesPaise += balancePaise;
      indirectExpenseItems.push({ name: l.name, amountPaise: balancePaise });
    } else if (l.nature === 'Income' && l.affects_gross_profit === 0) {
      indirectIncomesPaise += balancePaise;
      indirectIncomeItems.push({ name: l.name, amountPaise: balancePaise });
    }
  }

  // Calculate Opening and Closing Stock directly from stock_items and stock_movements
  const stockItems = db.prepare('SELECT * FROM stock_items WHERE is_active = 1').all() as any[];

  let openingStockPaise = 0;
  let closingStockPaise = 0;

  const movementsStmt = db.prepare(`
    SELECT sm.movement_type, SUM(sm.qty_milli) as total_qty
    FROM stock_movements sm
    INNER JOIN vouchers v ON sm.voucher_id = v.id
    WHERE sm.item_id = ? AND v.is_cancelled = 0
    GROUP BY sm.movement_type
  `);

  for (const item of stockItems) {
    openingStockPaise += item.opening_value_paise || 0;

    let inwardQtyMilli = 0;
    let outwardQtyMilli = 0;

    const movs = movementsStmt.all(item.id) as any[];
    for (const m of movs) {
      if (m.movement_type === 'IN') inwardQtyMilli += m.total_qty;
      else if (m.movement_type === 'OUT') outwardQtyMilli += m.total_qty;
    }

    const netQtyMilli = (item.opening_qty_milli || 0) + inwardQtyMilli - outwardQtyMilli;
    const ratePaise = item.standard_purchase_rate_paise || item.opening_rate_paise || 0;
    const valPaise = Math.round((Math.max(0, netQtyMilli) * ratePaise) / 1000); // qty_milli is / 1000

    closingStockPaise += valPaise;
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
