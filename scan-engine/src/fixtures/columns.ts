// src/fixtures/columns.ts
// The item table: works out column widths from the real cell text, then draws header and rows.
import { divHalfUp } from './spec.ts';
import type { BillTruth, TruthLine } from './spec.ts';
import type { BillStyle, ColKey } from './style.ts';
import { fmtBp, fmtMoney, fmtQty, fmtRate } from './format.ts';
import { PageBuilder, PITCH, longestWord, measure, wrapText } from './render.ts';

const RIGHT = new Set<ColKey>(['qty', 'rate', 'disc', 'taxable', 'gstRate', 'cgstRate', 'cgstAmt', 'sgstRate', 'sgstAmt', 'igstRate', 'igstAmt', 'amount', 'mrp']);
// Second header line for bilingual bills (Hindi words, Devanagari script).
export const HINDI_COL: Partial<Record<ColKey, string>> = {
  sno: 'क्र.सं.', desc: 'विवरण', hsn: 'एचएसएन', qty: 'मात्रा', unit: 'इकाई', rate: 'दर', disc: 'छूट', gstRate: 'जीएसटी',
  cgstAmt: 'सीजीएसटी', sgstAmt: 'एसजीएसटी', igstAmt: 'आईजीएसटी', amount: 'राशि',
};
// Order in which columns are dropped when the page is too narrow. 'disc' goes last: a hidden discount would make the bill's own arithmetic invisible.
const DROP_ORDER: ColKey[] = ['mrp', 'batch', 'unit', 'hsn', 'cgstRate', 'sgstRate', 'igstRate', 'disc'];

export interface ColGeom { key: ColKey; x: number; w: number; right: boolean; head: string[] }
export interface TableLayout { cols: ColGeom[]; keys: ColKey[]; size: number; gap: number; x: number; width: number; headerH: number }
export interface TableOptions { stretch?: boolean; bilingual?: boolean; extraTexts?: string[] }

export function cellText(key: ColKey, l: TruthLine, style: BillStyle, _truth?: BillTruth): string {
  const nf = style.numberFormat;
  switch (key) {
    case 'sno': return String(l.lineNo);
    case 'desc': return l.description;
    case 'hsn': return l.hsn ?? '';
    case 'qty': return fmtQty(l.qtyMilli, style.qtyDecimals) + (style.joinUnit && l.unit ? ' ' + l.unit : '');
    case 'unit': return l.unit ?? '';
    case 'rate': return fmtMoney(l.ratePaise, nf);
    case 'disc': return style.discShows === 'pct' ? fmtBp(l.discountBp) : fmtMoney(l.discountPaise, nf);
    case 'taxable': return fmtMoney(l.taxableValuePaise, nf);
    case 'gstRate': return fmtRate(l.gstRateBp, style);
    case 'cgstRate': case 'sgstRate': return fmtRate(divHalfUp(l.gstRateBp, 2), style);
    case 'igstRate': return fmtRate(l.gstRateBp, style);
    case 'cgstAmt': return fmtMoney(l.cgstPaise, nf);
    case 'sgstAmt': return fmtMoney(l.sgstPaise, nf);
    case 'igstAmt': return fmtMoney(l.igstPaise, nf);
    case 'amount': return fmtMoney(style.amountMode === 'taxableOnly' ? l.taxableValuePaise : l.amountPaise, nf);
    case 'batch': return l.batch ?? '';
    case 'mrp': return l.mrpPaise === undefined ? '' : fmtMoney(l.mrpPaise, nf);
  }
  return '';
}

