import type { SqliteDatabase } from '../../db/types';
import { generateTrialBalanceReport } from './trialBalanceReport';
import { generateProfitAndLossReport } from './pnlReport';
import { 
  mapLedgersToStatementLines, 
  GroupMappingInput, 
  LedgerMappingInput,
  UnmappedAccount,
  ResolvedLedgerMapping
} from '../statementMapping';

export interface IcaiReportLine {
  lineCode: string;
  label: string;
  parentLineCode: string | null;
  section: string;
  sortOrder: number;
  noteNo: string | null;
  formula: string | null;
  currentAmountPaise: number;
  previousAmountPaise: number;
  isHeader?: boolean;
  isTotal?: boolean;
  ledgers?: Array<{ name: string; amountPaise: number; isOppositeBalance?: boolean }>;
}

export interface IcaiBalanceSheetResult {
  formatCode: string;
  asAtDate: string;
  lines: IcaiReportLine[];
  totalEquityAndLiabilitiesPaise: number;
  totalAssetsPaise: number;
  differencePaise: number;
  isBalanced: boolean;
  unmappedAccounts: UnmappedAccount[];
}

export interface IcaiProfitAndLossResult {
  formatCode: string;
  fromDate?: string;
  toDate?: string;
  lines: IcaiReportLine[];
  netProfitPaise: number;
  unmappedAccounts: UnmappedAccount[];
}

function evaluateFormula(formula: string, lineValues: Record<string, number>): number {
  try {
    const expr = formula.replace(/([A-Z0-9_.]+)/g, (match) => {
      return String(lineValues[match] || 0);
    });
    // expr now contains only digits, +, -, *, /, and spaces
    if (/^[0-9+\-*/().\s]+$/.test(expr)) {
      return Math.round(Function(`'use strict'; return (${expr})`)() || 0);
    }
  } catch {}
  return 0;
}

export function generateIcaiBalanceSheetReport(
  db: SqliteDatabase,
  filter?: { fromDate?: string; toDate?: string }
): IcaiBalanceSheetResult {
  const pnl = generateProfitAndLossReport(db, filter);
  const tb = generateTrialBalanceReport(db, filter);
  const tbMap = new Map(tb.items.map((i) => [i.ledgerId, i]));

  const formatRows = db.prepare(`
    SELECT statement_format FROM entity_profile LIMIT 1
  `).get() as { statement_format: string } | undefined;
  const formatCode = formatRows?.statement_format || 'ICAI_NCE';

  const fsLines = db.prepare(`
    SELECT line_code, label, parent_line_code, section, sort_order, note_no, formula
    FROM fs_lines
    WHERE format_code = ? AND section IN ('BS_LIABILITY', 'BS_ASSET')
    ORDER BY sort_order ASC
  `).all(formatCode) as any[];

  const rawGroups = db.prepare('SELECT id, name, parent_group_id, nature, fs_line_code FROM account_groups').all() as GroupMappingInput[];
  const rawLedgers = db.prepare('SELECT id, name, group_id, fs_line_override, msme_status, maturity FROM ledgers WHERE is_active = 1').all() as any[];

  const ledgerInputs: LedgerMappingInput[] = rawLedgers.map((l) => {
    const item = tbMap.get(l.id);
    let balPaise = 0;
    let balType: 'Dr' | 'Cr' = 'Dr';
    if (item) {
      if (item.closingDrPaise > 0) {
        balPaise = item.closingDrPaise;
        balType = 'Dr';
      } else if (item.closingCrPaise > 0) {
        balPaise = item.closingCrPaise;
        balType = 'Cr';
      }
    }
    return { ...l, balancePaise: balPaise, balanceType: balType };
  });

  const allFsLines = db.prepare('SELECT line_code FROM fs_lines WHERE format_code = ?').all(formatCode) as Array<{ line_code: string }>;
  const validCodes = new Set(allFsLines.map((l) => l.line_code));
  const mappingRes = mapLedgersToStatementLines(ledgerInputs, rawGroups, validCodes);

  // Group mapped ledgers by effectiveLineCode
  const lineLedgersMap = new Map<string, Array<{ name: string; amountPaise: number; isOppositeBalance?: boolean }>>();
  for (const m of mappingRes.mappings) {
    if (!m.effectiveLineCode) continue;
    if (!lineLedgersMap.has(m.effectiveLineCode)) {
      lineLedgersMap.set(m.effectiveLineCode, []);
    }
    lineLedgersMap.get(m.effectiveLineCode)!.push({
      name: m.ledgerName,
      amountPaise: m.balancePaise,
      isOppositeBalance: m.isOppositeBalance
    });
  }

  const lineValues: Record<string, number> = {};

  // Seed leaf lines from mapping
  for (const line of fsLines) {
    if (!line.formula) {
      const mapped = mappingRes.lineBalances[line.line_code];
      let val = 0;
      if (line.section === 'BS_LIABILITY') {
        val = mapped ? mapped.crPaise - mapped.drPaise : 0;
      } else {
        val = mapped ? mapped.drPaise - mapped.crPaise : 0;
      }
      lineValues[line.line_code] = val;
    }
  }

  // Inject Reserves & Surplus (Reserves + Undistributed Surplus/Net Profit)
  lineValues['BS.L.OF.RES'] = (lineValues['BS.L.OF.RES'] || 0) + pnl.netProfitPaise;
  // Inject Inventories (Closing Stock)
  lineValues['BS.A.C.STK'] = (lineValues['BS.A.C.STK'] || 0) + pnl.closingStockPaise;

  // Evaluate formula lines in multi-pass to resolve hierarchical dependencies
  for (let pass = 0; pass < 4; pass++) {
    for (const line of fsLines) {
      if (line.formula) {
        lineValues[line.line_code] = evaluateFormula(line.formula, lineValues);
      }
    }
  }

  const resultLines: IcaiReportLine[] = fsLines.map((l) => {
    const isTot = l.line_code === 'BS.L.TOT' || l.line_code === 'BS.A.TOT';
    const isHdr = !l.parent_line_code && !isTot;
    return {
      lineCode: l.line_code,
      label: l.label,
      parentLineCode: l.parent_line_code,
      section: l.section,
      sortOrder: l.sort_order,
      noteNo: l.note_no,
      formula: l.formula,
      currentAmountPaise: lineValues[l.line_code] || 0,
      previousAmountPaise: 0,
      isHeader: isHdr,
      isTotal: isTot,
      ledgers: lineLedgersMap.get(l.line_code) || []
    };
  });

  const totalEquityAndLiabilitiesPaise = lineValues['BS.L.TOT'] || 0;
  const totalAssetsPaise = lineValues['BS.A.TOT'] || 0;
  const differencePaise = Math.abs(totalEquityAndLiabilitiesPaise - totalAssetsPaise);

  return {
    formatCode,
    asAtDate: filter?.toDate || new Date().toISOString().slice(0, 10),
    lines: resultLines,
    totalEquityAndLiabilitiesPaise,
    totalAssetsPaise,
    differencePaise,
    isBalanced: differencePaise === 0,
    unmappedAccounts: mappingRes.unmappedAccounts
  };
}

