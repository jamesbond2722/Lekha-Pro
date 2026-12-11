import type { SqliteDatabase } from '../../db/types';
import type { ProfitAndLossReport, ReportLedgerBreakdownItem } from './types';

export function evaluateIcaiFormula(formula: string, lineValues: Record<string, number>): number {
  try {
    const expr = formula.replace(/([A-Z0-9_.]+)/g, (match) => String(lineValues[match] || 0));
    if (/^[0-9+\-*/().\s]+$/.test(expr)) {
      return Math.round(Function(`'use strict'; return (${expr})`)() || 0);
    }
  } catch { /* ignore invalid formula */ }
  return 0;
}

export interface ClassifiedPnlBuckets {
  revPaise: number;
  revLedgers: ReportLedgerBreakdownItem[];
  otherIncPaise: number;
  otherIncLedgers: ReportLedgerBreakdownItem[];
  extraCogsPaise: number;
  cogsLedgers: ReportLedgerBreakdownItem[];
  empPaise: number;
  empLedgers: ReportLedgerBreakdownItem[];
  depPaise: number;
  depLedgers: ReportLedgerBreakdownItem[];
  finPaise: number;
  finLedgers: ReportLedgerBreakdownItem[];
  othPaise: number;
  othLedgers: ReportLedgerBreakdownItem[];
  premPaise: number;
  premLedgers: ReportLedgerBreakdownItem[];
  taxPaise: number;
  taxLedgers: ReportLedgerBreakdownItem[];
}

export function shiftIsoMinusOneYear(isoDate: string): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const year = Number(match[1]) - 1;
  const month = match[2];
  const day = match[2] === '02' && match[3] === '29' ? '28' : match[3];
  return `${String(year).padStart(4, '0')}-${month}-${day}`;
}

export function resolvePreviousRange(
  db: SqliteDatabase,
  filter?: { fromDate?: string; toDate?: string }
): { fromDate?: string; toDate: string } | null {
  let toDate = filter?.toDate;
  let fromDate = filter?.fromDate;
  if (!toDate) {
    try {
      const s = db.prepare("SELECT financial_year_start, financial_year_end FROM settings WHERE id = 'current'").get() as
        | { financial_year_start?: string; financial_year_end?: string }
        | undefined;
      toDate = s?.financial_year_end;
      if (!fromDate) fromDate = s?.financial_year_start;
    } catch {
      return null;
    }
  }
  if (!toDate) return null;
  return {
    fromDate: fromDate ? shiftIsoMinusOneYear(fromDate) : undefined,
    toDate: shiftIsoMinusOneYear(toDate)
  };
}

export function classifyPnlLedgers(pnl: ProfitAndLossReport): ClassifiedPnlBuckets {
  let empPaise = 0;
  let depPaise = 0;
  let finPaise = 0;
  let othPaise = 0;
  let extraCogsPaise = 0;
  let premPaise = 0;
  let taxPaise = 0;

  const empLedgers: ReportLedgerBreakdownItem[] = [];
  const depLedgers: ReportLedgerBreakdownItem[] = [];
  const finLedgers: ReportLedgerBreakdownItem[] = [];
  const othLedgers: ReportLedgerBreakdownItem[] = [];
  const extraCogsLedgers: ReportLedgerBreakdownItem[] = [];
  const premLedgers: ReportLedgerBreakdownItem[] = [];
  const taxLedgers: ReportLedgerBreakdownItem[] = [];

  for (const item of pnl.indirectExpenseItems) {
    const code = item.fsLineCode || '';
    if (code === 'PL.IV.EMP' || code === 'SCH3.PL.EMP' || code === 'TR.IE.EXP.EMP') {
      empPaise += item.amountPaise;
      empLedgers.push(item);
      continue;
    }
    if (code === 'PL.IV.DEP' || code === 'SCH3.PL.DEP' || code === 'TR.IE.EXP.DEP') {
      depPaise += item.amountPaise;
      depLedgers.push(item);
      continue;
    }
    if (code === 'PL.IV.FIN' || code === 'SCH3.PL.FIN' || code === 'TR.IE.EXP.FIN') {
      finPaise += item.amountPaise;
      finLedgers.push(item);
      continue;
    }
    if (code === 'PL.IV.COGS' || code === 'SCH3.PL.COGS') {
      extraCogsPaise += item.amountPaise;
      extraCogsLedgers.push(item);
      continue;
    }
    if (code === 'PL.X.PREM') {
      premPaise += item.amountPaise;
      premLedgers.push(item);
      continue;
    }
    if (code === 'PL.XII' || code === 'PL.XII.CUR' || code === 'PL.XII.DEF') {
      taxPaise += item.amountPaise;
      taxLedgers.push(item);
      continue;
    }

    const n = item.name.toLowerCase();
    if (/salary|salaries|wages|bonus|staff|payroll|employee|epf|esi/.test(n)) {
      empPaise += item.amountPaise;
      empLedgers.push(item);
    } else if (/depreciation|amorti[sz]ation/.test(n)) {
      depPaise += item.amountPaise;
      depLedgers.push(item);
    } else if (/interest|bank charge|finance cost|processing fee/.test(n)) {
      finPaise += item.amountPaise;
      finLedgers.push(item);
    } else {
      othPaise += item.amountPaise;
      othLedgers.push(item);
    }
  }

  const directExpRows =
    pnl.directExpenseItems && pnl.directExpenseItems.length > 0
      ? pnl.directExpenseItems
      : pnl.directExpensesPaise > 0
      ? [{ name: 'Direct Expenses', amountPaise: pnl.directExpensesPaise }]
      : [];

  const directIncRows =
    pnl.directIncomeItems && pnl.directIncomeItems.length > 0
      ? pnl.directIncomeItems
      : pnl.directIncomesPaise > 0
      ? [{ name: 'Direct Incomes', amountPaise: pnl.directIncomesPaise }]
      : [];

  const revLedgers: ReportLedgerBreakdownItem[] = [...pnl.salesItems, ...directIncRows];
  let revPaise = pnl.salesTotalPaise + pnl.directIncomesPaise;
  const otherIncLedgers: ReportLedgerBreakdownItem[] = [];
  let otherIncPaise = 0;

  for (const inc of pnl.indirectIncomeItems) {
    if (inc.fsLineCode === 'PL.I.REV' || inc.fsLineCode === 'SCH3.PL.REV') {
      revLedgers.push(inc);
      revPaise += inc.amountPaise;
    } else {
      otherIncLedgers.push(inc);
      otherIncPaise += inc.amountPaise;
    }
  }

  const cogsLedgers: ReportLedgerBreakdownItem[] = [
    ...(pnl.openingStockPaise > 0 ? [{ name: 'Opening Stock', amountPaise: pnl.openingStockPaise }] : []),
    ...pnl.purchaseItems,
    ...directExpRows,
    ...extraCogsLedgers,
    ...(pnl.closingStockPaise > 0 ? [{ name: 'Less: Closing Stock', amountPaise: pnl.closingStockPaise }] : [])
  ];

  return {
    revPaise,
    revLedgers,
    otherIncPaise,
    otherIncLedgers,
    extraCogsPaise,
    cogsLedgers,
    empPaise,
    empLedgers,
    depPaise,
    depLedgers,
    finPaise,
    finLedgers,
    othPaise,
    othLedgers,
    premPaise,
    premLedgers,
    taxPaise,
    taxLedgers
  };
}
