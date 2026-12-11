// src/fixtures/docOps.ts
// Changes to the PRINTED look of a bill (not damage): join documents, add pages, restyle amounts, add notes and decoy numbers.
// Every function returns a new document and leaves its input alone.
import type { OcrDocument, OcrPage, Word } from '../core/types.ts';
import { hashString } from './random.ts';
import { measureWord, SPACE_W } from './render.ts';
import { cloneDoc, isFreeBox, isMoneyWord, placeText, r2, textWidth, textWords } from './noiseUtil.ts';

/** Several documents become one: pages are renumbered 0..n-1. */
export function concatDocs(docs: OcrDocument[], id: string, fileName: string): OcrDocument {
  const pages: OcrPage[] = [];
  for (const d of docs) for (const p of d.pages) pages.push({ ...p, index: pages.length, words: p.words.map((w) => ({ ...w })) });
  const first = docs[0] as OcrDocument;
  return { id, fileName, fileHash: 'fake' + hashString(docs.map((d) => d.fileHash).join('+')).toString(16).padStart(8, '0'), source: first.source, pages };
}
export function withPages(doc: OcrDocument, extra: OcrPage[]): OcrDocument {
  const out = cloneDoc(doc);
  for (const p of extra) out.pages.push({ ...p, index: out.pages.length, words: p.words.map((w) => ({ ...w })) });
  out.fileHash = 'fake' + hashString(doc.fileHash + ':' + extra.length + ':' + extra.map((p) => p.words.length).join(',')).toString(16).padStart(8, '0');
  return out;
}
export const blankPage = (index: number, width = 595, height = 842): OcrPage => ({ index, width, height, words: [] });

/** A page made of lines of text: [x, y, size, text] */
export function textPage(index: number, width: number, height: number, lines: [number, number, number, string][]): OcrPage {
  const words: Word[] = [];
  for (const [x, y, size, text] of lines) words.push(...textWords(text, x, y, size));
  return { index, width, height, words };
}

/** 'Rs.' / '₹' / 'INR' in front of every amount. glued = one word ('₹1,200.00'), separate = its own word when there is room. */
export function prefixMoney(doc: OcrDocument, prefix: string, mode: 'glued' | 'separate'): OcrDocument {
  const out = cloneDoc(doc), pw = measureWord(prefix, 9);
  for (const p of out.pages) {
    const add: Word[] = [];
    for (const w of p.words) {
      if (!isMoneyWord(w.text)) continue;
      const room = { x: w.x - pw - w.h * 0.4, y: w.y, w: pw, h: w.h };
      if (mode === 'separate' && isFreeBox(p, room)) { add.push({ text: prefix, x: r2(room.x), y: w.y, w: r2(pw * (w.h / 9)), h: w.h }); continue; }
      const extra = measureWord(prefix, w.h);
      w.text = prefix + w.text; w.x = r2(Math.max(0, w.x - extra)); w.w = r2(w.w + extra);
    }
    p.words.push(...add);
  }
  return out;
}

/** Negative amounts printed another way: '(1,200.00)', '1,200.00-', or '1,200.00 Cr' (a glued 'Cr' when there is no room for its own word). */
export function restyleNegatives(doc: OcrDocument, mode: 'brackets' | 'trailing' | 'cr'): OcrDocument {
  const out = cloneDoc(doc);
  for (const p of out.pages) {
    const add: Word[] = [];
    for (const w of p.words) {
      if (!isMoneyWord(w.text) || !w.text.startsWith('-')) continue;
      const abs = w.text.slice(1);
      if (mode === 'brackets') { w.text = `(${abs})`; w.w = r2(w.w + measureWord('()', w.h) - measureWord('-', w.h)); }
      else if (mode === 'trailing') w.text = abs + '-';
      else {
        const cw = measureWord('Cr', w.h), spot = { x: w.x + w.w + w.h * 0.3, y: w.y, w: cw, h: w.h };
        w.text = abs; w.w = r2(w.w - measureWord('-', w.h));
        if (isFreeBox(p, spot)) add.push({ text: 'Cr', x: r2(spot.x), y: w.y, w: r2(cw), h: w.h });
        else { w.text = abs + 'Cr'; w.w = r2(w.w + cw); }
      }
    }
    p.words.push(...add);
  }
  return out;
}

