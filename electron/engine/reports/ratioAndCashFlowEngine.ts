import type { SqliteDatabase } from '../../db/types';
import { generateBalanceSheetReport } from './balanceSheetReport';
import { generateProfitAndLossReport } from './pnlReport';

export interface MonthlyCashFlowRow {
  monthKey: string;
  monthLabel: string;
  inflowPaise: number;
  outflowPaise: number;
  netFlowPaise: number;
}

export interface AccountingRatioItem {
  id: string;
  label: string;
  formula: string;
  displayValue: string;
  targetView: 'balanceSheet' | 'pnl' | 'stockSummary' | 'trialBalance';
}

export interface RatioAndCashFlowReport {
  workingCapitalPaise: number;
  cashAndBankPaise: number;
  currentAssetsPaise: number;
  currentLiabilitiesPaise: number;
  sundryDebtorsPaise: number;
  sundryCreditorsPaise: number;
  closingStockPaise: number;
  salesTotalPaise: number;
  grossProfitPaise: number;
  netProfitPaise: number;
  totalInflowPaise: number;
  totalOutflowPaise: number;
  netCashFlowPaise: number;
  ratios: AccountingRatioItem[];
  monthlyCashFlow: MonthlyCashFlowRow[];
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatRatio(num: number, den: number): string {
  if (den <= 0) return num > 0 ? '∞ : 1' : '0.00 : 1';
  return `${(num / den).toFixed(2)} : 1`;
}

function formatPercent(num: number, den: number): string {
  if (den <= 0) return '0.00%';
  return `${((num / den) * 100).toFixed(2)}%`;
}

export function generateRatioAndCashFlowReport(
  db: SqliteDatabase,
  filter?: { fromDate?: string; toDate?: string }
): RatioAndCashFlowReport {
  const pnl = generateProfitAndLossReport(db, filter);
  const bs = generateBalanceSheetReport(db, filter, !filter?.fromDate ? pnl : undefined);

  const cashAndBankPaise = (bs.assets.cashInHandPaise || 0) + (bs.assets.bankAccountsPaise || 0);
  const currentAssetsPaise =
    (bs.assets.closingStockPaise || 0) +
    (bs.assets.sundryDebtorsPaise || 0) +
    cashAndBankPaise +
    (bs.assets.dutiesAndTaxesItcPaise || 0) +
    (bs.assets.otherAssetsPaise || 0);

  const currentLiabilitiesPaise =
    (bs.liabilities.sundryCreditorsPaise || 0) +
    (bs.liabilities.dutiesAndTaxesPaise || 0) +
    (bs.liabilities.otherLiabilitiesPaise || 0);

  const workingCapitalPaise = currentAssetsPaise - currentLiabilitiesPaise;
  const quickAssetsPaise = currentAssetsPaise - (bs.assets.closingStockPaise || 0);
  const netWorthPaise = (bs.liabilities.capitalAccountPaise || 0) + (bs.liabilities.netProfitPaise || 0);

  const conds: string[] = ['v.is_cancelled = 0', 'COALESCE(v.is_optional, 0) = 0', 'l.is_bank_or_cash = 1'];
  const params: unknown[] = [];
  if (filter?.fromDate) {
    conds.push('v.date >= ?');
    params.push(filter.fromDate);
  }
  if (filter?.toDate) {
    conds.push('v.date <= ?');
    params.push(filter.toDate);
  }

  const flowRows = db
    .prepare(
      `SELECT substr(v.date, 1, 7) as mk,
              SUM(CASE WHEN ve.type = 'Dr' THEN ve.amount_paise ELSE 0 END) as inflow_paise,
              SUM(CASE WHEN ve.type = 'Cr' THEN ve.amount_paise ELSE 0 END) as outflow_paise
       FROM voucher_entries ve
       INNER JOIN vouchers v ON ve.voucher_id = v.id
       INNER JOIN ledgers l ON ve.ledger_id = l.id
       WHERE ${conds.join(' AND ')}
       GROUP BY substr(v.date, 1, 7)
       ORDER BY mk ASC`
    )
    .all(...params) as Array<{ mk: string; inflow_paise: number; outflow_paise: number }>;

  let totalInflowPaise = 0;
  let totalOutflowPaise = 0;
  const monthlyCashFlow: MonthlyCashFlowRow[] = flowRows.map((r) => {
    const inflow = r.inflow_paise || 0;
    const outflow = r.outflow_paise || 0;
    totalInflowPaise += inflow;
    totalOutflowPaise += outflow;
    const [yr, mo] = String(r.mk).split('-');
    const mIdx = Math.max(0, Math.min(11, parseInt(mo || '1', 10) - 1));
    return {
      monthKey: r.mk,
      monthLabel: `${MONTH_NAMES[mIdx]} ${yr}`,
      inflowPaise: inflow,
      outflowPaise: outflow,
      netFlowPaise: inflow - outflow
    };
  });

  const ratios: AccountingRatioItem[] = [
    {
      id: 'current_ratio',
      label: 'Current Ratio',
      formula: 'Current Assets ÷ Current Liabilities',
      displayValue: formatRatio(currentAssetsPaise, currentLiabilitiesPaise),
      targetView: 'balanceSheet'
    },
    {
      id: 'quick_ratio',
      label: 'Quick (Acid-Test) Ratio',
      formula: '(Current Assets − Closing Stock) ÷ Current Liabilities',
      displayValue: formatRatio(quickAssetsPaise, currentLiabilitiesPaise),
      targetView: 'balanceSheet'
    },
    {
      id: 'debt_equity',
      label: 'Debt / Equity Ratio',
      formula: 'Loans (Liability) ÷ Net Worth',
      displayValue: formatRatio(bs.liabilities.loansLiabilityPaise || 0, netWorthPaise),
      targetView: 'balanceSheet'
    },
    {
      id: 'gp_pct',
      label: 'Gross Profit Margin (%)',
      formula: 'Gross Profit ÷ Sales × 100',
      displayValue: formatPercent(pnl.grossProfitPaise, pnl.salesTotalPaise),
      targetView: 'pnl'
    },
    {
      id: 'np_pct',
      label: 'Net Profit Margin (%)',
      formula: 'Net Profit ÷ Sales × 100',
      displayValue: formatPercent(pnl.netProfitPaise, pnl.salesTotalPaise),
      targetView: 'pnl'
    },
    {
      id: 'receivable_days',
      label: 'Receivables Collection Period',
      formula: '(Sundry Debtors ÷ Sales) × 365 days',
      displayValue: pnl.salesTotalPaise > 0
        ? `${Math.round(((bs.assets.sundryDebtorsPaise || 0) / pnl.salesTotalPaise) * 365)} days`
        : '0 days',
      targetView: 'trialBalance'
    }
  ];

  return {
    workingCapitalPaise,
    cashAndBankPaise,
    currentAssetsPaise,
    currentLiabilitiesPaise,
    sundryDebtorsPaise: bs.assets.sundryDebtorsPaise || 0,
    sundryCreditorsPaise: bs.liabilities.sundryCreditorsPaise || 0,
    closingStockPaise: bs.assets.closingStockPaise || 0,
    salesTotalPaise: pnl.salesTotalPaise,
    grossProfitPaise: pnl.grossProfitPaise,
    netProfitPaise: pnl.netProfitPaise,
    totalInflowPaise,
    totalOutflowPaise,
    netCashFlowPaise: totalInflowPaise - totalOutflowPaise,
    ratios,
    monthlyCashFlow
  };
}
