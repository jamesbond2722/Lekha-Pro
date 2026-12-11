// path: tests/table.test.ts
import { describe, it, expect } from 'vitest';
import type { OcrPage, Word } from '../src/core/types';
import type { Line } from '../src/layout/lines';
import type { PageZones } from '../src/layout/zones';
import { findTableHeader } from '../src/extract/tableHeader';
import { findTableEnd } from '../src/extract/tableEnd';
import { splitRows } from '../src/extract/rows';
import { extractLines } from '../src/extract/table';
import { joinPages } from '../src/extract/continuation';

function mkWord(text: string, x: number, y: number, w: number, h = 12): Word {
  return { text, x, y, w, h };
}

function toLine(words: Word[], y: number): Line {
  return { y, h: 12, words, text: words.map(w => w.text).join(' ') };
}

function makeZone(lines: Line[], headerY: number): PageZones {
  return {
    lines,
    itemTable: { top: headerY - 20, bottom: headerY + 2000 },
    totalsBlock: { top: headerY + 3000 },
    header: { top: 0, bottom: headerY - 20 },
    footer: { top: 5000 },
  } as unknown as PageZones;
}

function basicHeader(): OcrPage {
  return { index: 0, width: 1200, height: 1600, words: [
    mkWord('Description', 100, 180, 200), mkWord('Qty', 400, 180, 60),
    mkWord('Rate', 550, 180, 60), mkWord('Taxable', 700, 180, 80), mkWord('Amount', 900, 180, 80),
  ]};
}

function line(words: [string, number, number][], y: number): Line {
  const ws = words.map(([t, x, w]) => mkWord(t, x, y, w));
  return toLine(ws, y);
}

