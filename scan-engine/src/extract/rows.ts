// path: src/extract/rows.ts
import type { OcrPage, Issue } from '../core/types';
import type { Line } from '../layout/lines';
import type { TableHeaderResult } from './tableHeader';
import type { TableEndResult } from './tableEnd';

export interface RawRow {
  lineNo: number;
  serial?: number;
  lines: Line[];
  isContinuation: boolean;
  where: { top: number; bottom: number };
}

export interface SplitRowsResult {
  rows: RawRow[];
  issues: Issue[];
}

const SUBTOTAL_PATTERNS = [
  'sub total', 'subtotal', 'carried forward', 'carry forward',
  'b f', 'b/f', 'c/f', 'c/fwd', 'page total', 'total', 'grand total'
];

const QTY_UNIT_RE = /\b\d+(?:\.\d+)?\s*(?:pcs|nos|no|kg|kgs|gm|g|ltr|l|ml|mtr|m|box|boxes|pkt|bag|bags|set|sets|pair|doz|unit|units)\b/i;
const HSN_TOKEN_RE = /\b(?:\d{4}|\d{6}|\d{8})\b/;
const MONEY_TOKEN_RE = /\b\d{1,3}(?:,\d{2,3})*\.\d{2}\b/;

export function splitRows(
  _page: OcrPage,
  header: TableHeaderResult,
  end: TableEndResult,
  allLines: Line[]
): SplitRowsResult {
  const issues: Issue[] = [];
  const rows: RawRow[] = [];
  if (!header.headerRows.length) return { rows, issues };

  const headerY = header.headerRows[0].y;
  const headerH = header.headerRows[0].h || 12;
  const startY = headerY + headerH;
  const endY = end.endLineIndex >= 0 && end.endLineIndex < allLines.length
    ? allLines[end.endLineIndex].y
    : Number.POSITIVE_INFINITY;

  const body = allLines
    .filter((ln) => ln.y > startY && ln.y < endY)
    .sort((a, b) => a.y - b.y);

  const serialCol = header.columns.find((c) => c.type === 'serial');
  const descCol = header.columns.find((c) => c.type === 'description');
  const hsnCol = header.columns.find((c) => c.type === 'hsn');
  const amountCols = header.columns.filter((c) =>
    ['amount', 'taxable', 'total', 'rate'].includes(c.type)
  );

  const medianH = computeMedianHeight(body);

  let current: RawRow | null = null;
  let lineNo = 0;

  const startNewRow = (ln: Line, serial?: number) => {
    if (current) rows.push(current);
    lineNo++;
    current = {
      lineNo,
      serial,
      lines: [ln],
      isContinuation: false,
      where: { top: ln.y, bottom: ln.y + ln.h }
    };
  };

  for (const ln of body) {
    const norm = ln.text.toLowerCase().replace(/\s+/g, ' ').trim();
    if (isSubtotalRow(norm)) continue;
    if (!ln.words.length) continue;

    const serialVal = serialCol
      ? readSerial(ln, serialCol.xStart, serialCol.xEnd)
      : readLeadingSerial(ln, lineNo + 1);
    const numCells = countNumericCells(ln, header);
    const descPresent = descCol ? wordInBand(ln, descCol.xStart, descCol.xEnd) : true;
    const hasHsn = hsnCol ? hasHsnInBand(ln, hsnCol.xStart, hsnCol.xEnd) : HSN_TOKEN_RE.test(ln.text);
    const hasQtyUnit = QTY_UNIT_RE.test(ln.text);
    const hasAmount = hasMoneyInBands(ln, amountCols);

    // Signal 1: Explicit serial number always starts a new row
    if (serialVal !== undefined) {
      startNewRow(ln, serialVal);
      continue;
    }

    if (!current) {
      startNewRow(ln);
      continue;
    }

    const activeRow = current as RawRow;
    const currentHasData = rowHasNumericData(activeRow, header, amountCols);
    const verticalGap = ln.y - activeRow.where.bottom;
    const isLargeGap = medianH > 0 && verticalGap > medianH * 1.45;

    // Multi-signal boundary: start a new item row if this line carries item-level numeric/HSN/qty signals
    // and the current row already has item data (prevents collapsing multiple stock items into 1 line).
    const strongNewItemSignal =
      numCells >= 2 ||
      (currentHasData && (hasAmount || (hasHsn && descPresent) || (hasQtyUnit && descPresent))) ||
      (currentHasData && isLargeGap && descPresent && (numCells >= 1 || hasQtyUnit || hasHsn));

    if (strongNewItemSignal) {
      startNewRow(ln);
      continue;
    }

    // Otherwise treat as a wrapped continuation line of the current item description
    activeRow.lines.push(ln);
    activeRow.where.bottom = Math.max(activeRow.where.bottom, ln.y + ln.h);
  }
  if (current) rows.push(current);

  const emptyDesc = rows.filter(
    (r) => !descCol || !r.lines.some((ln) => wordInBand(ln, descCol.xStart, descCol.xEnd))
  );
  if (emptyDesc.length) {
    issues.push({
      code: 'ROW_MISSING_DESCRIPTION',
      severity: 'warn',
      message: `${emptyDesc.length} row(s) have no description text.`
    });
  }

  return { rows, issues };
}

