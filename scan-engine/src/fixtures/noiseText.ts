// src/fixtures/noiseText.ts
// Text-level damage. Every function: (doc, seed, strength 0..1, options?) -> a NEW document. The input is never changed.
// strength 0 gives an identical copy. The same arguments always give the same result. Word positions are never touched here
// (except merge and split, which build new boxes from the old ones).
import type { OcrDocument, OcrPage, Word } from '../core/types.ts';
import type { Rng } from './random.ts';
import { clamp01, cloneDoc, isGstinShape, isMoneyWord, isNumericWord, noiseRng, r2 } from './noiseUtil.ts';

const DIGIT_TO_LETTER: Record<string, string> = { '0': 'O', '1': 'l', '5': 'S', '8': 'B' };
const LETTER_TO_DIGIT: Record<string, string> = { O: '0', I: '1', S: '5', B: '8' };

/** O/0, l/1, S/5, B/8 inside numbers and GSTINs; rn for m and cl for d inside words. Each eligible word is hit with probability = strength
 *  (words of plain letters with probability strength x 0.3). Box sizes do not change. */
export function ocrConfuse(doc: OcrDocument, seed: number, strength: number): OcrDocument {
  const s = clamp01(strength), rng = noiseRng(seed, 'ocrConfuse'), out = cloneDoc(doc);
  for (const p of out.pages) for (const w of p.words) {
    if (isNumericWord(w.text)) { if (rng.chance(s)) w.text = confuseNumber(w.text, rng, s); }
    else if (isGstinShape(w.text)) { if (rng.chance(s)) w.text = confuseGstin(w.text, rng); }
    else if (isPlainLetters(w.text) && w.text.length >= 4) { if (rng.chance(s * 0.3)) w.text = confuseLetters(w.text, rng); }
  }
  return out;
}
function confuseNumber(t: string, rng: Rng, s: number): string {
  const idx: number[] = [];
  for (let i = 0; i < t.length; i++) if (DIGIT_TO_LETTER[t[i] as string]) idx.push(i);
  if (idx.length === 0) return t;
  const must = rng.pick(idx), cs = t.split('');
  for (const i of idx) if (i === must || rng.chance(s * 0.3)) cs[i] = DIGIT_TO_LETTER[t[i] as string] as string;
  return cs.join('');
}
function confuseGstin(t: string, rng: Rng): string {
  const i = rng.int(0, 14), c = t[i] as string, cs = t.split('');
  const to = DIGIT_TO_LETTER[c] ?? LETTER_TO_DIGIT[c];
  if (to === undefined) return t;
  cs[i] = to; return cs.join('');
}
function isPlainLetters(t: string): boolean {
  for (const ch of t) if (!((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z'))) return false;
  return true;
}
function confuseLetters(t: string, rng: Rng): string {
  const spots: number[] = [];
  for (let i = 0; i < t.length; i++) if (t[i] === 'm' || t[i] === 'd') spots.push(i);
  if (spots.length === 0) return t;
  const i = rng.pick(spots);
  return t.slice(0, i) + (t[i] === 'm' ? 'rn' : 'cl') + t.slice(i + 1);
}

export interface DropOptions { mode?: 'stamp' | 'random'; numericOnly?: boolean }
/** Words hidden by a stamp. Default mode 'stamp': ceil(3 x strength) round patches (about 60 x 34 pt) around random numbers are removed.
 *  Mode 'random': each word (each number when numericOnly) is removed with probability = strength. */
export function dropWords(doc: OcrDocument, seed: number, strength: number, o: DropOptions = {}): OcrDocument {
  const s = clamp01(strength), rng = noiseRng(seed, 'dropWords'), out = cloneDoc(doc);
  if (s === 0) return out;
  if (o.mode === 'random') {
    for (const p of out.pages) p.words = p.words.filter((w) => !((o.numericOnly ? isNumericWord(w.text) : true) && rng.chance(s)));
    return out;
  }
  const patches = Math.ceil(3 * s);
  for (let k = 0; k < patches; k++) {
    const cands: { p: OcrPage; w: Word }[] = [];
    for (const p of out.pages) for (const w of p.words) if (isNumericWord(w.text) && w.y > p.height * 0.2) cands.push({ p, w });
    if (cands.length === 0) break;
    const c = rng.pick(cands), cx = c.w.x + c.w.w / 2, cy = c.w.y + c.w.h / 2;
    c.p.words = c.p.words.filter((w) => Math.abs(w.x + w.w / 2 - cx) > 30 || Math.abs(w.y + w.h / 2 - cy) > 17);
  }
  return out;
}

/** Each word is given a low confidence (0.25 to 0.6) with probability = strength. */
export function lowConfidence(doc: OcrDocument, seed: number, strength: number): OcrDocument {
  const s = clamp01(strength), rng = noiseRng(seed, 'lowConfidence'), out = cloneDoc(doc);
  for (const p of out.pages) for (const w of p.words) if (rng.chance(s)) w.conf = r2(0.25 + rng.next() * 0.35);
  return out;
}

/** Two neighbours in one row are glued into one word ("Invoice" + "No" = "InvoiceNo"). Each eligible pair with probability strength x 0.5. */
export function mergeWords(doc: OcrDocument, seed: number, strength: number): OcrDocument {
  const s = clamp01(strength), rng = noiseRng(seed, 'mergeWords'), out = cloneDoc(doc);
  for (const p of out.pages) {
    const order = p.words.map((w, i) => ({ w, i })).sort((a, b) => a.w.y - b.w.y || a.w.x - b.w.x);
    const used = new Set<number>(), drop = new Set<number>();
    for (let k = 0; k < order.length; k++) {
      const a = order[k] as { w: Word; i: number };
      if (used.has(a.i)) continue;
      let best: { w: Word; i: number } | null = null;
      for (let j = 0; j < order.length; j++) {
        const b = order[j] as { w: Word; i: number };
        if (b.i === a.i || used.has(b.i)) continue;
        const gap = b.w.x - (a.w.x + a.w.w);
        if (Math.abs(b.w.y - a.w.y) < a.w.h * 0.5 && gap > -0.5 && gap < a.w.h * 1.2 && (best === null || b.w.x < best.w.x)) best = b;
      }
      if (best && rng.chance(s * 0.5)) {
        const b = best.w, x = Math.min(a.w.x, b.x), right = Math.max(a.w.x + a.w.w, b.x + b.w);
        a.w.text = a.w.text + b.text; a.w.x = x; a.w.w = r2(right - x); a.w.y = Math.min(a.w.y, b.y); a.w.h = Math.max(a.w.h, b.h);
        if (a.w.conf !== undefined || b.conf !== undefined) a.w.conf = Math.min(a.w.conf ?? 1, b.conf ?? 1);
        used.add(a.i); used.add(best.i); drop.add(best.i);
      }
    }
    p.words = p.words.filter((_, i) => !drop.has(i));
  }
  return out;
}

/** One word is cut into two ("Description" = "Descri" + "ption", "1,234.00" = "1,23" + "4.00"). Words of 4+ characters, probability strength x 0.5. */
export function splitWords(doc: OcrDocument, seed: number, strength: number): OcrDocument {
  const s = clamp01(strength), rng = noiseRng(seed, 'splitWords'), out = cloneDoc(doc);
  for (const p of out.pages) {
    const next: Word[] = [];
    for (const w of p.words) {
      const chars = Array.from(w.text);
      if (chars.length < 4 || !rng.chance(s * 0.5)) { next.push(w); continue; }
      const k = rng.int(2, chars.length - 2), gap = w.h * 0.3, cut = (w.w * k) / chars.length;
      const a: Word = { ...w, text: chars.slice(0, k).join(''), w: r2(Math.max(0.5, cut - gap / 2)) };
      const b: Word = { ...w, text: chars.slice(k).join(''), x: r2(w.x + cut + gap / 2), w: r2(Math.max(0.5, w.w - cut - gap / 2)) };
      next.push(a, b);
    }
    p.words = next;
  }
  return out;
}

export interface SwapOptions { consistent?: boolean }
const swapChars = (t: string): string => t.split('').map((c) => (c === ',' ? '.' : c === '.' ? ',' : c)).join('');
/** 1,234.50 becomes 1.234,50. Each money word with probability = strength. With consistent: every money word on the document (when strength > 0). */
export function swapCommaPeriod(doc: OcrDocument, seed: number, strength: number, o: SwapOptions = {}): OcrDocument {
  const s = clamp01(strength), rng = noiseRng(seed, 'swapCommaPeriod'), out = cloneDoc(doc);
  for (const p of out.pages) for (const w of p.words) if (isMoneyWord(w.text) && (o.consistent ? s > 0 : rng.chance(s))) w.text = swapChars(w.text);
  return out;
}

/** The decimal point is lost: 123.45 becomes 12345. Each money word with probability = strength. */
export function dropDecimalPoint(doc: OcrDocument, seed: number, strength: number): OcrDocument {
  const s = clamp01(strength), rng = noiseRng(seed, 'dropDecimalPoint'), out = cloneDoc(doc);
  for (const p of out.pages) for (const w of p.words) if (isMoneyWord(w.text) && rng.chance(s)) w.text = w.text.replace('.', '');
  return out;
}

const SCRIBBLES = ['ok', 'chk', 'Rcvd', '5/-', 'paid', 'x', '~', 'Rs', 'v', '1200', 'ph', 'dt', '??', 'ret'];
/** Pen marks over a printed bill: ceil(8 x strength) low-confidence scribbles at random places, and 20% x strength of the printed words get a low confidence. */
export function handwritingLike(doc: OcrDocument, seed: number, strength: number): OcrDocument {
  const s = clamp01(strength), rng = noiseRng(seed, 'handwritingLike'), out = cloneDoc(doc);
  if (s === 0) return out;
  for (const p of out.pages) for (const w of p.words) if (rng.chance(0.2 * s)) w.conf = r2(0.2 + rng.next() * 0.3);
  const count = Math.ceil(8 * s);
  for (let k = 0; k < count; k++) {
    const p = rng.pick(out.pages), h = rng.int(10, 18), text = rng.pick(SCRIBBLES), w = Math.max(6, text.length * h * 0.5);
    if (p.width <= w + 2 || p.height <= h + 2) continue;
    p.words.push({ text, x: r2(rng.next() * (p.width - w - 2) + 1), y: r2(rng.next() * (p.height - h - 2) + 1), w: r2(w), h, conf: r2(0.1 + rng.next() * 0.3) });
  }
  return out;
}
