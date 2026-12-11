import type { SqliteDatabase } from '../../db/types';
import { generateProfitAndLossReport } from './pnlReport';
import { getFormatKeys } from './statementFormatKeys';
import { classifyPnlLedgers, evaluateIcaiFormula, resolvePreviousRange } from './icaiComparativeHelper';
import type { ReportLedgerBreakdownItem } from './types';
import type { IcaiProfitAndLossResult, IcaiReportLine } from './icaiReports';

export function generateIcaiProfitAndLossReport(
  db: SqliteDatabase,
  filter?: { fromDate?: string; toDate?: string; _skipPrevious?: boolean }
): IcaiProfitAndLossResult {
  const pnl = generateProfitAndLossReport(db, filter);
  const buckets = classifyPnlLedgers(pnl);
  const formatRows = db.prepare('SELECT statement_format FROM entity_profile LIMIT 1').get() as { statement_format: string } | undefined;
  const formatCode = formatRows?.statement_format || 'ICAI_NCE';

  const fsLines = db.prepare(`
    SELECT line_code, label, parent_line_code, section, sort_order, note_no, formula
    FROM fs_lines
    WHERE format_code = ? AND section IN ('PL_INCOME', 'PL_EXPENSE', 'PL_APPROPRIATION')
    ORDER BY sort_order ASC
  `).all(formatCode) as any[];

  const lineValues: Record<string, number> = {};
  const keys = getFormatKeys(formatCode);
  const lineLedgersMap: Record<string, ReportLedgerBreakdownItem[]> = {
    [keys.plRevLine]: buckets.revLedgers,
    [keys.plOtherIncLine]: buckets.otherIncLedgers,
    [keys.plCogsLine]: buckets.cogsLedgers,
    'PL.IV.EMP': buckets.empLedgers,
    'PL.IV.DEP': buckets.depLedgers,
    'PL.IV.FIN': buckets.finLedgers,
    [keys.plOtherExpLine]: buckets.othLedgers,
    'PL.X.PREM': buckets.premLedgers,
    'PL.XII': buckets.taxLedgers
  };

  const cogsNet =
    pnl.openingStockPaise + pnl.purchasesTotalPaise + pnl.directExpensesPaise + buckets.extraCogsPaise - pnl.closingStockPaise;

  if (formatCode === 'ICAI_NCE') {
    lineValues['PL.I.REV'] = buckets.revPaise;
    lineValues['PL.II.OI'] = buckets.otherIncPaise;
    lineValues['PL.III.TOT'] = lineValues['PL.I.REV'] + lineValues['PL.II.OI'];

    lineValues['PL.IV.COGS'] = cogsNet;
    lineValues['PL.IV.EMP'] = buckets.empPaise;
    lineValues['PL.IV.DEP'] = buckets.depPaise;
    lineValues['PL.IV.FIN'] = buckets.finPaise;
    lineValues['PL.IV.OTH'] = buckets.othPaise;
    lineValues['PL.IV.TOT'] =
      lineValues['PL.IV.COGS'] +
      lineValues['PL.IV.EMP'] +
      lineValues['PL.IV.DEP'] +
      lineValues['PL.IV.FIN'] +
      lineValues['PL.IV.OTH'];

    lineValues['PL.V'] = lineValues['PL.III.TOT'] - lineValues['PL.IV.TOT'];
    lineValues['PL.VI'] = 0;
    lineValues['PL.VII'] = lineValues['PL.V'];
    lineValues['PL.VIII'] = 0;
    lineValues['PL.IX'] = lineValues['PL.VII'];
    lineValues['PL.X.PREM'] = buckets.premPaise;
    lineValues['PL.XI'] = lineValues['PL.IX'] - lineValues['PL.X.PREM'];
    lineValues['PL.XII'] = buckets.taxPaise;
    lineValues['PL.XII.CUR'] = buckets.taxPaise;
    lineValues['PL.XII.DEF'] = 0;
    lineValues['PL.XV'] = lineValues['PL.XI'] - lineValues['PL.XII'];
  } else {
    lineValues[keys.plRevLine] = buckets.revPaise;
    lineValues[keys.plOtherIncLine] = buckets.otherIncPaise;
    lineValues[keys.plCogsLine] = cogsNet;
    lineValues[keys.plOtherExpLine] = pnl.indirectExpensesPaise - buckets.extraCogsPaise;
    lineLedgersMap[keys.plOtherExpLine] = pnl.indirectExpenseItems.filter((i) => !i.fsLineCode?.includes('.COGS'));
  }

  for (let pass = 0; pass < 4; pass++) {
    for (const line of fsLines) {
      if (line.formula) {
        lineValues[line.line_code] = evaluateIcaiFormula(line.formula, lineValues);
      }
    }
  }

  let prevMap: Record<string, number> = {};
  if (!filter?._skipPrevious) {
    const prevRange = resolvePreviousRange(db, filter);
    if (prevRange) {
      try {
        const prevPnl = generateIcaiProfitAndLossReport(db, { ...prevRange, _skipPrevious: true });
        prevMap = Object.fromEntries(prevPnl.lines.map((l) => [l.lineCode, l.currentAmountPaise]));
      } catch {
        prevMap = {};
      }
    }
  }

  const resultLines: IcaiReportLine[] = fsLines.map((l) => ({
    lineCode: l.line_code,
    label: l.label,
    parentLineCode: l.parent_line_code,
    section: l.section,
    sortOrder: l.sort_order,
    noteNo: l.note_no,
    formula: l.formula,
    currentAmountPaise: lineValues[l.line_code] || 0,
    previousAmountPaise: prevMap[l.line_code] || 0,
    isHeader: !l.parent_line_code && l.line_code !== keys.plNetLine,
    isTotal: l.line_code === keys.plIncTotalLine || l.line_code === keys.plExpTotalLine || l.line_code === keys.plNetLine,
    ledgers: lineLedgersMap[l.line_code] || []
  }));

  return {
    formatCode,
    fromDate: filter?.fromDate,
    toDate: filter?.toDate,
    lines: resultLines,
    groups: pnl.groups,
    netProfitPaise: lineValues[keys.plNetLine] ?? pnl.netProfitPaise,
    unmappedAccounts: []
  };
}