describe('S6b rows and cells', () => {
  it('C1 one item with a 2-line description', () => {
    const page = basicHeader();
    const lines = [
      line([['Description', 100, 200], ['Qty', 400, 60], ['Rate', 550, 60], ['Taxable', 700, 80], ['Amount', 900, 80]], 180),
      line([['Widget', 100, 200], ['2', 400, 30], ['100.00', 550, 60], ['200.00', 700, 60], ['236.00', 900, 60]], 210),
      line([['Blue', 100, 100], ['extra', 210, 60]], 222),
    ];
    const zones = makeZone(lines, 180);
    const header = findTableHeader(page, zones);
    const end = findTableEnd(page, header, zones);
    const split = splitRows(page, header, end, lines);
    expect(split.rows.length).toBe(1);
    expect(split.rows[0].lines.length).toBe(2);
    const r = extractLines(split.rows, header);
    expect(r.lines.length).toBe(1);
    expect(r.lines[0].description.value).toMatch(/Widget Blue extra/);
  });

  it('C11 Sub Total row is not an item', () => {
    const page = basicHeader();
    const lines = [
      line([['Description', 100, 200], ['Qty', 400, 60], ['Rate', 550, 60], ['Taxable', 700, 80], ['Amount', 900, 80]], 180),
      line([['Widget', 100, 200], ['2', 400, 30], ['100.00', 550, 60], ['200.00', 700, 60], ['236.00', 900, 60]], 210),
      line([['Sub', 100, 60], ['Total', 170, 60], ['200.00', 700, 60]], 240),
      line([['Gadget', 100, 200], ['1', 400, 30], ['300.00', 550, 60], ['300.00', 700, 60], ['354.00', 900, 60]], 270),
    ];
    const zones = makeZone(lines, 180);
    const header = findTableHeader(page, zones);
    const end = findTableEnd(page, header, zones);
    const split = splitRows(page, header, end, lines);
    expect(split.rows.length).toBe(2);
  });

  it('C5 fractional qty stored as milli-units', () => {
    const page = basicHeader();
    const lines = [
      line([['Description', 100, 200], ['Qty', 400, 60], ['Rate', 550, 60], ['Taxable', 700, 80], ['Amount', 900, 80]], 180),
      line([['Oil', 100, 200], ['2.250', 400, 60], ['100.00', 550, 60], ['225.00', 700, 60], ['265.50', 900, 60]], 210),
    ];
    const zones = makeZone(lines, 180);
    const header = findTableHeader(page, zones);
    const end = findTableEnd(page, header, zones);
    const split = splitRows(page, header, end, lines);
    const r = extractLines(split.rows, header);
    expect(r.lines[0].qtyMilli.value).toBe(2250);
  });

  it('C14 splits joined qty and unit', () => {
    const page: OcrPage = { index: 0, width: 1200, height: 1600, words: [
      mkWord('Description', 100, 180, 200), mkWord('Qty', 400, 180, 60),
      mkWord('Rate', 550, 180, 60), mkWord('Amount', 900, 180, 80),
    ]};
    const lines = [
      line([['Description', 100, 200], ['Qty', 400, 60], ['Rate', 550, 60], ['Amount', 900, 80]], 180),
      line([['Bolt', 100, 200], ['10 NOS', 400, 80], ['5.00', 550, 60], ['59.00', 900, 60]], 210),
    ];
    const zones = makeZone(lines, 180);
    const header = findTableHeader(page, zones);
    const end = findTableEnd(page, header, zones);
    const split = splitRows(page, header, end, lines);
    const r = extractLines(split.rows, header);
    expect(r.lines[0].qtyMilli.value).toBe(10000);
    expect(r.lines[0].unit.value).toBe('NOS');
  });

  it('C8 free goods with zero amount are kept', () => {
    const page = basicHeader();
    const lines = [
      line([['Description', 100, 200], ['Qty', 400, 60], ['Rate', 550, 60], ['Taxable', 700, 80], ['Amount', 900, 80]], 180),
      line([['Sample', 100, 200], ['1', 400, 30], ['0.00', 550, 60], ['0.00', 700, 60], ['0.00', 900, 60]], 210),
    ];
    const zones = makeZone(lines, 180);
    const header = findTableHeader(page, zones);
    const end = findTableEnd(page, header, zones);
    const split = splitRows(page, header, end, lines);
    const r = extractLines(split.rows, header);
    expect(r.lines.length).toBe(1);
    expect(r.lines[0].amountPaise.value).toBe(0);
  });

  it('C9 negative line kept with sign', () => {
    const page = basicHeader();
    const lines = [
      line([['Description', 100, 200], ['Qty', 400, 60], ['Rate', 550, 60], ['Taxable', 700, 80], ['Amount', 900, 80]], 180),
      line([['Return', 100, 200], ['1', 400, 30], ['-100.00', 550, 80], ['-100.00', 700, 80], ['-118.00', 900, 80]], 210),
    ];
    const zones = makeZone(lines, 180);
    const header = findTableHeader(page, zones);
    const end = findTableEnd(page, header, zones);
    const split = splitRows(page, header, end, lines);
    const r = extractLines(split.rows, header);
    expect(r.lines[0].amountPaise.value).toBe(-11800);
  });

  it('C10 service line with no qty uses 1', () => {
    const page = basicHeader();
    const lines = [
      line([['Description', 100, 200], ['Qty', 400, 60], ['Rate', 550, 60], ['Taxable', 700, 80], ['Amount', 900, 80]], 180),
      line([['Service', 100, 200], ['', 400, 30], ['500.00', 550, 60], ['500.00', 700, 60], ['590.00', 900, 60]], 210),
    ];
    const zones = makeZone(lines, 180);
    const header = findTableHeader(page, zones);
    const end = findTableEnd(page, header, zones);
    const split = splitRows(page, header, end, lines);
    const r = extractLines(split.rows, header);
    expect(r.lines[0].qtyMilli.status).toBe('missing');
    expect(r.lines[0].ratePaise.value).toBe(50000);
  });

  it('C12 works when HSN column missing', () => {
    const page = basicHeader();
    const lines = [
      line([['Description', 100, 200], ['Qty', 400, 60], ['Rate', 550, 60], ['Taxable', 700, 80], ['Amount', 900, 80]], 180),
      line([['X', 100, 200], ['1', 400, 30], ['100.00', 550, 60], ['100.00', 700, 60], ['118.00', 900, 60]], 210),
    ];
    const zones = makeZone(lines, 180);
    const header = findTableHeader(page, zones);
    const end = findTableEnd(page, header, zones);
    const split = splitRows(page, header, end, lines);
    const r = extractLines(split.rows, header);
    expect(r.lines[0].hsn.status).toBe('missing');
    expect(r.lines[0].amountPaise.value).toBe(11800);
  });

  it('C15 200 lines are read', () => {
    const page = basicHeader();
    const lines: Line[] = [
      line([['Description', 100, 200], ['Qty', 400, 60], ['Rate', 550, 60], ['Taxable', 700, 80], ['Amount', 900, 80]], 180),
    ];
    for (let i = 0; i < 200; i++) {
      lines.push(line([
        ['Item' + (i + 1), 100, 200],
        ['1', 400, 30],
        ['100.00', 550, 60],
        ['100.00', 700, 60],
        ['118.00', 900, 60],
      ], 210 + i * 14));
    }
    const zones = makeZone(lines, 180);
    const header = findTableHeader(page, zones);
    const end = findTableEnd(page, header, zones);
    const t0 = Date.now();
    const split = splitRows(page, header, end, lines);
    const r = extractLines(split.rows, header);
    const elapsed = Date.now() - t0;
    expect(r.lines.length).toBe(200);
    expect(elapsed).toBeLessThan(500);
  });

  it('repaired taxable derived from qty x rate', () => {
    const page = basicHeader();
    const lines = [
      line([['Description', 100, 200], ['Qty', 400, 60], ['Rate', 550, 60], ['Taxable', 700, 80], ['Amount', 900, 80]], 180),
      line([['X', 100, 200], ['2', 400, 30], ['50.00', 550, 60], ['', 700, 60], ['118.00', 900, 60]], 210),
    ];
    const zones = makeZone(lines, 180);
    const header = findTableHeader(page, zones);
    const end = findTableEnd(page, header, zones);
    const split = splitRows(page, header, end, lines);
    const r = extractLines(split.rows, header);
    expect(r.lines[0].taxableValuePaise.status).toBe('repaired');
    expect(r.lines[0].taxableValuePaise.value).toBe(10000);
  });
});

