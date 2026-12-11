// path: src/extract/hsnSummary.ts
import type { Issue, Word, Bp } from '../core/types';
import type { Line } from '../layout/lines';
import type { PageZones } from '../layout/zones';
import { parseMoney } from '../core/money';
import { parseRateBp } from '../core/qty';
import { normalizeHsn } from '../gst/hsn';

export interface HsnRow {
  hsn: string;
  taxablePaise: number | null;
  rateBp: Bp | null;
  taxPaise: number | null;
}

export interface HsnSummaryResult {
  rows: HsnRow[];
  issues: Issue[];
}

const HEADER_HINTS = ['hsn', 'sac', 'taxable', 'rate', 'amount', 'tax'];

export function findHsnSummary(zones: PageZones): HsnSummaryResult {
  const issues: Issue[] = [];
  const anyZones = zones as any;
  const lines: Line[] = anyZones.lines ?? [];
  const rows: HsnRow[] = [];

  const startIdx = lines.findIndex(ln => {
    const t = ln.text.toLowerCase();
    return (t.includes('hsn') || t.includes('sac')) && HEADER_HINTS.some(h => t.includes(h));
  });

  if (startIdx < 0) {
    issues.push({
      code: 'HSN_SUMMARY_NOT_FOUND', severity: 'info',
      message: 'No HSN/tax summary table found on this page.',
    });
    return { rows, issues };
  }

  for (let i = startIdx + 1; i < lines.length; i++) {
    const ln = lines[i];
    const t = ln.text.toLowerCase();
    if (t.includes('grand total') || t.includes('declaration') || t.includes('amount in words')) break;
    const row = parseHsnRow(ln.words);
    if (row) rows.push(row);
  }

  return { rows, issues };
}

function parseHsnRow(words: Word[]): HsnRow | null {
  const sorted = [...words].sort((a, b) => a.x - b.x);
  const hsnWord = sorted.find(w => /^\d{4,8}$/.test(w.text.trim()));
  if (!hsnWord) return null;
  const hsn = normalizeHsn(hsnWord.text) ?? hsnWord.text.trim();
  const rest = sorted.filter(w => w !== hsnWord && /\d/.test(w.text));
  let taxable: number | null = null;
  let rate: Bp | null = null;
  let tax: number | null = null;

  for (const w of rest) {
    if (/^\d+(\.\d+)?\s*%$/.test(w.text)) {
      rate = parseRateBp(w.text).bp;
    } else if (parseMoney(w.text).paise !== null) {
      const p = parseMoney(w.text).paise!;
      if (taxable === null && (tax === null || p >= tax)) {
        taxable = p;
      } else if (tax === null) {
        tax = p;
      }
    }
  }
  if (taxable === null && tax === null) return null;
  return { hsn, taxablePaise: taxable, rateBp: rate, taxPaise: tax };
}
