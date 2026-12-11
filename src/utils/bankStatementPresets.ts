import { getDbBridge } from '../services/dbBridge';
import type { BankStatementLine } from './bankStatementMatcher';

function normalizeStatementDate(raw: string): string {
  const s = (raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dmy) {
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${year}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return s || new Date().toISOString().slice(0, 10);
}

export type BankStatementPresetId = 'AUTO' | 'HDFC' | 'SBI' | 'ICICI' | 'AXIS' | 'KOTAK';

export interface BankStatementPreset {
  id: BankStatementPresetId;
  label: string;
  dateCols: string[];
  descCols: string[];
  refCols: string[];
  withdrawalCols: string[];
  depositCols: string[];
}

export const BANK_STATEMENT_PRESETS: Record<BankStatementPresetId, BankStatementPreset> = {
  AUTO: {
    id: 'AUTO',
    label: 'Auto-Detect (Any Bank)',
    dateCols: ['txn date', 'transaction date', 'date', 'value date'],
    descCols: ['narration', 'description', 'particulars', 'transaction remarks', 'remarks'],
    refCols: ['chq./ref.no.', 'ref no./cheque no.', 'cheque number', 'ref', 'utr', 'chq'],
    withdrawalCols: ['withdrawal amt.', 'withdrawal amt(inr)', 'debit', 'withdrawal', 'dr'],
    depositCols: ['deposit amt.', 'deposit amt(inr)', 'credit', 'deposit', 'cr']
  },
  HDFC: {
    id: 'HDFC',
    label: 'HDFC Bank',
    dateCols: ['date', 'value dt'],
    descCols: ['narration', 'description'],
    refCols: ['chq./ref.no.', 'ref no'],
    withdrawalCols: ['withdrawal amt.', 'withdrawal amt', 'debit'],
    depositCols: ['deposit amt.', 'deposit amt', 'credit']
  },
  SBI: {
    id: 'SBI',
    label: 'State Bank of India (SBI)',
    dateCols: ['txn date', 'value date', 'date'],
    descCols: ['description', 'narration'],
    refCols: ['ref no./cheque no.', 'cheque no'],
    withdrawalCols: ['debit', 'withdrawal'],
    depositCols: ['credit', 'deposit']
  },
  ICICI: {
    id: 'ICICI',
    label: 'ICICI Bank',
    dateCols: ['transaction date', 'value date', 'date'],
    descCols: ['transaction remarks', 'particulars', 'description'],
    refCols: ['cheque number', 'tran id', 'ref'],
    withdrawalCols: ['withdrawal amount (inr )', 'withdrawal amount', 'debit', 'withdrawal'],
    depositCols: ['deposit amount (inr )', 'deposit amount', 'credit', 'deposit']
  },
  AXIS: {
    id: 'AXIS',
    label: 'Axis Bank',
    dateCols: ['tran date', 'date'],
    descCols: ['particulars', 'description'],
    refCols: ['chqno', 'cheque no', 'ref'],
    withdrawalCols: ['debit', 'withdrawal', 'dr'],
    depositCols: ['credit', 'deposit', 'cr']
  },
  KOTAK: {
    id: 'KOTAK',
    label: 'Kotak Mahindra Bank',
    dateCols: ['transaction date', 'date'],
    descCols: ['description', 'narration'],
    refCols: ['chq / ref no.', 'chq/ref no', 'ref'],
    withdrawalCols: ['debit', 'withdrawal'],
    depositCols: ['credit', 'deposit']
  }
};

export interface BankCategorizationRule {
  id: string;
  pattern: string;
  matchType: 'contains' | 'startsWith';
  direction: 'any' | 'withdrawal' | 'deposit';
  ledgerId: string;
  ledgerName: string;
  voucherType: 'Payment' | 'Receipt';
}

export interface CategorizedBankLine extends BankStatementLine {
  matchedRule?: BankCategorizationRule;
}

/** Zero-float rupee decimal string parser returning exact integer paise. */
export function parseRupeeStringToPaise(raw: string): number {
  const cleaned = String(raw || '')
    .replace(/[₹,\s]/g, '')
    .replace(/(cr|dr)$/i, '')
    .trim();
  if (!cleaned || cleaned === '-' || cleaned === '—') return 0;
  const negative = cleaned.startsWith('-');
  const unsigned = negative ? cleaned.slice(1) : cleaned;
  if (!/^\d+(\.\d+)?$/.test(unsigned)) return 0;
  const [rupeesPart, decPart = ''] = unsigned.split('.');
  const rupees = parseInt(rupeesPart, 10) || 0;
  const padded = (decPart + '000').slice(0, 3);
  let paise = parseInt(padded.slice(0, 2), 10) || 0;
  const thirdDigit = parseInt(padded[2], 10) || 0;
  if (thirdDigit >= 5) paise += 1;
  const total = rupees * 100 + paise;
  return negative ? -total : total;
}

function splitCsvRow(line: string): string[] {
  const cells: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  const lowered = headers.map((h) => h.trim().toLowerCase());
  for (const cand of candidates) {
    const exact = lowered.indexOf(cand);
    if (exact >= 0) return exact;
  }
  for (const cand of candidates) {
    const partial = lowered.findIndex((h) => h.includes(cand));
    if (partial >= 0) return partial;
  }
  return -1;
}

export function parseBankStatementWithPreset(
  source: string | { headers: string[]; rows: string[][] },
  presetId: BankStatementPresetId = 'AUTO'
): BankStatementLine[] {
  let headers: string[] = [];
  let dataRows: string[][] = [];

  if (typeof source === 'string') {
    const lines = source
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length <= 1) return [];
    headers = splitCsvRow(lines[0]);
    dataRows = lines.slice(1).map(splitCsvRow);
  } else {
    headers = source.headers || [];
    dataRows = source.rows || [];
  }

  const preset = BANK_STATEMENT_PRESETS[presetId] || BANK_STATEMENT_PRESETS.AUTO;
  const dateIdx = findColumnIndex(headers, preset.dateCols);
  const descIdx = findColumnIndex(headers, preset.descCols);
  const refIdx = findColumnIndex(headers, preset.refCols);
  const debitIdx = findColumnIndex(headers, preset.withdrawalCols);
  const creditIdx = findColumnIndex(headers, preset.depositCols);

  const parsed: BankStatementLine[] = [];
  dataRows.forEach((cols, idx) => {
    if (!cols || cols.length < 2) return;
    const rawDate = dateIdx >= 0 ? cols[dateIdx] : cols[0];
    const desc = descIdx >= 0 ? cols[descIdx] : cols[1] || '';
    const refNo = refIdx >= 0 ? cols[refIdx] : '';
    const withdrawalPaise = debitIdx >= 0 ? Math.abs(parseRupeeStringToPaise(cols[debitIdx] || '')) : 0;
    const depositPaise = creditIdx >= 0 ? Math.abs(parseRupeeStringToPaise(cols[creditIdx] || '')) : 0;
    if (withdrawalPaise === 0 && depositPaise === 0) return;
    parsed.push({
      id: `stmt-${idx + 1}`,
      date: normalizeStatementDate(String(rawDate || '')),
      description: String(desc || '').trim(),
      refNo: String(refNo || '').trim() || undefined,
      withdrawalPaise,
      depositPaise
    });
  });

  return parsed;
}

