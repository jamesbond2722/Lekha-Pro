// path: src/extract/totalsBlock.ts
import type { Issue, Word, BBox } from '../core/types';
import type { Line } from '../layout/lines';
import type { PageZones } from '../layout/zones';
import { parseMoney } from '../core/money';
import { parseRateBp } from '../core/qty';

export interface LabeledAmount {
  label: string;
  normalizedLabel: string;
  amountPaise: number | null;
  where?: BBox;
  raw: string;
}

export interface TotalsBlockResult {
  entries: LabeledAmount[];
  issues: Issue[];
}

const KNOWN_LABELS: string[] = [
  'total taxable value', 'taxable value', 'taxable total', 'sub total', 'subtotal',
  'cgst', 'central tax', 'sgst', 'state tax', 'utgst', 'union territory tax',
  'igst', 'integrated tax', 'cess',
  'round off', 'rounding', 'round off amount',
  'grand total', 'invoice total', 'net payable', 'total amount', 'total',
  'amount after tax', 'total invoice value',
];

export function findTotalsBlock(zones: PageZones): TotalsBlockResult {
  const issues: Issue[] = [];
  const anyZones = zones as any;
  const lines: Line[] = anyZones.totalsBlock?.lines ?? anyZones.lines ?? [];
  const topY = anyZones.totalsBlock?.top ?? 0;

  const entries: LabeledAmount[] = [];

  for (const ln of lines) {
    if (ln.y < topY - 2) continue;
    const words = [...ln.words].sort((a, b) => a.x - b.x);
    if (!words.length) continue;
    const amountCell = pickRightmostAmount(words);
    if (!amountCell) continue;
    const labelText = labelFromLeftWords(words, amountCell);
    if (!labelText) continue;
    const norm = normalizeLabel(labelText);
    if (!isKnownLabel(norm)) continue;
    const parsed = parseMoney(amountCell.text);
    entries.push({
      label: labelText,
      normalizedLabel: norm,
      amountPaise: parsed.paise,
      where: { page: 0, x: amountCell.x, y: amountCell.y, w: amountCell.w, h: amountCell.h },
      raw: amountCell.text,
    });
  }

  if (!entries.length) {
    issues.push({
      code: 'TOTALS_BLOCK_EMPTY', severity: 'warn',
      message: 'No totals labels with amounts were found in the totals zone.',
    });
  }

  return { entries, issues };
}

function pickRightmostAmount(words: Word[]): Word | null {
  for (let i = words.length - 1; i >= 0; i--) {
    const t = words[i].text.trim();
    if (!/\d/.test(t)) continue;
    if (parseMoney(t).paise !== null) return words[i];
  }
  return null;
}

function labelFromLeftWords(words: Word[], amountCell: Word): string {
  const parts: string[] = [];
  for (const w of words) {
    if (w === amountCell) continue;
    if (w.x >= amountCell.x - 4) break;
    if (!/\d/.test(w.text) || /%$/.test(w.text) || w.text === '@') parts.push(w.text);
  }
  return parts.join(' ').trim();
}

function normalizeLabel(s: string): string {
  return s
    .toLowerCase()
    .replace(/@\s*\d+(\.\d+)?\s*%/g, '')
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isKnownLabel(norm: string): boolean {
  for (const l of KNOWN_LABELS) {
    if (norm === l) return true;
    if (norm.startsWith(l + ' ')) return true;
    if (norm.endsWith(' ' + l)) return true;
  }
  return false;
}

export function parseLabelRate(label: string): number | null {
  const m = label.match(/@\s*(\d+(?:\.\d+)?)\s*%/);
  if (!m) return null;
  return parseRateBp(m[1] + '%').bp;
}
