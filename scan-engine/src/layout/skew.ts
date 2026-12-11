// src/layout/skew.ts
// Page tilt (small angles) and page rotation (90 / 180 / 270). Pure geometry on word boxes.
// Convention: skew angle > 0 means text lines go DOWN to the right (clockwise tilt).
// Rotation R means the page CONTENT was turned R degrees clockwise (so the title is at the right for 90).
import type { OcrPage, Word } from '../core/types.ts';
import { isUsableWord, median, medianHeight } from './lines.ts';

const RAD = Math.PI / 180;
const r2 = (n: number): number => Math.round(n * 100) / 100;

export interface SkewOptions { maxDeg?: number; minDeg?: number }

function sharpness(pts: { x: number; y: number }[], deg: number, bin: number): number {
  const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD);
  const counts = new Map<number, number>();
  for (const p of pts) {
    const k = Math.floor((p.y * c - p.x * s) / bin);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  let sum = 0;
  for (const v of counts.values()) sum += v * v;
  return sum;
}

/** Tilt of the text lines in degrees (0 when the page is straight, too small, or too empty to tell). */
export function estimateSkewDeg(page: OcrPage, opts: SkewOptions = {}): number {
  const maxDeg = opts.maxDeg ?? 15, minDeg = opts.minDeg ?? 0.4;
  const ws = (page.words ?? []).filter((w) => isUsableWord(w) && w.h > 0);
  if (ws.length < 12) return 0;
  const step = Math.max(1, Math.ceil(ws.length / 3000));
  const pts = ws.filter((_, i) => i % step === 0).map((w) => ({ x: w.x + w.w / 2, y: w.y + w.h / 2 }));
  const bin = Math.max(0.5, medianHeight(ws) * 0.35);
  let best = 0, bestS = sharpness(pts, 0, bin);
  const s0 = bestS;
  for (let a = -maxDeg; a <= maxDeg + 1e-9; a += 0.5) {
    const s = sharpness(pts, a, bin);
    if (s > bestS) { bestS = s; best = a; }
  }
  const coarse = best;
  for (let a = coarse - 0.5; a <= coarse + 0.5 + 1e-9; a += 0.1) {
    const s = sharpness(pts, a, bin);
    if (s > bestS) { bestS = s; best = a; }
  }
  best = Math.round(best * 10) / 10;
  if (Math.abs(best) < minDeg || bestS < s0 * 1.05) return 0;
  return best;
}

/** Straightens a tilted page. Returns the SAME page object when the tilt is below minDeg (nothing moves). */
export function deskewPage(page: OcrPage, angleDeg?: number, opts: SkewOptions = {}): OcrPage {
  const a = angleDeg ?? estimateSkewDeg(page, opts);
  if (!Number.isFinite(a) || Math.abs(a) < (opts.minDeg ?? 0.4)) return page;
  const c = Math.cos(a * RAD), s = Math.sin(a * RAD);
  const cx = page.width / 2, cy = page.height / 2;
  const words: Word[] = (page.words ?? []).map((w) => {
    if (!isUsableWord(w)) return w;
    const dx = w.x + w.w / 2 - cx, dy = w.y + w.h / 2 - cy;
    return { ...w, x: r2(cx + dx * c + dy * s - w.w / 2), y: r2(cy - dx * s + dy * c - w.h / 2) };
  });
  return { ...page, words };
}

// ---------------- rotation ----------------
export interface RotationResult { rotationDeg: 0 | 90 | 180 | 270; confidence: number; evidence: string }

const START = ['invoice', 'bill', 'tax', 'gstin', 'buyer', 'supplier', 'description', 'particulars', 'consignee'];
const END = ['total', 'grand', 'declaration', 'bank', 'terms', 'signatory', 'authorised', 'authorized', 'summary', 'only'];
const plain = (s: string): string => s.toLowerCase().replace(/[^a-z]/g, '');
const MONEY = /^[^0-9]*[0-9][0-9,]*\.[0-9]{2}$/;

/** Votes from the words 'invoice / bill / description' (belong near the start) and 'total / declaration / bank' (near the end). Medians, so one repeated footer word cannot flip the vote. */
function anchorVote(ws: Word[], vertical: boolean, dim: number): { forward: boolean | null; conf: number; evidence: string } {
  const val = (w: Word): number => (vertical ? w.x + w.w / 2 : w.y + w.h / 2);
  const starts = ws.filter((w) => START.includes(plain(w.text))).map(val);
  const ends = ws.filter((w) => END.includes(plain(w.text))).map(val);
  if (dim <= 0 || (starts.length === 0 && ends.length === 0)) return { forward: null, conf: 0, evidence: 'no anchor words' };
  if (starts.length > 0 && ends.length > 0) {
    const delta = (median(ends) - median(starts)) / dim;
    if (Math.abs(delta) >= 0.05) {
      // upright: title above totals (delta > 0 on y). Rotated 90 cw: title at the right (delta < 0 on x), so 'forward' = 0 or 90.
      return { forward: vertical ? delta < 0 : delta > 0, conf: Math.min(1, Math.abs(delta) / 0.3), evidence: 'title words vs total words' };
    }
    return { forward: null, conf: 0, evidence: 'title and total words at the same height' };
  }
  const m = median(starts.length > 0 ? starts : ends) / dim;     // only one kind (e.g. page 1 of 2 has no totals yet)
  if (Math.abs(m - 0.5) < 0.15) return { forward: null, conf: 0, evidence: 'one kind of anchor, near the middle' };
  const early = m < 0.5;
  const forward = starts.length > 0 ? (vertical ? !early : early) : (vertical ? early : !early);
  return { forward, conf: 0.3, evidence: starts.length > 0 ? 'title words only' : 'total words only' };
}

