import type { TrialBalanceGroupMeta, TrialBalanceItem } from '../types/reportTypes';
import type { BsView, PnlView } from '../components/reports/reportViewModels';
import type { IcaiReportLine } from '../../electron/engine/reports/icaiReports';
import { formatScaledPaise, SCALE_UNIT_LABELS, type ReportScaleFactor } from '../utils/formatters';
import {
  type BalanceSheetF12Config,
  type PnlF12Config,
  type TrialBalanceF12Config
} from './reportF12Config';
import {
  buildTrialBalanceTree,
  flattenTrialBalanceTree,
  sortTrialBalanceLedgers
} from './trialBalanceGrouping';
import { buildTFormatBalanceSheetRows } from './tformatReportRows';
import { buildTFormatPnlRows } from './tformatPnlRows';
import type { TFormatTreeRow } from './tformatTree';

export { buildDayBookExportData, buildLedgerStatementExportData } from './registerExportBuilders';

export interface ExportTablePayload {
  headers: string[];
  rows: Array<Array<string | number>>;
}

const fmtAmount = (paise: number, scale: ReportScaleFactor = 'actual') =>
  formatScaledPaise(paise, scale, false).replace(/,/g, '');

export function buildTrialBalanceExportData(params: {
  items: TrialBalanceItem[];
  groups?: TrialBalanceGroupMeta[];
  cfg: TrialBalanceF12Config;
  expandedGroups: Set<string>;
  showOpeningDiffRow?: boolean;
  totals?: {
    totalOpeningDrPaise: number;
    totalOpeningCrPaise: number;
    totalDebitPaise: number;
    totalCreditPaise: number;
    totalClosingDrPaise: number;
    totalClosingCrPaise: number;
  };
}): ExportTablePayload {
  const { items, groups, cfg, expandedGroups, showOpeningDiffRow = false, totals } = params;
  const unitTag = cfg.scale === 'actual' ? 'Rs' : SCALE_UNIT_LABELS[cfg.scale];
  const headers: string[] = [
    cfg.viewMode === 'group' ? 'Particulars (Group / Ledger)' : 'Particulars (Ledger)',
    cfg.viewMode === 'group' ? 'Row Type' : 'Group'
  ];
  if (cfg.showOpening) headers.push(`Opening Dr (${unitTag})`, `Opening Cr (${unitTag})`);
  if (cfg.showTransactions) {
    if (cfg.nettTransactionsOnly) headers.push(`Nett Transactions (${unitTag})`, 'Dr/Cr');
    else headers.push(`Debit (${unitTag})`, `Credit (${unitTag})`);
  }
  if (cfg.showClosing) headers.push(`Closing Dr (${unitTag})`, `Closing Cr (${unitTag})`);

  const buildRow = (
    name: string,
    secondCol: string,
    opDr: number,
    opCr: number,
    dr: number,
    cr: number,
    clDr: number,
    clCr: number
  ): Array<string | number> => {
    const r: Array<string | number> = [name, secondCol];
    if (cfg.showOpening) r.push(fmtAmount(opDr, cfg.scale), fmtAmount(opCr, cfg.scale));
    if (cfg.showTransactions) {
      if (cfg.nettTransactionsOnly) {
        const net = dr - cr;
        r.push(fmtAmount(Math.abs(net), cfg.scale), net === 0 ? '' : net > 0 ? 'Dr' : 'Cr');
      } else {
        r.push(fmtAmount(dr, cfg.scale), fmtAmount(cr, cfg.scale));
      }
    }
    if (cfg.showClosing) r.push(fmtAmount(clDr, cfg.scale), fmtAmount(clCr, cfg.scale));
    return r;
  };

  const rows: Array<Array<string | number>> = [];
  if (cfg.viewMode === 'group') {
    const tree = buildTrialBalanceTree(items, groups || [], cfg.sortBy);
    for (const row of flattenTrialBalanceTree(tree, expandedGroups, cfg.isDetailed)) {
      const indent = '  '.repeat(row.depth);
      if (row.kind === 'group') {
        const g = row.node;
        rows.push(
          buildRow(
            `${indent}${g.groupName}`,
            'Group Summary',
            g.openingDrPaise,
            g.openingCrPaise,
            g.debitPaise,
            g.creditPaise,
            g.closingDrPaise,
            g.closingCrPaise
          )
        );
      } else {
        const l = row.item;
        rows.push(
          buildRow(
            `${indent}${l.ledgerName}`,
            'Ledger',
            l.openingType === 'Dr' ? l.openingPaise : 0,
            l.openingType === 'Cr' ? l.openingPaise : 0,
            l.debitPaise,
            l.creditPaise,
            l.closingDrPaise,
            l.closingCrPaise
          )
        );
      }
    }
  } else {
    for (const l of sortTrialBalanceLedgers(items, cfg.sortBy)) {
      rows.push(
        buildRow(
          l.ledgerName,
          l.groupName,
          l.openingType === 'Dr' ? l.openingPaise : 0,
          l.openingType === 'Cr' ? l.openingPaise : 0,
          l.debitPaise,
          l.creditPaise,
          l.closingDrPaise,
          l.closingCrPaise
        )
      );
    }
  }

  let totOpDr = 0;
  let totOpCr = 0;
  let totDr = 0;
  let totCr = 0;
  let totClDr = 0;
  let totClCr = 0;
  for (const l of items) {
    if (l.openingType === 'Dr') totOpDr += l.openingPaise;
    else totOpCr += l.openingPaise;
    totDr += l.debitPaise;
    totCr += l.creditPaise;
    totClDr += l.closingDrPaise;
    totClCr += l.closingCrPaise;
  }
  const baseOpDr = totals ? totals.totalOpeningDrPaise : totOpDr;
  const baseOpCr = totals ? totals.totalOpeningCrPaise : totOpCr;
  const baseClDr = totals ? totals.totalClosingDrPaise : totClDr;
  const baseClCr = totals ? totals.totalClosingCrPaise : totClCr;
  const opDiff = baseOpDr - baseOpCr;
  const clDiff = baseClDr - baseClCr;
  const hasOpeningDiff = showOpeningDiffRow && opDiff !== 0 && clDiff === opDiff;
  const diffOpDr = hasOpeningDiff && opDiff < 0 ? Math.abs(opDiff) : 0;
  const diffOpCr = hasOpeningDiff && opDiff > 0 ? Math.abs(opDiff) : 0;
  if (hasOpeningDiff) {
    rows.push(buildRow('Difference in opening balances', '', diffOpDr, diffOpCr, 0, 0, diffOpDr, diffOpCr));
  }
  rows.push(buildRow('TOTAL (Filtered)', '', totOpDr + diffOpDr, totOpCr + diffOpCr, totDr, totCr, totClDr + diffOpDr, totClCr + diffOpCr));
  return { headers, rows };
}