export function generateIcaiProfitAndLossReport(
  db: SqliteDatabase,
  filter?: { fromDate?: string; toDate?: string }
): IcaiProfitAndLossResult {
  const pnl = generateProfitAndLossReport(db, filter);
  const formatRows = db.prepare('SELECT statement_format FROM entity_profile LIMIT 1').get() as { statement_format: string } | undefined;
  const formatCode = formatRows?.statement_format || 'ICAI_NCE';

  const fsLines = db.prepare(`
    SELECT line_code, label, parent_line_code, section, sort_order, note_no, formula
    FROM fs_lines
    WHERE format_code = ? AND section IN ('PL_INCOME', 'PL_EXPENSE', 'PL_APPROPRIATION')
    ORDER BY sort_order ASC
  `).all(formatCode) as any[];

  const lineValues: Record<string, number> = {};

  // Standard line values from P&L calculation
  lineValues['PL.I.REV'] = pnl.salesTotalPaise + pnl.directIncomesPaise;
  lineValues['PL.II.OI'] = pnl.indirectIncomesPaise;
  lineValues['PL.III.TOT'] = lineValues['PL.I.REV'] + lineValues['PL.II.OI'];

  lineValues['PL.IV.COGS'] = pnl.openingStockPaise + pnl.purchasesTotalPaise + pnl.directExpensesPaise - pnl.closingStockPaise;
  lineValues['PL.IV.EMP'] = 0;
  lineValues['PL.IV.DEP'] = 0;
  lineValues['PL.IV.FIN'] = 0;
  lineValues['PL.IV.OTH'] = pnl.indirectExpensesPaise;
  lineValues['PL.IV.TOT'] = lineValues['PL.IV.COGS'] + lineValues['PL.IV.OTH'];

  lineValues['PL.V'] = lineValues['PL.III.TOT'] - lineValues['PL.IV.TOT'];
  lineValues['PL.VI'] = 0;
  lineValues['PL.VII'] = lineValues['PL.V'];
  lineValues['PL.VIII'] = 0;
  lineValues['PL.IX'] = lineValues['PL.VII'];
  lineValues['PL.X.PREM'] = 0;
  lineValues['PL.XI'] = lineValues['PL.IX'];
  lineValues['PL.XII'] = 0;
  lineValues['PL.XII.CUR'] = 0;
  lineValues['PL.XII.DEF'] = 0;
  lineValues['PL.XV'] = lineValues['PL.XI'] - lineValues['PL.XII'];

  // Evaluate formula lines in multi-pass
  for (let pass = 0; pass < 4; pass++) {
    for (const line of fsLines) {
      if (line.formula) {
        lineValues[line.line_code] = evaluateFormula(line.formula, lineValues);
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
    previousAmountPaise: 0,
    isHeader: !l.parent_line_code && l.line_code !== 'PL.XV',
    isTotal: l.line_code === 'PL.III.TOT' || l.line_code === 'PL.IV.TOT' || l.line_code === 'PL.XV'
  }));

  return {
    formatCode,
    fromDate: filter?.fromDate,
    toDate: filter?.toDate,
    lines: resultLines,
    netProfitPaise: lineValues['PL.XV'] || 0,
    unmappedAccounts: []
  };
}
