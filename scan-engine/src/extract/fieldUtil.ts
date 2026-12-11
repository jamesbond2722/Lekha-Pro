// src/extract/fieldUtil.ts : small helpers to build Field<T> values with evidence.
import type { BBox, Field, FieldStatus, Issue, Word } from '../core/types.ts';

export interface Extracted<T> { field: Field<T>; issues: Issue[] }

export function bboxOf(page: number, words: Word[]): BBox | undefined {
  const ws = words.filter((w) => Number.isFinite(w.x) && Number.isFinite(w.y));
  if (ws.length === 0) return undefined;
  const x1 = Math.min(...ws.map((w) => w.x)), y1 = Math.min(...ws.map((w) => w.y));
  const x2 = Math.max(...ws.map((w) => w.x + Math.max(0, w.w))), y2 = Math.max(...ws.map((w) => w.y + Math.max(0, w.h)));
  return { page, x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}
export function mk<T>(value: T | null, confidence: number, status: FieldStatus, more: Partial<Field<T>> = {}): Field<T> {
  const c = Math.max(0, Math.min(1, Math.round(confidence * 100) / 100));
  return { value, confidence: c, status, ...more };
}
export function missingField<T>(): Field<T> { return { value: null, confidence: 0, status: 'missing' }; }
export function issue(code: string, severity: Issue['severity'], message: string, field?: string, fix?: string): Issue {
  const i: Issue = { code, severity, message };
  if (field) i.field = field;
  if (fix) i.fix = fix;
  return i;
}
export const wordsText = (ws: Word[]): string => ws.map((w) => w.text).join(' ');
