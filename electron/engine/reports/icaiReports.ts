import type { SqliteDatabase } from '../../db/types';
import { generateTrialBalanceReport } from './trialBalanceReport';
import { generateProfitAndLossReport } from './pnlReport';
import { 
  mapLedgersToStatementLines, 
  GroupMappingInput, 
  LedgerMappingInput,
  UnmappedAccount
} from '../statementMapping';
import { getFormatKeys } from './statementFormatKeys';
import { evaluateIcaiFormula, resolvePreviousRange } from './icaiComparativeHelper';
import type { ReportGroupMeta, ReportLedgerBreakdownItem } from './types';
export { generateIcaiProfitAndLossReport } from './icaiPnlReport';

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
  ledgers?: ReportLedgerBreakdownItem[];
}

export interface IcaiBalanceSheetResult {
  formatCode: string;
  asAtDate: string;
  lines: IcaiReportLine[];
  groups?: ReportGroupMeta[];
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
  groups?: ReportGroupMeta[];
  netProfitPaise: number;
  unmappedAccounts: UnmappedAccount[];
}

function evaluateFormula(formula: string, lineValues: Record<string, number>): number {
  return evaluateIcaiFormula(formula, lineValues);
}

export function generateIcaiBalanceSheetReport(
  db: SqliteDatabase,
  filter?: { fromDate?: string; toDate?: string; _skipPrevious?: boolean }
): IcaiBalanceSheetResult {
  const pnl = generateProfitAndLossReport(db, { toDate: filter?.toDate });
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
  const hasInventoryStock = (pnl.openingStockPaise || 0) !== 0 || (pnl.closingStockPaise || 0) !== 0;
  const groupById = new Map(rawGroups.map((g) => [g.id, g]));
  const stockGroupIds = new Set(
    rawGroups
      .filter((g) => {
        let cur: string | null | undefined = g.id;
        const seen = new Set<string>();
        while (cur && !seen.has(cur)) {
          seen.add(cur);
          const node = groupById.get(cur);
          if (!node) break;
          if (node.id === 'grp_stock_in_hand' || (node.name || '').toLowerCase() === 'stock-in-hand') return true;
          cur = node.parent_group_id;
        }
        return false;
      })
      .map((g) => g.id)
  );

  const ledgerInputs: LedgerMappingInput[] = rawLedgers
    .filter((l) => !(hasInventoryStock && stockGroupIds.has(l.group_id)))
    .map((l) => {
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
  const lineLedgersMap = new Map<string, ReportLedgerBreakdownItem[]>();
  for (const m of mappingRes.mappings) {
    if (!m.effectiveLineCode) continue;
    if (!lineLedgersMap.has(m.effectiveLineCode)) {
      lineLedgersMap.set(m.effectiveLineCode, []);
    }
    lineLedgersMap.get(m.effectiveLineCode)!.push({
      ledgerId: m.ledgerId,
      name: m.ledgerName,
      amountPaise: m.balancePaise,
      isOppositeBalance: m.isOppositeBalance,
      groupId: m.groupId,
      groupName: m.groupName
    });
  }

  const lineValues: Record<string, number> = {};
  const keys = getFormatKeys(formatCode);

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

  // Inject Reserves & Surplus / General Fund (Undistributed Surplus/Net Profit)
  lineValues[keys.bsReservesLine] = (lineValues[keys.bsReservesLine] || 0) + pnl.netProfitPaise;
  // Inject Inventories / Current Assets (Closing Stock)
  lineValues[keys.bsStockLine] = (lineValues[keys.bsStockLine] || 0) + pnl.closingStockPaise;

  // Evaluate formula lines in multi-pass to resolve hierarchical dependencies
  for (let pass = 0; pass < 4; pass++) {
    for (const line of fsLines) {
      if (line.formula) {
        lineValues[line.line_code] = evaluateFormula(line.formula, lineValues);
      }
    }
  }

  let prevMap: Record<string, number> = {};
  if (!filter?._skipPrevious) {
    const prevRange = resolvePreviousRange(db, filter);
    if (prevRange) {
      try {
        const prevBs = generateIcaiBalanceSheetReport(db, { ...prevRange, _skipPrevious: true });
        prevMap = Object.fromEntries(prevBs.lines.map((l) => [l.lineCode, l.currentAmountPaise]));
      } catch {
        prevMap = {};
      }
    }
  }

  const resultLines: IcaiReportLine[] = fsLines.map((l) => {
    const isTot = l.line_code === keys.bsLiabTotalLine || l.line_code === keys.bsAssetTotalLine;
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
      previousAmountPaise: prevMap[l.line_code] || 0,
      isHeader: isHdr,
      isTotal: isTot,
      ledgers: lineLedgersMap.get(l.line_code) || []
    };
  });

  const totalEquityAndLiabilitiesPaise = lineValues[keys.bsLiabTotalLine] || 0;
  const totalAssetsPaise = lineValues[keys.bsAssetTotalLine] || 0;
  const differencePaise = Math.abs(totalEquityAndLiabilitiesPaise - totalAssetsPaise);

  return {
    formatCode,
    asAtDate: filter?.toDate || new Date().toISOString().slice(0, 10),
    lines: resultLines,
    groups: rawGroups.map((g) => ({
      id: g.id,
      name: g.name,
      parentGroupId: g.parent_group_id ?? null,
      fsLineCode: g.fs_line_code ?? null
    })),
    totalEquityAndLiabilitiesPaise,
    totalAssetsPaise,
    differencePaise,
    isBalanced: differencePaise === 0,
    unmappedAccounts: mappingRes.unmappedAccounts
  };
}
