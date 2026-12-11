// src/fixtures/render.ts
// Lays text out as positioned words, the same shape a real PDF-text or OCR reader gives.
// Origin top-left, y grows down, units = points (A4 portrait = 595 x 842).
// Width model: every character is 0.52 x font size wide; a space between words is 0.3 x font size.
import type { OcrPage, Word } from '../core/types.ts';
import type { Rng } from './random.ts';

export const CHAR_W = 0.52;
export const SPACE_W = 0.3;
export const PITCH = 1.55;            // line pitch = font size x PITCH
export const A4 = { w: 595, h: 842 } as const;
export const A4_LANDSCAPE = { w: 842, h: 595 } as const;

const len = (s: string): number => Array.from(s).length;
export function measureWord(word: string, size: number): number { return len(word) * CHAR_W * size; }
export function measure(text: string, size: number): number {
  const ws = text.split(' ').filter((w) => w !== '');
  if (ws.length === 0) return 0;
  return ws.reduce((a, w) => a + measureWord(w, size), 0) + (ws.length - 1) * SPACE_W * size;
}
export function longestWord(text: string, size: number): number {
  return text.split(' ').reduce((m, w) => Math.max(m, measureWord(w, size)), 0);
}
/** Greedy word wrap. A single word longer than maxW stays on its own line (never cut). */
export function wrapText(text: string, maxW: number, size: number): string[] {
  const ws = text.split(' ').filter((w) => w !== '');
  const out: string[] = [];
  let cur = '';
  for (const w of ws) {
    const next = cur === '' ? w : cur + ' ' + w;
    if (cur !== '' && measure(next, size) > maxW) { out.push(cur); cur = w; } else cur = next;
  }
  if (cur !== '') out.push(cur);
  return out;
}
const r2 = (n: number): number => Math.round(n * 100) / 100;

export interface TextOpts { size?: number; align?: 'left' | 'right' | 'center'; conf?: number }

export class PageBuilder {
  words: Word[] = [];
  constructor(readonly width: number, readonly height: number, private rng: Rng, private jitter = true) {}
  /** Draws one line of text. (x, y) is the top-left corner; for right/center align x is the right edge / the middle. Returns the text width. */
  text(x: number, y: number, str: string, o: TextOpts = {}): number {
    const size = o.size ?? 9;
    const ws = str.split(' ').filter((w) => w !== '');
    if (ws.length === 0) return 0;
    const total = measure(str, size);
    let cx = o.align === 'right' ? x - total : o.align === 'center' ? x - total / 2 : x;
    const rowJ = this.jitter ? (this.rng.next() - 0.5) * 1.0 : 0;
    for (const w of ws) {
      const ww = measureWord(w, size);
      const wordJ = this.jitter ? (this.rng.next() - 0.5) * 0.3 : 0;
      const word: Word = { text: w, x: r2(cx), y: r2(y + rowJ + wordJ), w: r2(ww), h: size };
      if (o.conf !== undefined) word.conf = o.conf;
      this.words.push(word);
      cx += ww + SPACE_W * size;
    }
    return total;
  }
  /** Draws several wrapped lines, returns the y after the last line. */
  block(x: number, y: number, lines: string[], o: TextOpts = {}): number {
    const size = o.size ?? 9;
    let cy = y;
    for (const l of lines) { this.text(x, cy, l, o); cy += size * PITCH; }
    return cy;
  }
  toPage(index: number, height?: number): OcrPage { return { index, width: this.width, height: height ?? this.height, words: this.words }; }
}
