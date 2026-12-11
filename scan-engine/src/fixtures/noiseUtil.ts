// src/fixtures/noiseUtil.ts
// Shared helpers for the noise functions and the special-case builders. Pure, deterministic, no input is changed.
import type { OcrDocument, OcrPage, Word } from '../core/types.ts';
import { Rng, hashString } from './random.ts';
import { measureWord, SPACE_W } from './render.ts';

/** Deep copy of a document (pages and words). Anything else on the document is copied as it is. */
export function cloneDoc(doc: OcrDocument): OcrDocument {
  const out: OcrDocument = { ...doc, pages: doc.pages.map(clonePage) };
  if (doc.qrPayloads) out.qrPayloads = doc.qrPayloads.map((q) => ({ ...q }));
  return out;
}
export function clonePage(p: OcrPage): OcrPage { return { ...p, words: p.words.map((w) => ({ ...w })) }; }

/** Strength is a number from 0 to 1. NaN and out-of-range values are clamped. */
export function clamp01(v: number): number { return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0; }
export function noiseRng(seed: number, label: string): Rng { return new Rng(((Number.isFinite(seed) ? seed : 0) ^ hashString(label)) >>> 0); }
export const r2 = (n: number): number => Math.round(n * 100) / 100;

// ---------- word classes ----------
/** 1,23,456.78  123456.78  -12.50  (12.50)  12.50-  : a printed money amount with two decimals. */
export function isMoneyWord(t: string): boolean {
  let s = t;
  if (s.startsWith('(') && s.endsWith(')')) s = s.slice(1, -1);
  if (s.startsWith('-') || s.startsWith('+')) s = s.slice(1);
  if (s.endsWith('-')) s = s.slice(0, -1);
  const dot = s.lastIndexOf('.');
  if (dot < 1 || s.length - dot !== 3) return false;
  const whole = s.slice(0, dot), frac = s.slice(dot + 1);
  if (!isDigits(frac) || whole.length === 0) return false;
  for (const ch of whole) if (!(ch >= '0' && ch <= '9') && ch !== ',') return false;
  return whole[0] !== ',' && whole[whole.length - 1] !== ',';
}
export function isDigits(s: string): boolean {
  if (s.length === 0) return false;
  for (const ch of s) if (ch < '0' || ch > '9') return false;
  return true;
}
/** Only digits and , . - ( ) % and at least one digit. */
export function isNumericWord(t: string): boolean {
  let digit = false;
  for (const ch of t) {
    if (ch >= '0' && ch <= '9') digit = true;
    else if (ch !== ',' && ch !== '.' && ch !== '-' && ch !== '(' && ch !== ')' && ch !== '%') return false;
  }
  return digit;
}
const U = (c: string): boolean => c >= 'A' && c <= 'Z';
const D = (c: string): boolean => c >= '0' && c <= '9';
/** 15 characters in the GSTIN shape: 2 digits, 5 letters, 4 digits, letter, letter-or-digit, Z, letter-or-digit. */
export function isGstinShape(t: string): boolean {
  if (t.length !== 15) return false;
  for (let i = 0; i < 15; i++) {
    const c = t[i] as string;
    const ok = i < 2 ? D(c) : i < 7 ? U(c) : i < 11 ? D(c) : i === 11 ? U(c) : i === 13 ? c === 'Z' : (U(c) || D(c));
    if (!ok) return false;
  }
  return true;
}

// ---------- geometry ----------
export interface Box { x: number; y: number; w: number; h: number }
export function overlapArea(a: Box, b: Box): number {
  const dx = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const dy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return dx > 0 && dy > 0 ? dx * dy : 0;
}
export function isFreeBox(page: OcrPage, b: Box, margin = 0.5): boolean {
  if (b.x < 0 || b.y < 0 || b.x + b.w > page.width || b.y + b.h > page.height) return false;
  const g: Box = { x: b.x - margin, y: b.y - margin, w: b.w + 2 * margin, h: b.h + 2 * margin };
  return !page.words.some((w) => overlapArea(g, w) > 0);
}

/** Words for one line of text starting at (x, y). Uses the same width model as the generator. */
export function textWords(text: string, x: number, y: number, size: number, conf?: number): Word[] {
  const out: Word[] = []; let cx = x;
  for (const part of text.split(' ')) {
    if (part === '') continue;
    const w = measureWord(part, size);
    const word: Word = { text: part, x: r2(cx), y: r2(y), w: r2(w), h: size };
    if (conf !== undefined) word.conf = conf;
    out.push(word); cx += w + SPACE_W * size;
  }
  return out;
}
export function textWidth(text: string, size: number): number {
  const ws = text.split(' ').filter((p) => p !== '');
  return ws.reduce((a, p) => a + measureWord(p, size), 0) + Math.max(0, ws.length - 1) * SPACE_W * size;
}
/** Puts a line of text at the first free spot of the candidate list. Returns true when it was placed. */
export function placeText(page: OcrPage, text: string, size: number, spots: { x: number; y: number }[], conf?: number): boolean {
  const w = textWidth(text, size);
  for (const s of spots) {
    if (isFreeBox(page, { x: s.x, y: s.y, w, h: size })) { page.words.push(...textWords(text, s.x, s.y, size, conf)); return true; }
  }
  return false;
}
