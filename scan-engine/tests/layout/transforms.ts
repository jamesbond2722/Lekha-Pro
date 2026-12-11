// tests/layout/transforms.ts : damage helpers for the layout tests (rotate, tilt, watermark). Pure, no randomness.
import type { OcrPage, Word } from '../../src/core/types.ts';

const RAD = Math.PI / 180;
const r2 = (n: number): number => Math.round(n * 100) / 100;

/** Tilt the page: deg > 0 makes lines go DOWN to the right (same convention as skew.ts). */
export function tiltPage(page: OcrPage, deg: number): OcrPage {
  const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), cx = page.width / 2, cy = page.height / 2;
  return { ...page, words: page.words.map((w) => {
    const dx = w.x + w.w / 2 - cx, dy = w.y + w.h / 2 - cy;
    return { ...w, x: r2(cx + dx * c - dy * s - w.w / 2), y: r2(cy + dx * s + dy * c - w.h / 2) };
  }) };
}

/** Turn the content `deg` degrees clockwise (90 / 180 / 270). Width and height swap for 90 / 270. */
export function rotatePage(page: OcrPage, deg: 90 | 180 | 270): OcrPage {
  const W = page.width, H = page.height;
  const map = (w: Word): Word => {
    if (deg === 180) return { ...w, x: r2(W - w.x - w.w), y: r2(H - w.y - w.h) };
    if (deg === 90) return { ...w, x: r2(H - w.y - w.h), y: r2(w.x), w: w.h, h: w.w };
    return { ...w, x: r2(w.y), y: r2(W - w.x - w.w), w: w.h, h: w.w };
  };
  return { ...page, width: deg === 180 ? W : H, height: deg === 180 ? H : W, words: page.words.map(map) };
}

/** Big diagonal watermark: the word printed `times` times along a diagonal, each box as tall as ~14% of the page. */
export function addWatermark(page: OcrPage, text = 'ORIGINAL', times = 3): OcrPage {
  const extra: Word[] = [];
  for (let i = 0; i < times; i++) {
    const t = (i + 0.5) / times, h = page.height * 0.14, w = Math.min(page.width * 0.4, h * 2.4);
    extra.push({ text, x: r2(page.width * (0.1 + 0.5 * t)), y: r2(page.height * (0.75 - 0.55 * t)), w: r2(w), h: r2(h), conf: 0.5 });
  }
  return { ...page, words: [...page.words, ...extra] };
}
