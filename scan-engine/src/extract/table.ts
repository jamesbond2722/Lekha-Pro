// path: src/extract/table.ts
import type { Issue, ScanLine, Field, Paise, QtyMilli, Bp } from '../core/types';
import type { Line } from '../layout/lines';
import type { TableHeaderResult, DetectedColumn } from './tableHeader';
import type { TableEndResult } from './tableEnd';
import type { RawRow } from './rows';
import {
  readMoneyCell, readQtyCell, readBpCell, readHsnCell, readTextCell,
} from './cells';

function ok<T>(value: T, confidence = 0.95, raw?: string): Field<T> {
  return { value, confidence, status: 'ok', raw };
}
function low<T>(value: T | null, raw?: string): Field<T> {
  return { value, confidence: 0.4, status: 'low', raw };
}
function missing<T>(raw?: string): Field<T> {
  return { value: null, confidence: 0, status: 'missing', raw };
}
function repaired<T>(value: T, raw?: string): Field<T> {
  return { value, confidence: 0.7, status: 'repaired', raw };
}

export interface ExtractLinesResult {
  lines: ScanLine[];
  issues: Issue[];
}

export function extractLines(
  rows: RawRow[],
  header: TableHeaderResult,
): ExtractLinesResult {
  const issues: Issue[] = [];
  const lines: ScanLine[] = [];

  const colByType = indexCols(header.columns);

  for (const row of rows) {
    if (!row.lines.length) continue;
    const desc = joinDescription(row, colByType.description);
    if (!desc) {
      issues.push({
        code: 'ROW_NO_DESCRIPTION', severity: 'warn',
        message: `Row ${row.lineNo}: no description text found.`,
      });
    }

    const allWords = row.lines.flatMap(l => l.words);

    const hsnCell = colByType.hsn ? readHsnCell(allWords, colByType.hsn) : null;
    const qtyCell = colByType.qty ? readQtyCell(allWords, colByType.qty) : null;
    const unitCell = colByType.unit ? readTextCell(allWords, colByType.unit) : null;
    const rateCell = colByType.rate ? readMoneyCell(allWords, colByType.rate) : null;
    const discCell = colByType.discount ? readMoneyCell(allWords, colByType.discount) : null;
    const taxableCell = colByType.taxable ? readMoneyCell(allWords, colByType.taxable) : null;
    const taxRateCell = colByType.taxRate ? readBpCell(allWords, colByType.taxRate) : null;
    const cgstAmtCell = colByType.cgstAmt ? readMoneyCell(allWords, colByType.cgstAmt) : null;
    const sgstAmtCell = colByType.sgstAmt ? readMoneyCell(allWords, colByType.sgstAmt) : null;
    const igstAmtCell = colByType.igstAmt ? readMoneyCell(allWords, colByType.igstAmt) : null;
    const cessCell = colByType.cess ? readMoneyCell(allWords, colByType.cess) : null;
    const amountCell = colByType.amount ? readMoneyCell(allWords, colByType.amount) : null;

    const qtyMilli = buildQtyField(qtyCell);
    const ratePaise = buildMoneyField(rateCell);
    const taxableField = buildMoneyField(taxableCell);
    const amountField = buildMoneyField(amountCell);
    const discField = discCell ? buildMoneyField(discCell) : zeroField();

    const qtyNum = qtyMilli.value ?? 0;
    const rateNum = ratePaise.value ?? 0;
    const discNum = discField.value ?? 0;

    let taxableNum = taxableField.value;
    let taxableRepaired = false;
    if (taxableNum === null && qtyNum > 0 && rateNum > 0) {
      taxableNum = computeTaxable(qtyNum, rateNum, discNum);
      taxableRepaired = true;
    }

    const gstBp = taxRateCell?.bp ?? readBpFromCols(colByType, allWords);
    const cgst = buildMoneyField(cgstAmtCell);
    const sgst = buildMoneyField(sgstAmtCell);
    const igst = buildMoneyField(igstAmtCell);
    const cess = buildMoneyField(cessCell);

    let amountNum = amountField.value;
    let amountRepaired = false;
    if (amountNum === null && taxableNum !== null) {
      amountNum = taxableNum
        + (cgst.value ?? 0) + (sgst.value ?? 0) + (igst.value ?? 0) + (cess.value ?? 0);
      amountRepaired = true;
    }

    const taxField: Field<Bp> = gstBp !== null
      ? ok(gstBp)
      : missing<Bp>();

    const line: ScanLine = {
      lineNo: row.lineNo,
      where: { page: 0, x: row.where.top, y: row.where.top, w: 0, h: Math.max(1, row.where.bottom - row.where.top) },
      description: desc ? ok(desc) : missing<string>(),
      hsn: hsnCell?.hsn ? ok(hsnCell.hsn) : missing<string>(),
      qtyMilli: qtyMilli,
      unit: qtyCell?.unit ? ok(qtyCell.unit) : (unitCell?.text ? ok(unitCell.text) : missing<string>()),
      ratePaise: ratePaise,
      discountPaise: discField,
      taxableValuePaise: taxableRepaired && taxableNum !== null
        ? repaired<Paise>(taxableNum, `computed: qty*rate - disc`)
        : taxableField,
      gstRateBp: taxField,
      cgstPaise: cgst,
      sgstPaise: sgst,
      igstPaise: igst,
      cessPaise: cess,
      amountPaise: amountRepaired && amountNum !== null
        ? repaired<Paise>(amountNum, 'computed: taxable + taxes')
        : amountField,
    };

    lines.push(line);
  }

  return { lines, issues };
}