export function layoutTable(style: BillStyle, truth: BillTruth, lines: TruthLine[], x: number, width: number, opt: TableOptions = {}): TableLayout {
  let keys = style.columns.slice();
  let size = style.fontSize;
  const gap = style.colGap;
  for (;;) {
    const widths = new Map<ColKey, number>();
    let fixed = 0;
    for (const k of keys) {
      if (k === 'desc') continue;
      let w = longestWord(style.colLabels[k] ?? '', size);
      if (opt.bilingual && HINDI_COL[k]) w = Math.max(w, measure(HINDI_COL[k] as string, size));
      for (const l of lines) w = Math.max(w, measure(cellText(k, l, style, truth), size));
      widths.set(k, w + gap); fixed += w + gap;
    }
    let descMin = longestWord(style.colLabels.desc ?? '', size);
    for (const l of lines) descMin = Math.max(descMin, longestWord(l.description, size));
    for (const t of opt.extraTexts ?? []) descMin = Math.max(descMin, longestWord(t, size));
    descMin += gap + 2 * size * 4; // room for about 8 characters of description at least
    if (width - fixed >= descMin + 60) return build(keys, widths, size, gap, x, width, style, opt);
    if (size > 7) { size -= 0.5; continue; }
    const drop = DROP_ORDER.find((d) => keys.includes(d));
    if (!drop) throw new RangeError('table cannot fit the page width');
    keys = keys.filter((k) => k !== drop);
  }
}

function build(keys: ColKey[], widths: Map<ColKey, number>, size: number, gap: number, x: number, width: number, style: BillStyle, opt: TableOptions): TableLayout {
  const fixed = keys.reduce((a, k) => a + (widths.get(k) ?? 0), 0);
  let descW = width - fixed;
  const others = keys.filter((k) => k !== 'desc').length;
  if (opt.stretch !== false && others > 0 && descW > width * 0.5) {
    const extra = (descW - width * 0.5) / others;
    for (const k of keys) if (k !== 'desc') widths.set(k, (widths.get(k) ?? 0) + extra);
    descW = width * 0.5;
  }
  widths.set('desc', descW);
  const cols: ColGeom[] = [];
  let cx = x, maxHead = 1;
  for (const k of keys) {
    const w = widths.get(k) as number;
    const head = wrapText(style.colLabels[k] ?? '', w - gap, size);
    if (opt.bilingual && HINDI_COL[k]) head.push(HINDI_COL[k] as string);
    maxHead = Math.max(maxHead, head.length);
    cols.push({ key: k, x: cx, w, right: RIGHT.has(k), head });
    cx += w;
  }
  return { cols, keys, size, gap, x, width, headerH: maxHead * size * PITCH + 4 };
}

export function drawTableHeader(pb: PageBuilder, L: TableLayout, y: number): number {
  for (const c of L.cols) {
    c.head.forEach((h, i) => {
      const yy = y + i * L.size * PITCH;
      if (c.right) pb.text(c.x + c.w - L.gap / 2, yy, h, { size: L.size, align: 'right' });
      else pb.text(c.x + L.gap / 2, yy, h, { size: L.size });
    });
  }
  return y + L.headerH;
}

export function rowHeight(L: TableLayout, descLines: number): number { return Math.max(1, descLines) * L.size * PITCH + 3; }
export function descWrap(L: TableLayout, text: string): string[] {
  const d = L.cols.find((c) => c.key === 'desc');
  return wrapText(text, (d ? d.w : 100) - L.gap, L.size);
}

export function drawRow(pb: PageBuilder, L: TableLayout, l: TruthLine, style: BillStyle, truth: BillTruth, y: number): number {
  let n = 1;
  for (const c of L.cols) {
    if (c.key === 'desc') { const dl = descWrap(L, l.description); n = Math.max(n, dl.length); pb.block(c.x + L.gap / 2, y, dl, { size: L.size }); continue; }
    const t = cellText(c.key, l, style, truth);
    if (t === '') continue;
    if (c.right) pb.text(c.x + c.w - L.gap / 2, y, t, { size: L.size, align: 'right' });
    else pb.text(c.x + L.gap / 2, y, t, { size: L.size });
  }
  return y + rowHeight(L, n);
}

/** A row that is not an item: 'Carried forward', 'Brought forward'. Label goes in the description column, amount in the last column. */
export function drawNoteRow(pb: PageBuilder, L: TableLayout, y: number, label: string, amountText: string): number {
  const d = L.cols.find((c) => c.key === 'desc');
  const last = L.cols[L.cols.length - 1];
  if (d) pb.text(d.x + L.gap / 2, y, label, { size: L.size });
  if (last) pb.text(last.x + last.w - L.gap / 2, y, amountText, { size: L.size, align: 'right' });
  return y + rowHeight(L, 1);
}
