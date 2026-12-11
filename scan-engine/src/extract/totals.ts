// path: src/extract/totals.ts
import type { Issue, Totals, Field, Paise } from '../core/types';
import type { PageZones } from '../layout/zones';
import { findTotalsBlock } from './totalsBlock';
import { findHsnSummary } from './hsnSummary';
import { findAmountInWords } from './amountWords';

function ok<T>(value: T, confidence = 0.95, raw?: string): Field<T> {
  return { value, confidence, status: 'ok', raw };
}
function low<T>(value: T | null, raw?: string): Field<T> {
  return { value, confidence: 0.4, status: 'low', raw };
}
function missing<T>(raw?: string): Field<T> {
  return { value: null, confidence: 0, status: 'missing', raw };
}
function conflict<T>(a: T, b: T, raw?: string): Field<T> {
  return { value: null, confidence: 0.2, status: 'conflict', raw, alternatives: [
    { value: a, confidence: 0.5 }, { value: b, confidence: 0.5 },
  ] };
}

export interface TotalsExtractResult {
  totals: Totals;
  issues: Issue[];
}

export function extractTotals(zones: PageZones): TotalsExtractResult {
  const issues: Issue[] = [];
  const block = findTotalsBlock(zones);
  const words = findAmountInWords(zones);
  issues.push(...block.issues, ...words.issues);

  const byLabel = new Map<string, Paise[]>();
  for (const e of block.entries) {
    if (e.amountPaise === null) continue;
    const list = byLabel.get(e.normalizedLabel) ?? [];
    list.push(e.amountPaise);
    byLabel.set(e.normalizedLabel, list);
  }

  const taxable = pickValue(byLabel, ['total taxable value', 'taxable value', 'taxable total', 'sub total', 'subtotal']);
  const cgst = pickValue(byLabel, ['cgst', 'central tax']);
  const sgst = pickValue(byLabel, ['sgst', 'state tax']);
  const utgst = pickValue(byLabel, ['utgst', 'union territory tax']);
  const igst = pickValue(byLabel, ['igst', 'integrated tax']);
  const cess = pickValue(byLabel, ['cess']);
  const roundOff = pickValue(byLabel, ['round off', 'rounding', 'round off amount']);
  const grandCandidates = pickValue(byLabel, ['grand total', 'invoice total', 'net payable', 'total amount', 'total', 'total invoice value', 'amount after tax']);

  const sgstTotal = addNullable(sgst, utgst);

  const grandField: Field<Paise> = resolveGrandTotal(grandCandidates, issues);

  const hsn = findHsnSummary(zones);
  issues.push(...hsn.issues);

  const totals: Totals = {
    taxableTotal: toField(taxable),
    cgst: toField(cgst),
    sgst: toField(sgstTotal),
    igst: toField(igst),
    cess: toField(cess),
    roundOff: toField(roundOff),
    grandTotal: grandField,
    amountInWords: words.paise !== null ? ok(words.paise, 0.9, words.raw) : missing<Paise>(),
    hsnSummary: hsn.rows.length
      ? hsn.rows
          .filter(r => r.taxablePaise !== null && r.rateBp !== null)
          .map(r => ({ hsn: r.hsn, taxablePaise: r.taxablePaise!, gstRateBp: r.rateBp!, taxPaise: r.taxPaise ?? 0 }))
      : undefined,
  };

  return { totals, issues };
}

function pickValue(map: Map<string, Paise[]>, labels: string[]): { value: Paise | null; dup: Paise | null } {
  for (const l of labels) {
    const v = map.get(l);
    if (!v || !v.length) continue;
    const uniq = Array.from(new Set(v));
    if (uniq.length === 1) return { value: uniq[0], dup: null };
    return { value: null, dup: uniq[0], };
  }
  return { value: null, dup: null };
}

function toField(v: { value: Paise | null; dup: Paise | null }): Field<Paise> {
  if (v.dup !== null && v.value === null) return conflict<Paise>(v.dup, v.dup, 'multiple amounts under same label');
  if (v.value === null) return missing<Paise>();
  return ok(v.value);
}

function addNullable(a: { value: Paise | null; dup: Paise | null }, b: { value: Paise | null; dup: Paise | null }): { value: Paise | null; dup: Paise | null } {
  if (a.value === null && b.value === null) return { value: null, dup: null };
  if (a.value !== null && b.value === null) return a;
  if (a.value === null && b.value !== null) return b;
  return { value: (a.value ?? 0) + (b.value ?? 0), dup: null };
}

function resolveGrandTotal(
  g: { value: Paise | null; dup: Paise | null },
  issues: Issue[],
): Field<Paise> {
  if (g.value !== null) return ok(g.value);
  if (g.dup !== null) {
    issues.push({
      code: 'GRAND_TOTAL_AMBIGUOUS', severity: 'block',
      message: 'Multiple Grand Total values printed; a person must choose.',
    });
    return low<Paise>(g.dup, 'ambiguous');
  }
  issues.push({
    code: 'GRAND_TOTAL_MISSING', severity: 'block',
    message: 'Grand Total not found in the totals block.',
  });
  return missing<Paise>();
}
