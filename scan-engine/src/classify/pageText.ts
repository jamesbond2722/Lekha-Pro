// src/classify/pageText.ts
// Small page-reading helpers used by the S4 classifiers. No meaning is decided here, only text facts:
// lines of words, invoice number next to its label, GSTIN-like tokens, "Page k of n", grand-total digits.
// Pure and deterministic. Positions are positions in the `pages` array handed in (the adapter gives index = position).
import type { OcrPage, Word } from '../core/types.ts';

export interface PageLine { text: string; lower: string; y: number; h: number; x: number; x2: number; words: Word[] }

const finite = (n: number): boolean => Number.isFinite(n);
export function usableWord(w: Word): boolean {
  return typeof w.text === 'string' && w.text.trim() !== '' && finite(w.x) && finite(w.y) && finite(w.w) && finite(w.h);
}
function medianOf(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

/** Groups words into lines by vertical overlap. With dropBig, words taller than 2.5 x the median (watermarks) are left out. */
export function pageLines(page: OcrPage, dropBig = true): PageLine[] {
  let ws = page.words.filter(usableWord);
  if (dropBig && ws.length > 0) {
    const med = medianOf(ws.map((w) => Math.abs(w.h)));
    if (med > 0) ws = ws.filter((w) => Math.abs(w.h) <= med * 2.5);
  }
  ws = [...ws].sort((a, b) => (a.y + a.h / 2) - (b.y + b.h / 2) || a.x - b.x);
  const groups: { cy: number; h: number; words: Word[] }[] = [];
  for (const w of ws) {
    const cy = w.y + w.h / 2;
    const g = groups[groups.length - 1];
    if (g && Math.abs(cy - g.cy) <= 0.6 * Math.max(Math.abs(w.h), g.h, 0.001)) {
      g.words.push(w); g.cy = (g.cy * (g.words.length - 1) + cy) / g.words.length; g.h = Math.max(g.h, Math.abs(w.h));
    } else groups.push({ cy, h: Math.abs(w.h), words: [w] });
  }
  return groups.map((g) => {
    const words = [...g.words].sort((a, b) => a.x - b.x);
    const text = words.map((w) => w.text.trim()).join(' ');
    const hs = words.map((w) => Math.abs(w.h));
    return { text, lower: text.toLowerCase(), y: g.cy, h: medianOf(hs), x: words[0]!.x, x2: Math.max(...words.map((w) => w.x + w.w)), words };
  });
}

export function pageMedianHeight(lines: PageLine[]): number { return medianOf(lines.map((l) => l.h)); }

/** Lowercase letters and digits only, words separated by single spaces ("E-Way Bill:" -> "e way bill"). */
export function normWords(s: string): string[] {
  const out: string[] = [];
  let cur = '';
  for (const ch of s.toLowerCase()) {
    const ok = (ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') || ch > '\u007f';
    if (ok) cur += ch; else if (cur !== '') { out.push(cur); cur = ''; }
  }
  if (cur !== '') out.push(cur);
  return out;
}

const isUp = (c: string): boolean => c >= 'A' && c <= 'Z';
const isDig = (c: string): boolean => c >= '0' && c <= '9';
/** 15 characters in the GSTIN shape (2 digits, 5 letters, 4 digits, letter, alnum, Z, alnum). Shape only: no check character. */
export function isGstinLike(tok: string): boolean {
  const t = tok.trim().toUpperCase();
  if (t.length !== 15) return false;
  for (let i = 0; i < 15; i++) {
    const c = t[i]!;
    const okc = i < 2 ? isDig(c) : i < 7 ? isUp(c) : i < 11 ? isDig(c) : i === 11 ? isUp(c) : i === 13 ? c === 'Z' : (isUp(c) || isDig(c));
    if (!okc) return false;
  }
  return true;
}
function stripEnds(s: string): string {
  let a = 0; let b = s.length;
  const junk = ':,;()[]{}"\'';
  while (a < b && junk.includes(s[a]!)) a++;
  while (b > a && junk.includes(s[b - 1]!)) b--;
  return s.slice(a, b);
}
/** GSTIN-like tokens in reading order (top to bottom, left to right), upper case, duplicates kept once. */
export function gstinsOnPage(lines: PageLine[]): string[] {
  const out: string[] = [];
  for (const l of lines) for (const w of l.words) {
    for (const part of w.text.split(':')) {
      const t = stripEnds(part).toUpperCase();
      if (isGstinLike(t) && !out.includes(t)) out.push(t);
    }
  }
  return out;
}

// ---------- invoice number ----------
const NO_LABELS: string[][] = [
  ['invoice', 'no'], ['invoice', 'number'], ['invoice', 'num'], ['inv', 'no'], ['inv'], ['bill', 'no'], ['bill', 'number'],
  ['credit', 'note', 'no'], ['debit', 'note', 'no'], ['document', 'no'], ['doc', 'no'], ['cn', 'no'], ['dn', 'no'],
];
const BAD_BEFORE = new Set(['po', 'p', 'order', 'purchase', 'e', 'eway', 'ewb', 'challan', 'vehicle', 'lr', 'irn', 'ack', 'ref', 'reference', 'transport', 'gr', 'dispatch', 'booking']);
const LABEL_WORDS = new Set(['date', 'dated', 'no', 'number', 'gstin', 'place', 'due', 'time', 'original', 'duplicate', 'triplicate']);
function keyOf(s: string): string { return normWords(s).join(''); }
function cleanValue(raw: string): string {
  let v = raw.trim();
  while (v.length > 0 && (v[0] === ':' || v[0] === '#')) v = v.slice(1);
  while (v.length > 0 && (v.endsWith(':') || v.endsWith(',') || v.endsWith(';'))) v = v.slice(0, -1);
  return v;
}
function hasDigit(s: string): boolean { for (const c of s) if (isDig(c)) return true; return false; }
function validNoValue(v: string): boolean {
  if (v === '' || v.length > 30 || !hasDigit(v) || isGstinLike(v)) return false;
  return !LABEL_WORDS.has(v.toLowerCase());
}
/** The invoice number printed next to an 'Invoice No' style label (kept exactly as printed), or null. PO, e-way, challan, vehicle numbers are never taken (D11). */
export function findInvoiceNo(lines: PageLine[]): string | null {
  for (let li = 0; li < lines.length; li++) {
    const ws = lines[li]!.words;
    const keys = ws.map((w) => keyOf(w.text));
    for (let i = 0; i < ws.length; i++) {
      for (const lab of NO_LABELS) {
        let ok = i + lab.length <= ws.length;
        for (let k = 0; ok && k < lab.length; k++) if (keys[i + k] !== lab[k]) ok = false;
        if (!ok) continue;
        const prev = i > 0 ? normWords(ws[i - 1]!.text).join('') : '';
        if (BAD_BEFORE.has(prev)) continue;
        let j = i + lab.length;
        // value on the same line
        for (; j < ws.length; j++) {
          const v = cleanValue(ws[j]!.text);
          if (v === '' || v === '-' || v === '.') continue;
          if (validNoValue(v)) return v;
          break;
        }
        // value on the next line, under the label
        const nx = lines[li + 1];
        if (nx && nx.y - lines[li]!.y <= 3 * Math.max(lines[li]!.h, 1)) {
          const lx = ws[i]!.x;
          const under = nx.words.find((w) => w.x >= lx - 6 && w.x <= lx + 140);
          if (under) { const v = cleanValue(under.text); if (validNoValue(v)) return v; }
        }
      }
    }
  }
  return null;
}

// ---------- totals ----------
function numberToken(t: string): string | null {
  let s = t.trim();
  for (const pre of ['₹', 'rs.', 'rs', 'inr']) if (s.toLowerCase().startsWith(pre)) s = s.slice(pre.length);
  s = s.trim();
  if (s === '') return null;
  let digs = 0;
  for (const c of s) { if (isDig(c)) digs++; else if (!',.-()'.includes(c)) return null; }
  if (digs === 0) return null;
  let out = '';
  for (const c of s) if (isDig(c) || c === '.') out += c;
  while (out.length > 1 && out[0] === '0' && out[1] !== '.') out = out.slice(1);
  return out;
}
const TOTAL_LABELS = ['grand total', 'net payable', 'invoice total', 'total amount', 'amount payable', 'net amount', 'total invoice value'];
const TOTAL_NOT = ['taxable', 'tax', 'words', 'qty', 'quantity', 'discount', 'gst', 'cgst', 'sgst', 'igst', 'cess'];
function lastNumber(l: PageLine): string | null {
  for (let i = l.words.length - 1; i >= 0; i--) { const n = numberToken(l.words[i]!.text); if (n !== null) return n; }
  return null;
}
/** The printed grand total as text (commas removed, e.g. "123456.78"), or null. Lowest matching line on the page wins. */
export function findGrandTotalText(lines: PageLine[]): string | null {
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i]!;
    if (TOTAL_LABELS.some((t) => l.lower.includes(t))) { const n = lastNumber(l); if (n !== null) return n; }
  }
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i]!;
    const first = normWords(l.words[0]?.text ?? '')[0];
    if (first !== 'total') continue;
    const second = normWords(l.words[1]?.text ?? '')[0] ?? '';
    if (TOTAL_NOT.includes(second)) continue;
    const n = lastNumber(l); if (n !== null) return n;
  }
  return null;
}
export function hasAmountInWords(lines: PageLine[]): boolean {
  return lines.some((l) => l.lower.includes('in words') || l.lower.includes('amount chargeable') || (l.lower.includes('rupees') && l.lower.includes('only')));
}
export function hasCarriedForward(lines: PageLine[]): boolean {
  return lines.some((l) => l.lower.includes('carried forward') || l.lower.includes('c/f') || l.lower.includes('contd') || l.lower.includes('continued on') || l.lower.includes('page total'));
}
/** "Page 2 of 3" or "Page 2/3" anywhere: [2, 3]. Otherwise null. */
export function findPageOf(lines: PageLine[]): [number, number] | null {
  for (const l of lines) {
    const t = l.words.map((w) => w.text.toLowerCase().replace(/[:.,]/g, ''));
    for (let i = 0; i < t.length - 1; i++) {
      if (t[i] !== 'page') continue;
      const a = t[i + 1]!;
      if (a.includes('/')) { const [k, n] = a.split('/'); if (isInt(k) && isInt(n)) return [Number(k), Number(n)]; }
      if (isInt(a) && t[i + 2] === 'of' && isInt(t[i + 3])) return [Number(a), Number(t[i + 3])];
    }
  }
  return null;
}
function isInt(s: string | undefined): boolean { return s !== undefined && s !== '' && s.length < 6 && [...s].every(isDig); }

/** Digits of every number-like token (page numbers and caption lines left out), sorted. Used to compare two copies when no total is readable. */
export function numberFingerprint(lines: PageLine[]): string {
  const out: string[] = [];
  for (const l of lines) {
    if (l.lower.includes('page ') || l.lower.includes(' copy') || l.lower.includes('original for') || l.lower.includes('duplicate for') || l.lower.includes('triplicate for')) continue;
    for (const w of l.words) { const n = numberToken(w.text); if (n !== null) out.push(n); }
  }
  return out.sort().join('|');
}
export { numberToken };
