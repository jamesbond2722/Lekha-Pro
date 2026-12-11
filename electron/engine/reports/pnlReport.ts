import type { SqliteDatabase } from '../../db/types';
import type { ProfitAndLossReport, ReportGroupMeta, ReportLedgerBreakdownItem } from './types';
import { generateTrialBalanceReport } from './trialBalanceReport';
import { generateStockSummaryReport } from './stockSummaryReport';
import { resolveGroupLineCode } from '../statementMapping';
import { BsGroupChainRow, collectGroupAncestorMeta } from './bsBucketClassifier';

export function generateProfitAndLossReport(
  db: SqliteDatabase,
  filter?: { fromDate?: string; toDate?: string }
): ProfitAndLossReport {
  const tb = generateTrialBalanceReport(db, filter);
  const tbMap = new Map(tb.items.map((item) => [item.ledgerId, item]));

  const rawGroups = db
    .prepare('SELECT id, name, parent_group_id, nature, fs_line_code FROM account_groups ORDER BY nature ASC, name ASC')
    .all() as BsGroupChainRow[];
  const groupsMap = new Map(rawGroups.map((g) => [g.id, g]));
  const groups: ReportGroupMeta[] = rawGroups.map((g) => ({
    id: g.id,
    name: g.name,
    parentGroupId: g.parent_group_id ?? null,
    fsLineCode: g.fs_line_code ?? null
  }));

  const ledgersWithGroups = db
    .prepare(`
      SELECT l.id, l.name, l.group_id, l.fs_line_override, g.name as group_name, g.nature, g.affects_gross_profit
      FROM ledgers l
      INNER JOIN account_groups g ON l.group_id = g.id
      WHERE l.is_active = 1
    `)
    .all() as any[];

  let salesTotalPaise = 0;
  let purchasesTotalPaise = 0;
  let directExpensesPaise = 0;
  let directIncomesPaise = 0;
  let indirectExpensesPaise = 0;
  let indirectIncomesPaise = 0;

  const salesItems: ReportLedgerBreakdownItem[] = [];
  const purchaseItems: ReportLedgerBreakdownItem[] = [];
  const directExpenseItems: ReportLedgerBreakdownItem[] = [];
  const directIncomeItems: ReportLedgerBreakdownItem[] = [];
  const indirectExpenseItems: ReportLedgerBreakdownItem[] = [];
  const indirectIncomeItems: ReportLedgerBreakdownItem[] = [];

  for (const l of ledgersWithGroups) {
    const item = tbMap.get(l.id);
    if (!item) continue;

    const effectiveLine = l.fs_line_override || resolveGroupLineCode(l.group_id, groupsMap);
    const isPlLine = Boolean(effectiveLine && (effectiveLine.startsWith('PL.') || effectiveLine.includes('.PL.') || effectiveLine.includes('.IE.')));
    if (!isPlLine && (l.nature === 'Asset' || l.nature === 'Liability')) continue;

    const isIncome =
      l.nature === 'Income' ||
      Boolean(effectiveLine && (effectiveLine.startsWith('PL.I.') || effectiveLine.startsWith('PL.II.') || effectiveLine.includes('.INC')));

    // Preserve Dr/Cr sign so returns/refunds reduce income or expense instead of flipping positive.
    const balancePaise = isIncome
      ? item.creditPaise - item.debitPaise
      : item.debitPaise - item.creditPaise;
    if (balancePaise === 0) continue;

    const { ids, namesLower } = collectGroupAncestorMeta(l.group_id, groupsMap);
    const has = (needle: string) => namesLower.some((n) => n.includes(needle));
    const row: ReportLedgerBreakdownItem = {
      ledgerId: l.id,
      name: l.name,
      amountPaise: balancePaise,
      groupId: l.group_id,
      groupName: l.group_name,
      fsLineCode: effectiveLine
    };

    if (isIncome) {
      if (l.affects_gross_profit === 1) {
        if (ids.has('grp_sales_accounts') || has('sales')) {
          salesTotalPaise += balancePaise;
          salesItems.push(row);
        } else {
          directIncomesPaise += balancePaise;
          directIncomeItems.push(row);
        }
      } else {
        indirectIncomesPaise += balancePaise;
        indirectIncomeItems.push(row);
      }
    } else {
      if (l.affects_gross_profit === 1) {
        if (ids.has('grp_purchase_accounts') || has('purchase')) {
          purchasesTotalPaise += balancePaise;
          purchaseItems.push(row);
        } else {
          directExpensesPaise += balancePaise;
          directExpenseItems.push(row);
        }
      } else {
        indirectExpensesPaise += balancePaise;
        indirectExpenseItems.push(row);
      }
    }
  }

  const stockSummary = generateStockSummaryReport(db, filter);
  const openingStockPaise = stockSummary.reduce((sum, s) => sum + (s.openingValuePaise || 0), 0);
  const closingStockPaise = stockSummary.reduce((sum, s) => sum + (s.closingValuePaise || 0), 0);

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
    directExpenseItems,
    directIncomeItems,
    indirectExpenseItems,
    indirectIncomeItems,
    groups
  };
}
