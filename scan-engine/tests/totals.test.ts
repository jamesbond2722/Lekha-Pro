// path: tests/totals.test.ts
import { describe, it, expect } from 'vitest';
import type { OcrPage, Word } from '../src/core/types';
import type { Line } from '../src/layout/lines';
import type { PageZones } from '../src/layout/zones';
import { findTotalsBlock, parseLabelRate } from '../src/extract/totalsBlock';
import { findHsnSummary } from '../src/extract/hsnSummary';
import { findCharges, decideDiscountPlacement } from '../src/extract/charges';
import { findAmountInWords } from '../src/extract/amountWords';
import { extractTotals } from '../src/extract/totals';

function mkWord(text: string, x: number, y: number, w: number, h = 12): Word {
  return { text, x, y, w, h };
}

function toLine(words: Word[], y: number): Line {
  return { y, h: 12, words, text: words.map(w => w.text).join(' ') };
}

function zones(lines: Line[], top = 400): PageZones {
  return {
    lines,
    itemTable: { top: 100, bottom: 380 },
    totalsBlock: { top, bottom: top + 400, lines: lines.filter(l => l.y >= top) },
    header: { top: 0, bottom: 100 },
    footer: { top: 1400 },
  } as unknown as PageZones;
}

function totalsLine(left: string, amount: string, y: number): Line {
  return toLine([mkWord(left, 100, y, 220), mkWord(amount, 900, y, 100)], y);
}

describe('S7 totals block', () => {
  it('B1 finds CGST/SGST with rate in label', () => {
    const lines = [
      totalsLine('Total Taxable Value', '1,00,000.00', 420),
      totalsLine('CGST @ 9%', '9,000.00', 450),
      totalsLine('SGST @ 9%', '9,000.00', 480),
      totalsLine('Grand Total', '1,18,000.00', 510),
    ];
    const z = zones(lines);
    const r = findTotalsBlock(z);
    const labels = r.entries.map(e => e.normalizedLabel);
    expect(labels).toContain('cgst');
    expect(labels).toContain('sgst');
    expect(parseLabelRate('CGST @ 9%')).toBe(900);
  });

  it('B14 negative round-off is captured', () => {
    const lines = [
      totalsLine('Total Taxable Value', '1,000.00', 420),
      totalsLine('Round Off', '-0.49', 450),
      totalsLine('Grand Total', '999.51', 480),
    ];
    const r = findTotalsBlock(zones(lines));
    const ro = r.entries.find(e => e.normalizedLabel === 'round off');
    expect(ro?.amountPaise).toBe(-49);
  });
});

describe('S7 HSN summary', () => {
  it('reads HSN rows with rate', () => {
    const lines = [
      toLine([mkWord('HSN Summary', 100, 600, 200)], 600),
      toLine([mkWord('1001', 100, 630, 60), mkWord('10000.00', 300, 630, 100), mkWord('18%', 500, 630, 40), mkWord('1800.00', 700, 630, 100)], 630),
      toLine([mkWord('1002', 100, 660, 60), mkWord('5000.00', 300, 660, 100), mkWord('12%', 500, 660, 40), mkWord('600.00', 700, 660, 100)], 660),
    ];
    const r = findHsnSummary(zones(lines));
    expect(r.rows.length).toBe(2);
    expect(r.rows[0].hsn).toBe('1001');
    expect(r.rows[0].rateBp).toBe(1800);
  });
});

describe('S7 charges', () => {
  it('B13 TCS line detected', () => {
    const lines = [
      toLine([mkWord('TCS @ 0.1%', 100, 500, 200), mkWord('118.00', 900, 500, 80)], 500),
    ];
    const r = findCharges(zones(lines));
    expect(r.charges.length).toBe(1);
    expect(r.charges[0].kind).toBe('tcs');
    expect(r.charges[0].amountPaise).toBe(11800);
  });

  it('freight line detected', () => {
    const lines = [
      toLine([mkWord('Freight', 100, 500, 200), mkWord('500.00', 900, 500, 80)], 500),
    ];
    const r = findCharges(zones(lines));
    expect(r.charges[0].kind).toBe('freight');
  });

  it('B12 discount before tax fits', () => {
    const res = decideDiscountPlacement(10000, 90000, 90000, 100000);
    expect(res.placement).toBe('before_tax');
  });

  it('B12 discount after tax fits', () => {
    const res = decideDiscountPlacement(10000, 100000, 100000, 100000);
    expect(res.placement).toBe('after_tax');
  });
});

describe('S7 amount in words', () => {
  it('D8 reads a wrapped sentence', () => {
    const lines = [
      toLine([mkWord('Amount in Words: Rupees One Lakh Twenty Three Thousand', 100, 700, 800)], 700),
      toLine([mkWord('Four Hundred Fifty Six and Seventy Eight Paise Only', 100, 730, 900)], 730),
    ];
    const r = findAmountInWords(zones(lines));
    expect(r.paise).toBe(12345678);
  });
});

describe('S7 totals aggregation', () => {
  it('B1/B2 assembles totals with CGST+SGST', () => {
    const lines = [
      totalsLine('Total Taxable Value', '1,00,000.00', 420),
      totalsLine('CGST @ 9%', '9,000.00', 450),
      totalsLine('SGST @ 9%', '9,000.00', 480),
      totalsLine('Grand Total', '1,18,000.00', 510),
      toLine([mkWord('Amount in Words: Rupees One Lakh Eighteen Thousand Only', 100, 560, 900)], 560),
    ];
    const r = extractTotals(zones(lines));
    expect(r.totals.taxableTotal.value).toBe(10000000);
    expect(r.totals.cgst.value).toBe(900000);
    expect(r.totals.sgst.value).toBe(900000);
    expect(r.totals.grandTotal.value).toBe(11800000);
    expect(r.totals.amountInWords.value).toBe(11800000);
  });

  it('Grand total ambiguous is marked conflict/block', () => {
    const lines = [
      toLine([mkWord('Total', 100, 420, 200), mkWord('1,000.00', 900, 420, 80)], 420),
      toLine([mkWord('Total', 100, 450, 200), mkWord('2,000.00', 900, 450, 80)], 450),
    ];
    const r = extractTotals(zones(lines));
    expect(r.totals.grandTotal.status === 'conflict' || r.totals.grandTotal.status === 'low').toBe(true);
    expect(r.issues.some(i => i.code === 'GRAND_TOTAL_AMBIGUOUS')).toBe(true);
  });

  it('D12 phone number near totals is not picked as amount', () => {
    const lines = [
      totalsLine('Grand Total', '1,18,000.00', 420),
      toLine([mkWord('Phone 9876543210', 100, 460, 200)], 460),
    ];
    const r = extractTotals(zones(lines));
    expect(r.totals.grandTotal.value).toBe(11800000);
  });

  it('G3 round-off line preserved', () => {
    const lines = [
      totalsLine('Total Taxable Value', '1,000.00', 420),
      totalsLine('Round Off', '+0.49', 450),
      totalsLine('Grand Total', '1000.49', 480),
    ];
    const r = extractTotals(zones(lines));
    expect(r.totals.roundOff.value).toBe(49);
  });
});
