// src/extract/header.ts
// Invoice number, dates, place of supply, reverse charge, IRN. Every value carries confidence, status and position.
// Rule: label first, then the value to the right or below. Unsure = null + status 'conflict' / 'low' / 'missing'.
import type { Field, Issue, IsoDate, OcrPage } from '../core/types.ts';
import { parseDate, isValidDate, compareDates, type DateHint } from '../core/dates.ts';
import { layoutLines, type Line } from '../layout/lines.ts';
import type { PageZones } from '../layout/zones.ts';
import { gstinShapeOk, stateCodeOfName, statesInText, STATE_NAMES, cleanId } from './gstBasics.ts';
import { bboxOf, issue, mk, missingField, type Extracted } from './fieldUtil.ts';
import { scanLines, valueText, type LabelMatch } from './labelScan.ts';
import { LABELS } from './labels.ts';

export interface HeaderInput { page: number; lines: Line[]; matches: LabelMatch[]; wholePage: boolean }

/** Lines of the header zone (words only from the zone), or of the whole page when `whole`. */
export function makeHeaderInput(page: OcrPage, zones: PageZones | null, whole = false): HeaderInput {
  let words = page.words;
  if (!whole && zones?.header && zones.header.words.length > 0) words = zones.header.words;
  const lines = layoutLines({ ...page, words }).lines;
  return { page: page.index, lines, matches: scanLines(lines), wholePage: whole || !(zones?.header) };
}

const LABEL_FIRST = new Set(LABELS.map((l) => (l.phrase[0] as string)));
const NOT_VALUES = new Set(['original', 'duplicate', 'triplicate', 'copy', 'date', 'dated', 'no', 'dt', 'yes', 'invoice', 'bill', 'tax', 'for']);

function looksLikeDate(s: string): boolean {
  const parts = s.split(/[-/.]/);
  return parts.length === 3 && parts.every((p) => p.length >= 1 && p.length <= 4 && /^[0-9]+$/.test(p));
}
function trimEnds(s: string): string {
  let a = 0, b = s.length;
  while (a < b && '([{"\''.includes(s[a] as string)) a++;
  while (b > a && ',;:)]}"\'.'.includes(s[b - 1] as string)) b--;
  return s.slice(a, b);
}

interface Cand<T> { value: T; weight: number; m: LabelMatch; raw: string }
function pick<T>(cands: Cand<T>[], key: (v: T) => string): { best: Cand<T>; others: Cand<T>[]; clash: boolean; close: boolean } | null {
  if (cands.length === 0) return null;
  const sorted = [...cands].sort((a, b) => b.weight - a.weight);
  const best = sorted[0] as Cand<T>;
  const others = sorted.filter((c) => key(c.value) !== key(best.value));
  const clash = others.length > 0;
  const close = clash && best.weight - (others[0] as Cand<T>).weight < 0.25;
  return { best, others, clash, close };
}

const w = (m: LabelMatch): number => m.weight * (m.below ? 0.85 : 1);
const where = (page: number, m: LabelMatch) => bboxOf(page, m.value.map((t) => t.word));

// ---------------------------------------------------------------- invoice number (D9, D11)
export interface HeaderCtx extends DateHint { }

function invoiceNoValue(m: LabelMatch): string {
  const toks = m.value.filter((t) => t.norm !== '');
  if (toks.length === 0) return '';
  let s = (toks[0] as { raw: string }).raw;
  let i = 1;
  while ((s.endsWith('/') || s.endsWith('-')) && toks[i]) { s += (toks[i] as { raw: string }).raw; i++; }
  return trimEnds(s);
}

