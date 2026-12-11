// src/fixtures/noiseExtra.ts
// Things added ON TOP of a bill: stamps, a watermark, phone numbers and PIN codes next to amounts. The input is never changed.
import type { OcrDocument, OcrPage, Word } from '../core/types.ts';
import { Rng } from './random.ts';
import { measureWord } from './render.ts';
import { clamp01, cloneDoc, isFreeBox, isMoneyWord, noiseRng, r2, textWords, textWidth } from './noiseUtil.ts';

export interface StampOptions { words?: string[]; dropCovered?: boolean }
const STAMPS = ['PAID', 'RECEIVED', 'CHECKED', 'PASSED'];
/** A rubber stamp over a printed amount: a big word (PAID, RECEIVED ...) laid across the amount. 1 stamp, 2 when strength >= 0.5, 0 when strength = 0.
 *  Words under the stamp get a low confidence. With dropCovered they are removed (the stamp hides them). */
export function stampOverlay(doc: OcrDocument, seed: number, strength: number, o: StampOptions = {}): OcrDocument {
  const s = clamp01(strength), rng = noiseRng(seed, 'stampOverlay'), out = cloneDoc(doc);
  if (s === 0) return out;
  const count = s >= 0.5 ? 2 : 1;
  for (let k = 0; k < count; k++) {
    const cands: { p: OcrPage; w: Word }[] = [];
    for (const p of out.pages) for (const w of p.words) if (isMoneyWord(w.text) && w.y > p.height * 0.25) cands.push({ p, w });
    if (cands.length === 0) break;
    const c = rng.pick(cands), h = rng.int(14, 20), text = o.words?.[k % o.words.length] ?? rng.pick(STAMPS);
    const w = measureWord(text, h), x = Math.max(0, Math.min(c.p.width - w, c.w.x + c.w.w / 2 - w / 2)), y = Math.max(0, c.w.y + c.w.h / 2 - h / 2);
    const box = { x, y, w, h };
    const covered = (q: Word): boolean => q.x < box.x + box.w && q.x + q.w > box.x && q.y < box.y + box.h && q.y + q.h > box.y;
    if (o.dropCovered) c.p.words = c.p.words.filter((q) => !covered(q));
    else for (const q of c.p.words) if (covered(q)) q.conf = Math.min(q.conf ?? 1, 0.4);
    c.p.words.push({ text, x: r2(x), y: r2(y), w: r2(w), h, conf: r2(0.5 + rng.next() * 0.3) });
  }
  return out;
}

export interface WatermarkOptions { text?: string }
/** A big diagonal word (default ORIGINAL) from lower left to upper right, reported as 2-3 letter chunks of low confidence on every page.
 *  Strength sets the letter height (30 to 60 pt). Chunks overlap the table on purpose. strength 0 = no watermark. */
export function watermark(doc: OcrDocument, seed: number, strength: number, o: WatermarkOptions = {}): OcrDocument {
  const s = clamp01(strength), rng = noiseRng(seed, 'watermark'), out = cloneDoc(doc);
  if (s === 0) return out;
  const text = (o.text ?? 'ORIGINAL').toUpperCase().replace(/ /g, '');
  const chunks: string[] = [];
  for (let i = 0; i < text.length;) { const n = Math.min(text.length - i, rng.int(2, 3)); chunks.push(text.slice(i, i + n)); i += n; }
  for (const p of out.pages) {
    const h = r2(30 + 30 * s), x0 = p.width * 0.18, y0 = p.height * 0.78, x1 = p.width * 0.82, y1 = p.height * 0.22;
    chunks.forEach((t, i) => {
      const f = chunks.length === 1 ? 0.5 : i / (chunks.length - 1), w = measureWord(t, h) * 1.15;
      const x = Math.min(Math.max(0, x0 + (x1 - x0) * f - w / 2), Math.max(0, p.width - w));
      const y = Math.min(Math.max(0, y0 + (y1 - y0) * f - h / 2), Math.max(0, p.height - h));
      p.words.push({ text: t, x: r2(x), y: r2(y), w: r2(w), h, conf: r2(0.3 + rng.next() * 0.25) });
    });
  }
  return out;
}

function digits(rng: Rng, n: number, first: [number, number]): string {
  let s = String(rng.int(first[0], first[1]));
  while (s.length < n) s += String(rng.int(0, 9));
  return s;
}
function decoyText(rng: Rng): string {
  switch (rng.int(0, 4)) {
    case 0: return `Ph: ${digits(rng, 10, [6, 9])}`;
    case 1: return `Mob: ${digits(rng, 10, [6, 9])}`;
    case 2: return `PIN ${digits(rng, 6, [1, 8])}`;
    case 3: return `A/c ${digits(rng, rng.int(11, 16), [1, 9])}`;
    default: return `Tel: 0${digits(rng, 3, [2, 8])}-${digits(rng, 6, [2, 9])}`;
  }
}
/** Phone numbers, PIN codes and bank account numbers placed right beside printed amounts (left, above, below or right of one),
 *  only where nothing is printed. ceil(4 x strength) of them. The number words never contain a decimal point. */
export function phoneNumbersAndPins(doc: OcrDocument, seed: number, strength: number): OcrDocument {
  const s = clamp01(strength), rng = noiseRng(seed, 'phoneNumbersAndPins'), out = cloneDoc(doc);
  if (s === 0) return out;
  const want = Math.ceil(4 * s);
  let placed = 0;
  for (let tries = 0; tries < 40 && placed < want; tries++) {
    const anchors: { p: OcrPage; w: Word }[] = [];
    for (const p of out.pages) for (const w of p.words) if (isMoneyWord(w.text)) anchors.push({ p, w });
    if (anchors.length === 0) break;
    const { p, w } = rng.pick(anchors), text = decoyText(rng), size = w.h, tw = textWidth(text, size);
    const spots = rng.shuffle([
      { x: w.x - tw - size, y: w.y }, { x: w.x + w.w - tw, y: w.y - size * 1.5 }, { x: w.x + w.w - tw, y: w.y + size * 1.5 }, { x: w.x + w.w + size, y: w.y },
    ]);
    const spot = spots.find((c) => isFreeBox(p, { x: c.x, y: c.y, w: tw, h: size }));
    if (spot) { p.words.push(...textWords(text, spot.x, spot.y, size)); placed++; }
  }
  return out;
}