function computeMedianHeight(lines: Line[]): number {
  const heights = lines.map((l) => l.h).filter((h) => h > 0).sort((a, b) => a - b);
  if (!heights.length) return 12;
  return heights[Math.floor(heights.length / 2)];
}

function isSubtotalRow(norm: string): boolean {
  if (!norm) return false;
  for (const p of SUBTOTAL_PATTERNS) {
    if (norm === p) return true;
    if (norm.startsWith(p + ' ')) return true;
    if (norm.endsWith(' ' + p)) return true;
  }
  return false;
}

function readSerial(ln: Line, x0: number, x1: number): number | undefined {
  for (const w of ln.words) {
    if (w.x + w.w < x0 - 6 || w.x > x1 + 6) continue;
    const t = w.text.trim().replace(/[.)]$/, '');
    if (!/^\d{1,3}$/.test(t)) continue;
    const n = parseInt(t, 10);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return undefined;
}

function readLeadingSerial(ln: Line, expectedNext: number): number | undefined {
  const first = ln.words[0]?.text?.trim().replace(/[.)]$/, '');
  if (!first || !/^\d{1,3}$/.test(first)) return undefined;
  const n = parseInt(first, 10);
  if (n === expectedNext && ln.words.length >= 2) return n;
  return undefined;
}

function wordInBand(ln: Line, x0: number, x1: number): boolean {
  return ln.words.some((w) => w.x + w.w >= x0 - 4 && w.x <= x1 + 4 && w.text.trim().length > 0);
}

function hasHsnInBand(ln: Line, x0: number, x1: number): boolean {
  return ln.words.some(
    (w) => w.x + w.w >= x0 - 6 && w.x <= x1 + 6 && HSN_TOKEN_RE.test(w.text.trim())
  );
}

function hasMoneyInBands(ln: Line, cols: Array<{ xStart: number; xEnd: number }>): boolean {
  if (cols.length === 0) return MONEY_TOKEN_RE.test(ln.text);
  for (const col of cols) {
    const w = ln.words.find((wd) => wd.x + wd.w >= col.xStart - 8 && wd.x <= col.xEnd + 8);
    if (w && MONEY_TOKEN_RE.test(w.text.trim())) return true;
  }
  return false;
}

function rowHasNumericData(
  row: RawRow,
  header: TableHeaderResult,
  amountCols: Array<{ xStart: number; xEnd: number }>
): boolean {
  return row.lines.some(
    (ln) => countNumericCells(ln, header) >= 1 || hasMoneyInBands(ln, amountCols) || QTY_UNIT_RE.test(ln.text)
  );
}

function countNumericCells(ln: Line, header: TableHeaderResult): number {
  let n = 0;
  for (const col of header.columns) {
    if (col.type === 'serial' || col.type === 'description') continue;
    const w = ln.words.find((wd) => wd.x + wd.w >= col.xStart - 6 && wd.x <= col.xEnd + 6);
    if (w && /\d/.test(w.text)) n++;
  }
  return n;
}
