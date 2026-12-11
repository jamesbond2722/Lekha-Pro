// tests/classify/helpers.ts : builds small test pages and retitles generated bills.
import type { OcrPage, Word } from '../../src/core/types.ts';
import { generateBill } from '../../src/fixtures/generator.ts';
import type { TemplateId } from '../../src/fixtures/templates/types.ts';

export interface L { t: string; size?: number; y?: number; x?: number; center?: boolean }
const CW = 0.52; const SW = 0.3;
/** One page from text lines. Lines are stacked down the page unless y is given. */
export function mkPage(index: number, lines: (string | L)[], w = 595, h = 842): OcrPage {
  const words: Word[] = []; let y = 40;
  for (const raw of lines) {
    const l: L = typeof raw === 'string' ? { t: raw } : raw;
    const size = l.size ?? 9; const ws = l.t.split(' ').filter((s) => s !== '');
    const total = ws.reduce((a, s) => a + [...s].length * CW * size, 0) + Math.max(0, ws.length - 1) * SW * size;
    let x = l.x ?? (l.center ? (w - total) / 2 : 30); const yy = l.y ?? y;
    for (const s of ws) { const sw = [...s].length * CW * size; words.push({ text: s, x, y: yy, w: sw, h: size }); x += sw + SW * size; }
    y = yy + size * 1.55;
  }
  return { index, width: w, height: h, words };
}
/** Replaces the biggest line near the top of a page by a new title (same size and position, centred where it was). */
export function retitle(page: OcrPage, title: string): OcrPage {
  const inv = page.words.filter((w) => (w.text.toLowerCase() === 'invoice' || w.text.toLowerCase() === 'cash') && w.y < page.height * 0.3).sort((p, q) => p.y - q.y)[0];
  if (!inv) throw new Error('retitle: no title word found');
  const hmax = inv.h;
  const tw = page.words.filter((w) => Math.abs(w.y - inv.y) < 2 && w.h === hmax);
  const y = Math.min(...tw.map((w) => w.y)); const cx = (Math.min(...tw.map((w) => w.x)) + Math.max(...tw.map((w) => w.x + w.w))) / 2;
  const keep = page.words.filter((w) => !tw.includes(w));
  const ws = title.split(' '); const total = ws.reduce((a, s) => a + s.length * CW * hmax, 0) + (ws.length - 1) * SW * hmax;
  let x = cx - total / 2; const added: Word[] = [];
  for (const s of ws) { const sw = s.length * CW * hmax; added.push({ text: s, x, y, w: sw, h: hmax }); x += sw + SW * hmax; }
  return { ...page, words: [...keep, ...added] };
}
export function billPages(t: TemplateId, seed: number): OcrPage[] { return generateBill(t, seed).doc.pages; }
export function withIndex(pages: OcrPage[]): OcrPage[] { return pages.map((p, i) => ({ ...p, index: i })); }