function zipSideBySideTFormat(
  leftTitle: string,
  rightTitle: string,
  unitTag: string,
  leftRows: TFormatTreeRow[],
  rightRows: TFormatTreeRow[],
  scale: ReportScaleFactor,
  leftTotalLabel: string,
  leftTotalPaise: number,
  rightTotalLabel: string,
  rightTotalPaise: number
): ExportTablePayload {
  const maxLen = Math.max(leftRows.length, rightRows.length);
  const rows: Array<Array<string | number>> = [];
  for (let i = 0; i < maxLen; i++) {
    const l = leftRows[i];
    const r = rightRows[i];
    rows.push([
      l ? `${'  '.repeat(l.depth)}${l.label}` : '',
      l && l.amountPaise !== undefined ? fmtAmount(l.amountPaise, scale) : '',
      '',
      r ? `${'  '.repeat(r.depth)}${r.label}` : '',
      r && r.amountPaise !== undefined ? fmtAmount(r.amountPaise, scale) : ''
    ]);
  }
  rows.push([
    leftTotalLabel,
    fmtAmount(leftTotalPaise, scale),
    '',
    rightTotalLabel,
    fmtAmount(rightTotalPaise, scale)
  ]);
  return {
    headers: [leftTitle, `Amount (${unitTag})`, '', rightTitle, `Amount (${unitTag})`],
    rows
  };
}