function indexCols(cols: DetectedColumn[]): Partial<Record<DetectedColumn['type'], DetectedColumn>> {
  const map: Partial<Record<DetectedColumn['type'], DetectedColumn>> = {};
  for (const c of cols) {
    if (!map[c.type]) map[c.type] = c;
  }
  return map;
}

function joinDescription(row: RawRow, descCol?: DetectedColumn): string | null {
  if (!descCol) {
    return row.lines.map(l => l.text).join(' ').replace(/\s+/g, ' ').trim() || null;
  }
  const parts: string[] = [];
  for (const ln of row.lines) {
    const band = ln.words
      .filter(w => w.x + w.w >= descCol.xStart - 4 && w.x <= descCol.xEnd + 4)
      .sort((a, b) => a.x - b.x)
      .map(w => w.text);
    if (band.length) parts.push(band.join(' '));
  }
  const joined = parts.join(' ').replace(/\s+/g, ' ').trim();
  return joined || null;
}

function buildQtyField(cell: ReturnType<typeof readQtyCell> | null): Field<QtyMilli> {
  if (!cell || cell.qtyMilli === null) return missing<QtyMilli>(cell?.raw);
  if (cell.repairs.length) return repaired<QtyMilli>(cell.qtyMilli, cell.raw);
  return ok(cell.qtyMilli, 0.95, cell.raw);
}

function buildMoneyField(cell: ReturnType<typeof readMoneyCell> | null): Field<Paise> {
  if (!cell || cell.paise === null) return missing<Paise>(cell?.raw);
  if (cell.repairs.length) return repaired<Paise>(cell.paise, cell.raw);
  return ok(cell.paise, 0.95, cell.raw);
}

function zeroField(): Field<Paise> {
  return ok<Paise>(0, 1, '0');
}

function readBpFromCols(
  cols: Partial<Record<DetectedColumn['type'], DetectedColumn>>,
  words: import('../core/types').Word[],
): Bp | null {
  const cgstRate = cols.cgstRate ? readBpCell(words, cols.cgstRate) : null;
  const sgstRate = cols.sgstRate ? readBpCell(words, cols.sgstRate) : null;
  const igstRate = cols.igstRate ? readBpCell(words, cols.igstRate) : null;
  if (igstRate?.bp != null) return igstRate.bp;
  if (cgstRate?.bp != null && sgstRate?.bp != null) return cgstRate.bp + sgstRate.bp;
  if (cgstRate?.bp != null) return cgstRate.bp * 2;
  return null;
}

function computeTaxable(qtyMilli: QtyMilli, ratePaise: Paise, discPaise: Paise): Paise {
  // qtyMilli is qty*1000; ratePaise is paise per unit.
  const product = Math.floor((qtyMilli * ratePaise + 500) / 1000);
  return Math.max(0, product - discPaise);
}