/** Amounts are normally right-aligned: along the text axis, do their trailing edges line up, or their leading edges? */
function alignVote(ws: Word[], vertical: boolean): boolean | null {
  const trail = new Map<number, number>(), lead = new Map<number, number>();
  let n = 0;
  for (const w of ws) {
    if (!MONEY.test(w.text)) continue;
    n++;
    const a = vertical ? w.y : w.x, b = vertical ? w.y + w.h : w.x + w.w;
    const tk = Math.round(b / 1.5), lk = Math.round(a / 1.5);
    trail.set(tk, (trail.get(tk) ?? 0) + 1); lead.set(lk, (lead.get(lk) ?? 0) + 1);
  }
  const t = Math.max(0, ...trail.values()), l = Math.max(0, ...lead.values());
  if (n < 4) return null;
  if (t >= 4 && t > 2 * l) return true;
  if (l >= 4 && l > 2 * t) return false;
  return null;
}

/** Which way is the page turned? Box shape (tall boxes = sideways text), anchor words and amount alignment must AGREE; if they disagree the answer is confidence 0 (never a wrong guess). */
export function detectRotation(page: OcrPage): RotationResult {
  const ws = (page.words ?? []).filter((w) => isUsableWord(w) && w.w > 0 && w.h > 0);
  const long = ws.filter((w) => Array.from(w.text).length >= 3);
  if (long.length < 6) return { rotationDeg: 0, confidence: 0, evidence: 'too few words' };
  const vertical = long.filter((w) => w.h > 1.2 * w.w).length / long.length > 0.6;
  const A = anchorVote(ws, vertical, vertical ? page.width : page.height);
  const N = alignVote(ws, vertical);
  const unsure = (evidence: string): RotationResult => ({ rotationDeg: 0, confidence: 0, evidence });
  let forward: boolean | null, conf: number, evidence: string;
  if (A.forward !== null && N !== null) {
    if (A.forward !== N) return unsure('anchor words and amount alignment disagree');
    forward = A.forward; conf = Math.max(A.conf, 0.5); evidence = A.evidence + ' + amount alignment';
  } else if (A.forward !== null) { forward = A.forward; conf = A.conf; evidence = A.evidence; }
  else if (N !== null) { forward = N; conf = 0.4; evidence = 'amount alignment'; }
  else return unsure(vertical ? 'sideways, direction unknown' : A.evidence);
  const deg = vertical ? (forward ? 90 : 270) : (forward ? 0 : 180);
  return { rotationDeg: deg as 0 | 90 | 180 | 270, confidence: conf, evidence };
}

/** Undo a rotation of `deg` (content turned clockwise by deg). Page width and height swap for 90 / 270. */
export function fixRotation(page: OcrPage, deg: number): OcrPage {
  const d = ((Math.round(deg / 90) * 90) % 360 + 360) % 360;
  if (d === 0) return page;
  const W = page.width, H = page.height;
  const map = (w: Word): Word => {
    if (!isUsableWord(w)) return w;
    if (d === 180) return { ...w, x: r2(W - w.x - w.w), y: r2(H - w.y - w.h) };
    if (d === 90) return { ...w, x: r2(w.y), y: r2(W - w.x - w.w), w: w.h, h: w.w };
    return { ...w, x: r2(H - w.y - w.h), y: r2(w.x), w: w.h, h: w.w };   // 270
  };
  const swap = d !== 180;
  return { ...page, width: swap ? H : W, height: swap ? W : H, rotationDeg: undefined, words: (page.words ?? []).map(map) };
}

/** Rotation first, then tilt. */
export function straightenPage(page: OcrPage): { page: OcrPage; rotationDeg: number; skewDeg: number } {
  const rot = detectRotation(page);
  const fixed = rot.confidence > 0 ? fixRotation(page, rot.rotationDeg) : page;
  const skewDeg = estimateSkewDeg(fixed);
  return { page: deskewPage(fixed, skewDeg), rotationDeg: rot.confidence > 0 ? rot.rotationDeg : 0, skewDeg };
}

/** Whole document: pages share one orientation, so a page that cannot decide takes the strongest page's answer. */
export function straightenPages(pages: OcrPage[]): { pages: OcrPage[]; rotationDeg: number[]; skewDeg: number[] } {
  const found = pages.map((p) => detectRotation(p));
  let best = found.find((f) => f.confidence > 0) ?? null;
  for (const f of found) if (f.confidence > (best?.confidence ?? 0)) best = f;
  const out = pages.map((p, i) => {
    const f = found[i]!;
    const deg = f.confidence > 0 ? f.rotationDeg : (best ? best.rotationDeg : 0);
    const fixed = deg ? fixRotation(p, deg) : p;
    const skewDeg = estimateSkewDeg(fixed);
    return { page: deskewPage(fixed, skewDeg), deg, skewDeg };
  });
  return { pages: out.map((o) => o.page), rotationDeg: out.map((o) => o.deg), skewDeg: out.map((o) => o.skewDeg) };
}