export function extractInvoiceNo(input: HeaderInput): Extracted<string> {
  const issues: Issue[] = [];
  const others = new Set(input.matches.filter((m) => m.kind === 'otherNo').map((m) => invoiceNoValue(m).toLowerCase()).filter(Boolean));
  const cands: Cand<string>[] = [];
  for (const m of input.matches.filter((x) => x.kind === 'invoiceNo')) {
    const v = invoiceNoValue(m);
    const lv = v.toLowerCase();
    if (v === '' || v.length > 24 || NOT_VALUES.has(lv) || LABEL_FIRST.has(lv) && !/[0-9]/.test(v)) continue;
    if (looksLikeDate(v) || gstinShapeOk(cleanId(v))) continue;
    if (others.has(lv)) continue;                                   // same text as the PO number: not ours (D11)
    cands.push({ value: v, weight: w(m), m, raw: valueText(m) });
  }
  const p = pick(cands, (v) => v);
  if (!p) return { field: missingField<string>(), issues: [issue('INVOICE_NO_MISSING', 'block', 'No invoice number was found', 'invoiceNo', 'Type the invoice number')] };
  const alts = [{ value: p.best.value, confidence: p.best.weight }, ...p.others.map((o) => ({ value: o.value, confidence: o.weight }))]
    .filter((a, i, arr) => arr.findIndex((b) => b.value === a.value) === i);
  const hasDigit = /[0-9]/.test(p.best.value);
  if (p.clash && p.close) {
    issues.push(issue('INVOICE_NO_CONFLICT', 'block', 'Two different invoice numbers were found: ' + alts.map((a) => a.value).join(' / '), 'invoiceNo', 'Choose the right one'));
    return { field: mk<string>(null, 0.3, 'conflict', { raw: p.best.raw, where: where(input.page, p.best.m), alternatives: alts }), issues };
  }
  let conf = p.best.weight * (hasDigit ? 0.97 : 0.4) * (input.wholePage ? 0.85 : 1);
  let status: Field<string>['status'] = conf >= 0.6 ? 'ok' : 'low';
  if (p.clash) { status = 'low'; conf = Math.min(conf, 0.6); issues.push(issue('INVOICE_NO_ALTERNATIVE', 'warn', 'Another invoice number was also found: ' + (p.others[0] as Cand<string>).value, 'invoiceNo')); }
  if (!hasDigit) issues.push(issue('INVOICE_NO_NO_DIGIT', 'warn', 'The invoice number has no digit', 'invoiceNo'));
  return { field: mk(p.best.value, conf, status, { raw: p.best.raw, where: where(input.page, p.best.m), ...(p.clash ? { alternatives: alts } : {}) }), issues };
}

// ---------------------------------------------------------------- dates (D10, F12)
function readDate(m: LabelMatch, ctx: HeaderCtx) {
  const toks = m.value.filter((t) => t.norm !== '').slice(0, 5);
  for (let n = toks.length; n >= 1; n--) {
    const text = toks.slice(0, n).map((t) => t.raw).join(' ');
    const r = parseDate(trimEnds(text), ctx);
    if (r.date !== null) return { r, text };
  }
  return null;
}

function extractDateKind(input: HeaderInput, ctx: HeaderCtx, kind: 'invoiceDate' | 'dueDate'): Extracted<IsoDate> {
  const name = kind === 'invoiceDate' ? 'invoiceDate' : 'dueDate';
  const issues: Issue[] = [];
  const cands: Cand<IsoDate>[] = [];
  const reads = new Map<LabelMatch, ReturnType<typeof readDate>>();
  for (const m of input.matches.filter((x) => x.kind === kind)) {
    const rd = readDate(m, ctx);
    if (!rd || rd.r.date === null) continue;
    reads.set(m, rd);
    cands.push({ value: rd.r.date, weight: w(m), m, raw: rd.text });
  }
  const p = pick(cands, (v) => v);
  if (!p) {
    const miss = kind === 'invoiceDate';
    return { field: missingField<IsoDate>(), issues: miss ? [issue('INVOICE_DATE_MISSING', 'block', 'No invoice date was found', name, 'Type the invoice date')] : [] };
  }
  const rd = reads.get(p.best.m)!;
  for (const i of rd.r.issues) issues.push({ ...i, field: name });
  const alts = rd.r.alternatives.map((a) => ({ value: a.date, confidence: a.confidence / 100 }));
  if (p.clash && p.close) {
    issues.push(issue('DATE_CONFLICT', 'block', 'Two different dates were found: ' + [p.best.value, ...p.others.map((o) => o.value)].join(' / '), name, 'Choose the right one'));
    const all = [{ value: p.best.value, confidence: p.best.weight }, ...p.others.map((o) => ({ value: o.value, confidence: o.weight }))];
    return { field: mk<IsoDate>(null, 0.3, 'conflict', { raw: p.best.raw, where: where(input.page, p.best.m), alternatives: all }), issues };
  }
  let conf = (rd.r.confidence / 100) * Math.min(1, p.best.weight + 0.05) * (input.wholePage ? 0.85 : 1);
  let status: Field<IsoDate>['status'] = rd.r.status === 'ok' ? 'ok' : 'low';
  if (p.clash) { status = 'low'; conf = Math.min(conf, 0.6); }
  const d = p.best.value;
  if (kind === 'invoiceDate' && isValidDate(ctx.today) && compareDates(d, ctx.today) === 1) {
    status = 'low'; conf = Math.min(conf, 0.3);
    issues.push(issue('INVOICE_DATE_FUTURE', 'warn', 'The invoice date ' + d + ' is after today', name));
  } else if (kind === 'invoiceDate' && isValidDate(ctx.fyStart) && compareDates(d, ctx.fyStart) === -1) {
    status = 'low'; conf = Math.min(conf, 0.5);
    issues.push(issue('INVOICE_DATE_BEFORE_FY', 'warn', 'The invoice date ' + d + ' is before this financial year starts', name));
  }
  return { field: mk(d, conf, status, { raw: p.best.raw, where: where(input.page, p.best.m), ...(alts.length > 1 || p.clash ? { alternatives: alts.length ? alts : undefined } : {}) } as Partial<Field<IsoDate>>), issues };
}
export const extractInvoiceDate = (input: HeaderInput, ctx: HeaderCtx): Extracted<IsoDate> => extractDateKind(input, ctx, 'invoiceDate');
export const extractDueDate = (input: HeaderInput, ctx: HeaderCtx): Extracted<IsoDate> => extractDateKind(input, ctx, 'dueDate');

