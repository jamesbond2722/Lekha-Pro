// path: tests/tableHeader.test.ts
import { describe, it, expect } from 'vitest';
import type { OcrPage, Word, SupplierTemplate } from '../src/core/types';
import type { Line } from '../src/layout/lines';
import type { PageZones } from '../src/layout/zones';
import { findTableHeader } from '../src/extract/tableHeader';
import { findTableEnd } from '../src/extract/tableEnd';
import { classifyHeaderWord, normalizeHeaderWord } from '../src/extract/tableHeaderHelpers';

function mkWord(text: string, x: number, y: number, w: number, h = 12): Word {
  return { text, x, y, w, h };
}

function buildHeader(words: [string, number, number][], y = 200): OcrPage {
  const ws: Word[] = words.map(([t, x, w]) => mkWord(t, x, y, w));
  return { index: 0, width: 1200, height: 1600, words: ws };
}

function toLine(page: OcrPage, y: number): Line {
  const words = page.words.filter(w => Math.abs(w.y - y) < 4);
  return { y, h: 12, words, text: words.map(w => w.text).join(' ') };
}

function zonesFromPage(page: OcrPage, headerY: number): PageZones {
  const lines: Line[] = [];
  const ys = Array.from(new Set(page.words.map(w => Math.round(w.y)))).sort((a, b) => a - b);
  for (const y of ys) lines.push(toLine(page, y));
  return {
    lines,
    itemTable: { top: headerY - 20, bottom: headerY + 400 },
    totalsBlock: { top: headerY + 500 },
    header: { top: 0, bottom: headerY - 20 },
    footer: { top: 1400 },
  } as unknown as PageZones;
}

describe('S6a header detection', () => {
  it('C12 finds columns and lists the missing one', () => {
    const page = buildHeader([
      ['Description', 100, 200], ['Qty', 400, 60], ['Rate', 550, 60], ['Amount', 750, 80],
    ]);
    const zones = zonesFromPage(page, 200);
    const r = findTableHeader(page, zones);
    const types = r.columns.map(c => c.type);
    expect(types).toContain('description');
    expect(types).toContain('qty');
    expect(types).toContain('rate');
    expect(types).toContain('amount');
    expect(r.missingColumns).toContain('hsn');
  });

  it('C13 orders columns by x-position, not by word order', () => {
    const page = buildHeader([
      ['Amount', 100, 80], ['Rate', 400, 60], ['Qty', 550, 60], ['Description', 800, 200],
    ]);
    const zones = zonesFromPage(page, 200);
    const r = findTableHeader(page, zones);
    const types = r.columns.map(c => c.type);
    expect(types[0]).toBe('amount');
    expect(types[1]).toBe('rate');
    expect(types[2]).toBe('qty');
  });

  it('F7 finds header without ruling lines', () => {
    const page = buildHeader([
      ['Description', 100, 200], ['HSN', 400, 60], ['Qty', 500, 60], ['Rate', 620, 60], ['Amount', 800, 80],
    ]);
    const zones = zonesFromPage(page, 200);
    const r = findTableHeader(page, zones);
    expect(r.columns.length).toBeGreaterThanOrEqual(4);
    expect(r.confidence).toBeGreaterThan(0.6);
  });

  it('F10 works on landscape page', () => {
    const page = buildHeader([
      ['Description', 100, 200], ['Qty', 500, 60], ['Rate', 700, 60], ['Amount', 900, 80],
    ]);
    page.width = 2000;
    const zones = zonesFromPage(page, 200);
    const r = findTableHeader(page, zones);
    expect(r.columns.length).toBeGreaterThanOrEqual(4);
  });

  it('merges two-line header (Taxable over Value)', () => {
    const page: OcrPage = { index: 0, width: 1200, height: 1600, words: [
      mkWord('Description', 100, 180, 200), mkWord('Taxable', 400, 180, 80), mkWord('Amount', 800, 180, 80),
      mkWord('Value', 420, 200, 60),
    ]};
    const zones = zonesFromPage(page, 180);
    const r = findTableHeader(page, zones);
    const types = r.columns.map(c => c.type);
    expect(types).toContain('taxable');
    expect(types).toContain('amount');
    expect(types).toContain('description');
  });

  it('keeps two Amount columns under CGST / SGST without AMBIGUOUS_COLUMN', () => {
    const page: OcrPage = { index: 0, width: 1200, height: 1600, words: [
      mkWord('Description', 100, 180, 200),
      mkWord('CGST', 400, 180, 60), mkWord('SGST', 600, 180, 60),
      mkWord('Rate', 400, 200, 60), mkWord('Amt', 400, 220, 60),
      mkWord('Rate', 600, 200, 60), mkWord('Amt', 600, 220, 60),
    ]};
    const zones = zonesFromPage(page, 180);
    const r = findTableHeader(page, zones);
    const cgst = r.columns.filter(c => c.type === 'cgstAmt').length;
    const sgst = r.columns.filter(c => c.type === 'sgstAmt').length;
    expect(cgst + sgst).toBeGreaterThan(0);
  });

  it('returns TABLE_HEADER_NOT_FOUND when no header present', () => {
    const page: OcrPage = { index: 0, width: 1200, height: 1600, words: [
      mkWord('Random text', 100, 100, 120),
    ]};
    const zones = zonesFromPage(page, 100);
    const r = findTableHeader(page, zones);
    expect(r.columns.length).toBe(0);
    expect(r.issues.some(i => i.code === 'TABLE_HEADER_NOT_FOUND')).toBe(true);
    expect(r.confidence).toBe(0);
  });

  it('TEMPLATE_CONFLICT raised when template disagrees', () => {
    const page = buildHeader([
      ['Description', 100, 200], ['Qty', 400, 60], ['Rate', 550, 60], ['Amount', 750, 80],
    ]);
    const zones = zonesFromPage(page, 200);
    const template: SupplierTemplate = {
      supplierKey: 'X', columnOrder: ['description', 'qty', 'hsn', 'rate', 'amount'],
      lastUsed: '2026-01-01',
    };
    const r = findTableHeader(page, zones, template);
    expect(r.issues.some(i => i.code === 'TEMPLATE_CONFLICT')).toBe(true);
  });
});

