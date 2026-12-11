// src/fixtures/noiseGeo.ts
// Position-level damage: jitter, tilt (phone photo), page rotation. The input is never changed.
import type { OcrDocument, OcrPage, Word } from '../core/types.ts';
import { clamp01, cloneDoc, noiseRng, r2 } from './noiseUtil.ts';

/** Every word moves by up to 0.35 x strength x its height in each direction. Words that were inside the page stay inside. */
export function jitter(doc: OcrDocument, seed: number, strength: number): OcrDocument {
  const s = clamp01(strength), rng = noiseRng(seed, 'jitter'), out = cloneDoc(doc);
  if (s === 0) return out;
  for (const p of out.pages) for (const w of p.words) {
    const was = insidePage(w, p);
    const dx = (rng.next() * 2 - 1) * 0.35 * s * w.h, dy = (rng.next() * 2 - 1) * 0.35 * s * w.h;
    const nx = w.x + dx, ny = w.y + dy;
    if (!was || (nx >= 0 && ny >= 0 && nx + w.w <= p.width && ny + w.h <= p.height)) { w.x = r2(nx); w.y = r2(ny); }
  }
  return out;
}
const insidePage = (w: Word, p: OcrPage): boolean => w.x >= 0 && w.y >= 0 && w.x + w.w <= p.width && w.y + w.h <= p.height;

/** Tilts every page by angleDeg about its centre. Positive = a text line goes DOWN to the right (y grows downward).
 *  Word boxes keep their size (they are placed by their centres). A tiny per-page wobble (up to 0.1 x strength degree) imitates a phone's perspective.
 *  If the tilt would push a word outside the page, the whole page content is shrunk about the centre until it fits. */
export function skew(doc: OcrDocument, angleDeg: number, seed = 0, strength = 1): OcrDocument {
  const out = cloneDoc(doc), rng = noiseRng(seed, 'skew'), s = clamp01(strength);
  const base = Number.isFinite(angleDeg) ? angleDeg : 0;
  for (const p of out.pages) {
    const a = ((base + (rng.next() - 0.5) * 0.2 * s) * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
    const cx = p.width / 2, cy = p.height / 2;
    const moved = p.words.map((w) => {
      const dx = w.x + w.w / 2 - cx, dy = w.y + w.h / 2 - cy;
      return { w, mx: cx + dx * c - dy * sn, my: cy + dx * sn + dy * c };
    });
    let k = 1;
    for (const m of moved) {
      const hx = Math.abs(m.mx - cx) + m.w.w / 2, hy = Math.abs(m.my - cy) + m.w.h / 2;
      if (hx > cx) k = Math.min(k, cx / hx);
      if (hy > cy) k = Math.min(k, cy / hy);
    }
    for (const m of moved) {
      const w = m.w;
      w.w = r2(w.w * k); w.h = r2(w.h * k);
      w.x = r2(cx + (m.mx - cx) * k - w.w / 2); w.y = r2(cy + (m.my - cy) * k - w.h / 2);
    }
  }
  return out;
}

/** Turns the page content clockwise by 90, 180 or 270 degrees, the way the words would be reported for a page scanned sideways or upside down:
 *  the text stays readable, only the boxes move (for 90 and 270 they become tall and the page width and height swap). 180 also reverses the word order.
 *  The adapter field rotationDeg is NOT set: the engine has to find the rotation itself. */
export function rotate90or180(doc: OcrDocument, degrees: 90 | 180 | 270): OcrDocument {
  if (degrees !== 90 && degrees !== 180 && degrees !== 270) throw new RangeError('rotate90or180: degrees must be 90, 180 or 270');
  const out = cloneDoc(doc);
  for (const p of out.pages) {
    const W = p.width, H = p.height;
    const turned = p.words.map((w): Word => {
      if (degrees === 180) return { ...w, x: r2(W - w.x - w.w), y: r2(H - w.y - w.h) };
      if (degrees === 90) return { ...w, x: r2(H - w.y - w.h), y: r2(w.x), w: w.h, h: w.w };
      return { ...w, x: r2(w.y), y: r2(W - w.x - w.w), w: w.h, h: w.w };
    });
    p.words = degrees === 180 ? turned.reverse() : turned;
    if (degrees !== 180) { p.width = H; p.height = W; }
  }
  return out;
}