// ---------------------------------------------------------------- place of supply (B6)
/** Reads a state from text such as 'Telangana (36)', '36-Telangana', '36', 'Telangana'. Value is the 2-digit state code. */
export function readStateCode(text: string): { code: string | null; conflict: boolean; byName: string | null; byCode: string | null } {
  const toks = text.split(/[\s,()\-:/]+/).filter(Boolean);
  const codes = toks.filter((t) => t.length === 2 && /^[0-9]+$/.test(t) && STATE_NAMES[t] !== undefined);
  const byCode = codes[0] ?? null;
  const names = statesInText(text);
  const byName = names[0] ?? null;
  if (byCode && byName && byCode !== byName) return { code: null, conflict: true, byName, byCode };
  return { code: byCode ?? byName, conflict: false, byName, byCode };
}

export function extractPlaceOfSupply(input: HeaderInput): Extracted<string> {
  const ms = input.matches.filter((m) => m.kind === 'placeOfSupply' && m.value.length > 0);
  if (ms.length === 0) return { field: missingField<string>(), issues: [] };
  const m = ms.sort((a, b) => w(b) - w(a))[0] as LabelMatch;
  const text = valueText(m);
  const r = readStateCode(text);
  if (r.conflict) return { field: mk<string>(null, 0.3, 'conflict', { raw: text, where: where(input.page, m), alternatives: [{ value: r.byCode as string, confidence: 0.5 }, { value: r.byName as string, confidence: 0.5 }] }), issues: [issue('POS_CONFLICT', 'warn', 'Place of supply code and state name disagree: ' + text, 'placeOfSupplyState')] };
  if (!r.code) return { field: mk<string>(null, 0.2, 'low', { raw: text, where: where(input.page, m) }), issues: [issue('POS_UNKNOWN', 'warn', 'Place of supply not recognised: ' + text, 'placeOfSupplyState')] };
  const both = r.byCode !== null && r.byName !== null;
  return { field: mk(r.code, (both ? 0.97 : 0.85) * w(m), 'ok', { raw: text, where: where(input.page, m) }), issues: [] };
}

// ---------------------------------------------------------------- reverse charge
const TICKS = new Set(['✓', '✔', '☑', '☒', '✅', '[x]', '[X]', '(x)', '(X)', '[✓]', '[✔]', 'x', 'X']);
const BOXES = new Set(['☐', '[]', '[ ]', '()', '( )', 'o', '○']);

export function extractReverseCharge(input: HeaderInput): Extracted<boolean> {
  const ms = input.matches.filter((m) => m.kind === 'reverseCharge' && m.value.length > 0).sort((a, b) => w(b) - w(a));
  if (ms.length === 0) return { field: missingField<boolean>(), issues: [] };
  const m = ms[0] as LabelMatch;
  const toks = m.value.map((t) => t.raw);
  const yn = (s: string): boolean | null => { const l = s.toLowerCase().replace(/[^a-z]/g, ''); return l === 'yes' || l === 'y' ? true : l === 'no' || l === 'n' ? false : null; };
  const raw = toks.join(' ');
  // tick boxes: '[x] Yes [ ] No', '☑ Yes ☐ No'
  const checked: boolean[] = [];
  for (let i = 0; i < toks.length; i++) {
    const v = yn(toks[i] as string);
    if (v === null || i === 0) continue;
    const before = toks[i - 1] as string;
    if (TICKS.has(before)) checked.push(v);
  }
  if (checked.length === 1) return { field: mk(checked[0] as boolean, 0.8, 'ok', { raw, where: where(input.page, m) }), issues: [] };
  if (checked.length > 1 || toks.some((t) => BOXES.has(t) || TICKS.has(t))) {
    return { field: mk<boolean>(null, 0.2, 'low', { raw, where: where(input.page, m) }), issues: [issue('RCM_UNCLEAR', 'warn', 'Reverse charge boxes are unclear: ' + raw, 'reverseCharge')] };
  }
  const answers = toks.map(yn).filter((v): v is boolean => v !== null);
  if (answers.length === 0) return { field: mk<boolean>(null, 0.2, 'low', { raw, where: where(input.page, m) }), issues: [issue('RCM_UNCLEAR', 'warn', 'Reverse charge value not understood: ' + raw, 'reverseCharge')] };
  const first = answers[0] as boolean;
  return { field: mk(first, (toks.length === 1 ? 0.95 : 0.8) * w(m), 'ok', { raw, where: where(input.page, m) }), issues: [] };
}