describe('S6b multi-page continuation', () => {
  it('joins two pages, keeps line numbers growing', () => {
    const pageA: OcrPage = { index: 0, width: 1200, height: 1600, words: [
      mkWord('Description', 100, 180, 200), mkWord('Qty', 400, 180, 60),
      mkWord('Rate', 550, 180, 60), mkWord('Amount', 900, 180, 80),
    ]};
    const linesA: Line[] = [
      line([['Description', 100, 200], ['Qty', 400, 60], ['Rate', 550, 60], ['Amount', 900, 80]], 180),
      line([['A', 100, 200], ['1', 400, 30], ['10.00', 550, 60], ['11.80', 900, 60]], 210),
    ];
    const pageB: OcrPage = { index: 1, width: 1200, height: 1600, words: [
      mkWord('Description', 100, 180, 200), mkWord('Qty', 400, 180, 60),
      mkWord('Rate', 550, 180, 60), mkWord('Amount', 900, 180, 80),
    ]};
    const linesB: Line[] = [
      line([['Description', 100, 200], ['Qty', 400, 60], ['Rate', 550, 60], ['Amount', 900, 80]], 180),
      line([['B', 100, 200], ['2', 400, 30], ['20.00', 550, 60], ['47.20', 900, 60]], 210),
      line([['Page', 100, 900], ['1 of 2', 170, 60]], 1500),
    ];
    const headerA = findTableHeader(pageA, makeZone(linesA, 180));
    const headerB = findTableHeader(pageB, makeZone(linesB, 180));
    const joined = joinPages([pageA, pageB], [headerA, headerB], [linesA, linesB]);
    expect(joined.allLines.length).toBeGreaterThanOrEqual(2);
    expect(joined.pageForLine.filter(p => p === 1).length).toBeGreaterThanOrEqual(1);
  });
});