export function matchRuleToLine(
  line: BankStatementLine,
  rules: BankCategorizationRule[]
): BankCategorizationRule | undefined {
  const hay = (line.description || '').toLowerCase();
  const isWithdrawal = line.withdrawalPaise > 0;
  for (const rule of rules) {
    const needle = rule.pattern.trim().toLowerCase();
    if (!needle) continue;
    if (rule.direction === 'withdrawal' && !isWithdrawal) continue;
    if (rule.direction === 'deposit' && isWithdrawal) continue;
    const matches = rule.matchType === 'startsWith' ? hay.startsWith(needle) : hay.includes(needle);
    if (matches) return rule;
  }
  return undefined;
}

export function categorizeStatementLines(
  lines: BankStatementLine[],
  rules: BankCategorizationRule[]
): CategorizedBankLine[] {
  return lines.map((line) => ({
    ...line,
    matchedRule: matchRuleToLine(line, rules)
  }));
}

export async function loadBankRules(companyId?: string): Promise<BankCategorizationRule[]> {
  const db = getDbBridge();
  if (!db?.getAppSettings || !companyId) return [];
  try {
    const res = await db.getAppSettings();
    const raw = res?.success && res.data ? res.data[`bank_rules_${companyId}`] : null;
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveBankRules(
  companyId: string | undefined,
  rules: BankCategorizationRule[]
): Promise<void> {
  const db = getDbBridge();
  if (!db?.setAppSetting || !companyId) return;
  try {
    await db.setAppSetting(`bank_rules_${companyId}`, JSON.stringify(rules));
  } catch {
    // Non-blocking settings persistence
  }
}
