// path: src/extract/tableHeaderHelpers.ts
import type { Line } from '../layout/lines';
import { COLUMN_DICTIONARY, NEGATIVE_HEADERS, type ColumnType } from './columnDictionary';

export const POS_TOLERANCE = 2;

export function normalizeHeaderWord(w: string): string {
  return w
    .toLowerCase()
    .replace(/[.:;,!()[\]{}\-_/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function classifyHeaderWord(w: string): { type: ColumnType | null; score: number } {
  const n = normalizeHeaderWord(w);
  if (!n) return { type: null, score: 0 };
  if (/\bcgst\b/.test(n) && /\b(amt|amount)\b/.test(n)) return { type: 'cgstAmt', score: 95 };
  if (/\bsgst\b/.test(n) && /\b(amt|amount)\b/.test(n)) return { type: 'sgstAmt', score: 95 };
  if (/\bigst\b/.test(n) && /\b(amt|amount)\b/.test(n)) return { type: 'igstAmt', score: 95 };
  for (const neg of NEGATIVE_HEADERS) {
    if (n === neg || n.startsWith(neg + ' ') || n.endsWith(' ' + neg)) {
      return { type: null, score: 0 };
    }
  }
  let best: { type: ColumnType | null; score: number } = { type: null, score: 0 };
  for (const def of COLUMN_DICTIONARY) {
    for (const syn of def.synonyms) {
      if (n === syn) return { type: def.type, score: 100 };
      if (n.startsWith(syn + ' ') || n.endsWith(' ' + syn)) {
        if (best.score < 80) best = { type: def.type, score: 80 };
      }
      if (n.length > 2 && syn.length > 2 && (n.includes(syn) || syn.includes(n))) {
        if (best.score < 50) best = { type: def.type, score: 50 };
      }
    }
  }
  return best;
}

export function mergeTwoLineHeaders(rowA: Line, rowB: Line): Line {
  const merged = rowA.words.map(w => ({ ...w }));
  for (const bWord of rowB.words) {
    let bestIdx = -1;
    let bestOverlap = 0;
    const bMid = bWord.x + bWord.w / 2;
    for (let i = 0; i < merged.length; i++) {
      const a = merged[i];
      const aMid = a.x + a.w / 2;
      const overlap = Math.min(a.x + a.w, bWord.x + bWord.w) - Math.max(a.x, bWord.x);
      if (overlap > bestOverlap) {
        bestOverlap = overlap;
        bestIdx = i;
      } else if (overlap <= 0 && bestIdx === -1 && Math.abs(aMid - bMid) <= POS_TOLERANCE * 4) {
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) {
      merged[bestIdx] = {
        ...merged[bestIdx],
        text: (merged[bestIdx].text + ' ' + bWord.text).trim(),
      };
    } else {
      merged.push({ ...bWord });
    }
  }
  merged.sort((a, b) => a.x - b.x);
  return { ...rowA, words: merged, text: merged.map(w => w.text).join(' ') };
}