// ---------------------------------------------------------------- IRN (64 hex characters)
const isHex = (s: string): boolean => s.length > 0 && /^[0-9a-fA-F]+$/.test(s);

export function extractIrn(input: HeaderInput): Extracted<string> {
  const ms = input.matches.filter((m) => m.kind === 'irn');
  for (const m of ms) {
    let acc = '';
    const used: string[] = [];
    const toks = [...m.value];
    // continue on the following lines when the IRN is wrapped
    let li = m.line + 1;
    while (acc.length < 64 && li < input.lines.length && toks.length === 0 && false) li++;   // (value below is already in m.value)
    for (const t of toks) {
      const c = t.raw.replace(/[,;]/g, '');
      if (!isHex(c)) { if (acc.length > 0) break; continue; }
      acc += c; used.push(c);
      if (acc.length >= 64) break;
    }
    // wrapped IRN: take hex-only lines directly below
    let next = m.line + (m.below ? 2 : 1);
    while (acc.length > 0 && acc.length < 64 && next < input.lines.length) {
      const L = input.lines[next] as Line;
      const hex = L.words.map((x) => x.text);
      if (!hex.every(isHex)) break;
      acc += hex.join(''); next++;
    }
    if (acc.length === 64) return { field: mk(acc.toLowerCase(), 0.95 * (m.below ? 0.9 : 1), 'ok', { raw: used.join(' '), where: where(input.page, m) }), issues: [] };
    if (acc.length > 0) return { field: mk<string>(null, 0.2, 'low', { raw: acc, where: where(input.page, m) }), issues: [issue('IRN_LENGTH', 'warn', 'The IRN has ' + acc.length + ' characters, expected 64', 'irn')] };
  }
  // no label: a single 64-hex word anywhere
  for (const L of input.lines) for (const wd of L.words) if (wd.text.length === 64 && isHex(wd.text)) {
    return { field: mk(wd.text.toLowerCase(), 0.6, 'low', { raw: wd.text, where: bboxOf(input.page, [wd]) }), issues: [] };
  }
  return { field: missingField<string>(), issues: [] };
}

export interface HeaderResult {
  invoiceNo: Field<string>; invoiceDate: Field<IsoDate>; dueDate: Field<IsoDate>;
  placeOfSupply: Field<string>; reverseCharge: Field<boolean>; irn: Field<string>; issues: Issue[];
}
/** Reads every header field; a field that is missing in the header zone is looked for again on the whole page (lower confidence). */
export function extractHeader(page: OcrPage, zones: PageZones | null, ctx: HeaderCtx): HeaderResult {
  const a = makeHeaderInput(page, zones, false);
  let whole: HeaderInput | null = null;
  const W = (): HeaderInput => (whole ??= makeHeaderInput(page, zones, true));
  const run = <T>(f: (i: HeaderInput) => Extracted<T>): Extracted<T> => {
    const r = f(a);
    if (r.field.status !== 'missing' || a.wholePage) return r;
    const r2 = f(W());
    return r2.field.status === 'missing' ? r : r2;
  };
  const inv = run(extractInvoiceNo), dt = run((i) => extractInvoiceDate(i, ctx)), due = run((i) => extractDueDate(i, ctx));
  const pos = run(extractPlaceOfSupply), rc = run(extractReverseCharge), irn = run(extractIrn);
  const issues = [inv, dt, due, pos, rc, irn].flatMap((r) => r.issues).filter((i, k, arr) => arr.findIndex((x) => x.code === i.code && x.field === i.field) === k);
  return { invoiceNo: inv.field, invoiceDate: dt.field, dueDate: due.field, placeOfSupply: pos.field, reverseCharge: rc.field, irn: irn.field, issues };
}