export function buildBalanceSheetExportData(params: {
  icaiLines: IcaiReportLine[];
  cfg: BalanceSheetF12Config;
  expandedLines: Set<string>;
  tformatBs: BsView;
}): ExportTablePayload {
  const { icaiLines, cfg, expandedLines, tformatBs } = params;
  const unitTag = cfg.scale === 'actual' ? 'Rs' : SCALE_UNIT_LABELS[cfg.scale];

  if (cfg.format === 'tformat') {
    const { liabilityRows, assetRows } = buildTFormatBalanceSheetRows({
      bs: tformatBs,
      expandedIds: expandedLines,
      isDetailed: cfg.isDetailed,
      tr: (s) => s
    });
    return zipSideBySideTFormat(
      'Liabilities',
      'Assets',
      unitTag,
      liabilityRows,
      assetRows,
      cfg.scale,
      'TOTAL LIABILITIES',
      tformatBs.liabilities.totalLiabilitiesPaise,
      'TOTAL ASSETS',
      tformatBs.assets.totalAssetsPaise
    );
  }

  const rows: Array<Array<string | number>> = [];
  for (const line of icaiLines) {
    rows.push(['ICAI', line.isHeader ? 'Section' : line.isTotal ? 'Total' : 'Summary Line', line.label, fmtAmount(line.currentAmountPaise, cfg.scale)]);
    if ((cfg.isDetailed || expandedLines.has(line.lineCode)) && line.ledgers && line.ledgers.length > 0) {
      for (const l of line.ledgers) rows.push(['ICAI', 'Ledger', `  ${l.name}`, fmtAmount(l.amountPaise, cfg.scale)]);
    }
  }
  return { headers: ['Format', 'Level', 'Particulars', `Amount (${unitTag})`], rows };
}

export function buildPnlExportData(params: {
  icaiLines: IcaiReportLine[];
  cfg: PnlF12Config;
  pnl: PnlView;
  expandedLines?: Set<string>;
}): ExportTablePayload {
  const { icaiLines, cfg, pnl, expandedLines } = params;
  const unitTag = cfg.scale === 'actual' ? 'Rs' : SCALE_UNIT_LABELS[cfg.scale];

  if (cfg.format === 'tformat') {
    const { debitRows, creditRows } = buildTFormatPnlRows({
      pnl,
      cfg,
      expandedIds: expandedLines || new Set<string>(),
      tr: (s) => s
    });
    const totalDrPaise =
      pnl.openingStockPaise +
      pnl.purchasesTotalPaise +
      pnl.directExpensesPaise +
      pnl.indirectExpensesPaise +
      Math.max(0, pnl.netProfitPaise);
    const totalCrPaise =
      pnl.salesTotalPaise +
      (pnl.directIncomesPaise || 0) +
      pnl.closingStockPaise +
      (pnl.indirectIncomesPaise || 0) +
      (pnl.netProfitPaise < 0 ? Math.abs(pnl.netProfitPaise) : 0);
    return zipSideBySideTFormat(
      'Particulars (Dr / Expenses)',
      'Particulars (Cr / Income)',
      unitTag,
      debitRows,
      creditRows,
      cfg.scale,
      'TOTAL DEBIT',
      totalDrPaise,
      'TOTAL CREDIT',
      totalCrPaise
    );
  }

  const rows: Array<Array<string | number>> = [];
  for (const line of icaiLines) {
    rows.push(['ICAI', line.isHeader ? 'Section' : line.isTotal ? 'Total' : 'Summary Line', line.label, fmtAmount(line.currentAmountPaise, cfg.scale)]);
    if ((cfg.isDetailed || expandedLines?.has(line.lineCode)) && line.ledgers && line.ledgers.length > 0) {
      for (const l of line.ledgers) rows.push(['ICAI', 'Ledger', `  ${l.name}`, fmtAmount(l.amountPaise, cfg.scale)]);
    }
  }
  return { headers: ['Format', 'Level', 'Particulars', `Amount (${unitTag})`], rows };
}