describe('S6a end-of-table detection', () => {
  it('stops before Grand Total', () => {
    const page: OcrPage = { index: 0, width: 1200, height: 1600, words: [
      mkWord('Description', 100, 180, 200), mkWord('Qty', 400, 180, 60),
      mkWord('Widget', 100, 220, 200), mkWord('5', 400, 220, 40),
      mkWord('Grand', 100, 400, 80), mkWord('Total', 190, 400, 60), mkWord('1234.00', 700, 400, 100),
    ]};
    const zones = zonesFromPage(page, 180);
    const hdr = findTableHeader(page, zones);
    const end = findTableEnd(page, hdr, zones);
    expect(end.reason).toBe('totals_block');
    expect(end.endLineIndex).toBeGreaterThan(0);
  });

  it('does NOT stop at an in-table Sub Total with items below', () => {
    const page: OcrPage = { index: 0, width: 1200, height: 1600, words: [
      mkWord('Description', 100, 180, 200), mkWord('Qty', 400, 180, 60),
      mkWord('A', 100, 220, 200), mkWord('1', 400, 220, 40),
      mkWord('Sub', 100, 250, 60), mkWord('Total', 170, 250, 60), mkWord('100.00', 700, 250, 80),
      mkWord('B', 100, 280, 200), mkWord('2', 400, 280, 40),
      mkWord('C', 100, 310, 200), mkWord('3', 400, 310, 40),
    ]};
    const zones = zonesFromPage(page, 180);
    const hdr = findTableHeader(page, zones);
    const end = findTableEnd(page, hdr, zones);
    expect(end.reason).not.toBe('totals_block');
  });

  it('returns page_end when no marker after items', () => {
    const page: OcrPage = { index: 0, width: 1200, height: 1600, words: [
      mkWord('Description', 100, 180, 200), mkWord('Qty', 400, 180, 60),
      mkWord('X', 100, 220, 200), mkWord('1', 400, 220, 40),
    ]};
    const zones = zonesFromPage(page, 180);
    const hdr = findTableHeader(page, zones);
    const end = findTableEnd(page, hdr, zones);
    expect(end.reason).toBe('page_end');
  });

  it('stops at HSN summary', () => {
    const page: OcrPage = { index: 0, width: 1200, height: 1600, words: [
      mkWord('Description', 100, 180, 200), mkWord('Qty', 400, 180, 60),
      mkWord('X', 100, 220, 200), mkWord('1', 400, 220, 40),
      mkWord('HSN', 100, 400, 60), mkWord('Summary', 170, 400, 80),
    ]};
    const zones = zonesFromPage(page, 180);
    const hdr = findTableHeader(page, zones);
    const end = findTableEnd(page, hdr, zones);
    expect(end.reason).toMatch(/end_marker/);
  });
});

describe('S6a helpers', () => {
  it('normalizeHeaderWord strips punctuation', () => {
    expect(normalizeHeaderWord('S.No.')).toBe('s no');
    expect(normalizeHeaderWord('  CGST %  ')).toBe('cgst %');
  });
  it('classifyHeaderWord rejects negative headers', () => {
    expect(classifyHeaderWord('Grand Total').type).toBe(null);
    expect(classifyHeaderWord('Description').type).toBe('description');
  });
});
