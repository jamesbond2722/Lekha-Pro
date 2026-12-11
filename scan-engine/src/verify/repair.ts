// path: src/verify/repair.ts
import type { ScanInvoice, Issue, ScanLine, Paise } from '../core/types';
import { runAllChecks, type AllChecksInput } from './checks';

export interface RepairSuggestion {
  field: string;
  oldValue: number | string | null;
  newValue: number | string;
  reason: string;
  passesBefore: number;
  passesAfter: number;
}

export interface RepairResult {
  invoice: ScanInvoice;
  applied: RepairSuggestion[];
  issues: Issue[];
  accepted: boolean;
}

const MAX_CHANGES = 2;

export function attemptRepairs(input: AllChecksInput): RepairResult {
  const base = input.invoice;
  const issues: Issue[] = [];
  const applied: RepairSuggestion[] = [];

  const baseline = countPassing(runAllChecks(input).results);

  const candidates: RepairSuggestion[] = [];
  candidates.push(...tryDecimalShift(base, baseline));
  candidates.push(...tryOcrLookalikes(base, baseline));
  candidates.push(...tryAltValues(base, baseline, input));

  for (const c of candidates) {
    c.passesAfter = countPassing(runAllChecks({ ...input, invoice: applySuggestion(base, c) }).results);
  }
  candidates.sort((a, b) => b.passesAfter - a.passesAfter);

  const totalBefore = baseline;
  let working = cloneInvoice(base);
  let changes = 0;
  let lastPasses = totalBefore;

  for (const c of candidates) {
    if (changes >= MAX_CHANGES) break;
    if (c.passesAfter <= lastPasses) continue;
    const next = applySuggestion(working, c);
    const nextInput: AllChecksInput = { ...input, invoice: next };
    const passes = countPassing(runAllChecks(nextInput).results);
    if (passes > lastPasses) {
      working = next;
      applied.push({ ...c, passesAfter: passes, passesBefore: lastPasses });
      lastPasses = passes;
      changes++;
    }
  }

  const tie = candidates.length > 1 && candidates[0].passesAfter === candidates[1].passesAfter
    && candidates[0].passesAfter > totalBefore;
  if (tie) {
    issues.push({
      code: 'REPAIR_AMBIGUOUS', severity: 'warn',
      message: 'Multiple repairs would improve checks equally; left to human.',
    });
    return { invoice: base, applied: [], issues, accepted: false };
  }

  for (const a of applied) {
    issues.push({
      code: 'REPAIRED', severity: 'info', field: a.field,
      message: `${a.field}: ${a.oldValue} -> ${a.newValue} (${a.reason})`,
    });
  }

  return { invoice: working, applied, issues, accepted: applied.length > 0 };
}

function countPassing(results: { passed: boolean }[]): number {
  return results.filter(r => r.passed).length;
}

function tryDecimalShift(inv: ScanInvoice, baseline: number): RepairSuggestion[] {
  const out: RepairSuggestion[] = [];
  for (const field of ['ratePaise', 'taxableValuePaise', 'amountPaise'] as const) {
    for (const l of inv.lines) {
      const v = l[field].value;
      if (v === null || v === 0) continue;
      out.push({ field: `line${l.lineNo}.${field}`, oldValue: v, newValue: v * 100, reason: 'decimal point moved right', passesBefore: baseline, passesAfter: baseline });
      out.push({ field: `line${l.lineNo}.${field}`, oldValue: v, newValue: Math.floor(v / 100), reason: 'decimal point moved left', passesBefore: baseline, passesAfter: baseline });
    }
  }
  return out;
}

function tryOcrLookalikes(inv: ScanInvoice, baseline: number): RepairSuggestion[] {
  const out: RepairSuggestion[] = [];
  for (const l of inv.lines) {
    const raw = l.ratePaise.raw ?? '';
    if (!/O|o|l|I|\||S|B|Z/.test(raw)) continue;
    const cleaned = raw
      .replace(/O|o/g, '0').replace(/l|I|\|/g, '1').replace(/S/g, '5').replace(/B/g, '8').replace(/Z/g, '2');
    const n = parseInt(cleaned.replace(/[^0-9]/g, ''), 10);
    if (Number.isFinite(n) && n !== l.ratePaise.value) {
      out.push({ field: `line${l.lineNo}.ratePaise`, oldValue: l.ratePaise.value, newValue: n, reason: 'OCR look-alike repair', passesBefore: baseline, passesAfter: baseline });
    }
  }
  return out;
}

function tryAltValues(inv: ScanInvoice, baseline: number, input: AllChecksInput): RepairSuggestion[] {
  const out: RepairSuggestion[] = [];
  const fields: Array<[keyof ScanInvoice, string]> = [
    ['invoiceNo', 'invoiceNo'],
    ['invoiceDate', 'invoiceDate'],
  ];
  for (const [k, label] of fields) {
    const f = inv[k] as any;
    if (!f?.alternatives?.length) continue;
    for (const alt of f.alternatives) {
      out.push({ field: label, oldValue: f.value, newValue: alt.value, reason: 'alternative reading', passesBefore: baseline, passesAfter: baseline });
    }
  }
  return out;
}

function applySuggestion(inv: ScanInvoice, s: RepairSuggestion): ScanInvoice {
  const next = cloneInvoice(inv);
  const m = s.field.match(/^line(\d+)\.(\w+)$/);
  if (m) {
    const lineNo = parseInt(m[1], 10);
    const field = m[2] as keyof ScanLine;
    const line = next.lines.find(l => l.lineNo === lineNo);
    if (line) {
      (line[field] as any) = { ...(line[field] as any), value: s.newValue, status: 'repaired' };
    }
  } else if (s.field === 'invoiceNo') {
    next.invoiceNo = { ...next.invoiceNo, value: String(s.newValue), status: 'repaired' };
  } else if (s.field === 'invoiceDate') {
    next.invoiceDate = { ...next.invoiceDate, value: String(s.newValue), status: 'repaired' };
  }
  return next;
}

function cloneInvoice(inv: ScanInvoice): ScanInvoice {
  return JSON.parse(JSON.stringify(inv));
}
