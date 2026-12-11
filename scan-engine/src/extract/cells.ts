// path: src/extract/cells.ts
import type { Word, Bp, Paise, QtyMilli } from '../core/types';
import { parseMoney, repairNumericOcr } from '../core/money';
import { parseQtyMilli, parseRateBp } from '../core/qty';
import type { DetectedColumn } from './tableHeader';

export interface CellMoney { paise: Paise | null; repairs: string[]; raw: string }
export interface CellQty { qtyMilli: QtyMilli | null; unit: string | null; repairs: string[]; raw: string }
export interface CellBp { bp: Bp | null; repairs: string[]; raw: string }
export interface CellHsn { hsn: string | null; raw: string }
export interface CellText { text: string; raw: string }

export function wordsInBand(words: Word[], x0: number, x1: number): Word[] {
  return words
    .filter(w => w.x + w.w >= x0 - 4 && w.x <= x1 + 4)
    .sort((a, b) => a.x - b.x);
}

export function readMoneyCell(words: Word[], col: DetectedColumn): CellMoney {
  const band = wordsInBand(words, col.xStart, col.xEnd);
  const raw = band.map(w => w.text).join(' ').trim();
  if (!raw) return { paise: null, repairs: [], raw: '' };
  const repaired = repairNumericOcr(raw);
  const parsed = parseMoney(repaired.text);
  return { paise: parsed.paise, repairs: repaired.repairs.map(r => `${r.from}->${r.to}`), raw };
}

export function readQtyCell(words: Word[], col: DetectedColumn): CellQty {
  const band = wordsInBand(words, col.xStart, col.xEnd);
  const raw = band.map(w => w.text).join(' ').trim();
  if (!raw) return { qtyMilli: null, unit: null, repairs: [], raw: '' };
  const repaired = repairNumericOcr(raw);
  const parsed = parseQtyMilli(repaired.text);
  return { qtyMilli: parsed.qtyMilli, unit: parsed.unit, repairs: repaired.repairs.map(r => `${r.from}->${r.to}`), raw };
}

export function readBpCell(words: Word[], col: DetectedColumn): CellBp {
  const band = wordsInBand(words, col.xStart, col.xEnd);
  const raw = band.map(w => w.text).join(' ').trim();
  if (!raw) return { bp: null, repairs: [], raw: '' };
  const repaired = repairNumericOcr(raw);
  const bp = parseRateBp(repaired.text).bp;
  return { bp, repairs: repaired.repairs.map(r => `${r.from}->${r.to}`), raw };
}

export function readHsnCell(words: Word[], col: DetectedColumn): CellHsn {
  const band = wordsInBand(words, col.xStart, col.xEnd);
  const raw = band.map(w => w.text).join(' ').trim();
  if (!raw) return { hsn: null, raw: '' };
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return { hsn: null, raw };
  return { hsn: digits, raw };
}

export function readTextCell(words: Word[], col: DetectedColumn): CellText {
  const band = wordsInBand(words, col.xStart, col.xEnd);
  const text = band.map(w => w.text).join(' ').replace(/\s+/g, ' ').trim();
  return { text, raw: text };
}