/** 1,23,456.78 -> 123,456.78 and 123456.78 -> 123,456.78 (Western grouping). Right edges stay where they were. */
export function toWesternGrouping(doc: OcrDocument): OcrDocument {
  const out = cloneDoc(doc);
  for (const p of out.pages) for (const w of p.words) {
    if (!isMoneyWord(w.text)) continue;
    const neg = w.text.startsWith('-'), body = neg ? w.text.slice(1) : w.text, dot = body.indexOf('.');
    const whole = body.slice(0, dot).split(',').join(''), frac = body.slice(dot);
    let g = '';
    for (let i = 0; i < whole.length; i++) { if (i > 0 && (whole.length - i) % 3 === 0) g += ','; g += whole[i]; }
    const t = (neg ? '-' : '') + g + frac;
    if (t === w.text) continue;
    const nw = (w.w * t.length) / w.text.length;
    w.x = r2(w.x + w.w - nw); w.w = r2(nw); w.text = t;
  }
  return out;
}

/** Text put at the first free place of the page, scanning from the bottom up (a footnote). Returns false when there was no room. */
export function addFootnote(doc: OcrDocument, pageIdx: number, text: string, size = 8): { doc: OcrDocument; placed: boolean } {
  const out = cloneDoc(doc), p = out.pages[pageIdx] as OcrPage;
  const left = p.words.reduce((m, w) => Math.min(m, w.x), p.width);
  const spots: { x: number; y: number }[] = [];
  for (let y = p.height - size - 4; y > p.height * 0.3; y -= 3) spots.push({ x: Math.max(4, left), y });
  return { doc: out, placed: placeText(p, text, size, spots) };
}

/** Lines of text near the first word equal to `anchorText` (below it, then anywhere free in the top 45% of the page). Returns how many were placed. */
export function addNearWord(doc: OcrDocument, pageIdx: number, anchorText: string, lines: string[]): { doc: OcrDocument; placed: number } {
  const out = cloneDoc(doc), p = out.pages[pageIdx] as OcrPage;
  const a = p.words.find((w) => w.text === anchorText);
  let placed = 0;
  for (const line of lines) {
    const size = a ? a.h : 9, spots: { x: number; y: number }[] = [];
    if (a) {
      const row = p.words.filter((w) => Math.abs(w.y - a.y) < a.h * 0.5 && w.x < a.x && a.x - w.x < 160);
      const x0 = row.length ? row.reduce((m, w) => Math.min(m, w.x), a.x) : a.x;
      for (let k = 1; k <= 8; k++) spots.push({ x: x0, y: a.y + k * size * 1.55 });
    }
    for (let y = 6; y < p.height * 0.45; y += 3) for (let x = 10; x < p.width - textWidth(line, size) - 4; x += 12) spots.push({ x, y });
    if (placeText(p, line, size, spots)) placed++;
  }
  return { doc: out, placed };
}

/** Every word equal to `from` on every page gets the text `to` (box widened to the right edge). Used for label wording (SGST -> UTGST). */
export function relabel(doc: OcrDocument, from: string, to: string): OcrDocument {
  const out = cloneDoc(doc);
  for (const p of out.pages) for (const w of p.words) if (w.text === from) { w.w = r2((w.w * to.length) / from.length); w.text = to; }
  return out;
}

/** A clean scan: source 'ocr' and a high confidence (0.90 to 0.99) on every word. No other change. */
export function asScan(doc: OcrDocument, seed: number): OcrDocument {
  const out = cloneDoc(doc); out.source = 'ocr';
  let h = (seed ^ 0x9E3779B9) >>> 0;
  for (const p of out.pages) for (const w of p.words) { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; w.conf = 0.9 + ((h % 1000) / 1000) * 0.09; w.conf = Math.round(w.conf * 1000) / 1000; }
  return out;
}
export { SPACE_W };
