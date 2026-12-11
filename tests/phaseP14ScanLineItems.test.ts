/**
 * LekhaPro: Phase P14 — Multi-Signal Scan Line-Item Splitting & Review Row Actions Tests
 */

import { describe, it, expect } from 'vitest';
import { splitRows } from '../scan-engine/src/extract/rows';
import {
  addBlankInvoiceLine,
  mergeInvoiceLineWithAbove,
  removeInvoiceLine,
  splitInvoiceLine
} from '../src/components/scan/scanLineRowActions';

function mkLine(y: number, words: Array<{ x: number; text: string }>) {
  return {
    y,
    h: 12,
    text: words.map((w) => w.text).join(' '),
    words: words.map((w) => ({ x: w.x, y, w: w.text.length * 6, h: 12, text: w.text, conf: 90 }))
  };
}

describe('Phase P14: Scan Line-Item Row Splitter & Review Actions', () => {
  it('splits 3 stock items cleanly even when there is NO serial column', () => {
    const header: any = {
      headerRows: [{ y: 100, h: 14 }],
      columns: [
        { type: 'description', xStart: 10, xEnd: 220 },
        { type: 'hsn', xStart: 230, xEnd: 290 },
        { type: 'qty', xStart: 300, xEnd: 360 },
        { type: 'amount', xStart: 420, xEnd: 500 }
      ]
    };
    const end: any = { endLineIndex: -1 };
    const lines: any[] = [
      mkLine(125, [{ x: 15, text: 'CPVC Pipe 1 inch' }, { x: 235, text: '3917' }, { x: 430, text: '4,500.00' }]),
      mkLine(138, [{ x: 15, text: '(Heavy Duty ISI)' }]), // wrapped description of Row 1
      mkLine(155, [{ x: 15, text: 'Brass Elbow 1/2' }, { x: 235, text: '7412' }, { x: 430, text: '1,250.00' }]),
      mkLine(175, [{ x: 15, text: 'Ball Valve 1 inch' }, { x: 305, text: '10 PCS' }, { x: 430, text: '2,100.00' }])
    ];

    const res = splitRows({ index: 0, width: 600, height: 800, words: [] } as any, header, end, lines);
    expect(res.rows.length).toBe(3);
    expect(res.rows[0].lines.length).toBe(2); // Row 1 kept its wrapped continuation line
    expect(res.rows[1].lines[0].text).toContain('Brass Elbow');
    expect(res.rows[2].lines[0].text).toContain('Ball Valve');
  });

  it('splits a merged line item, merges wrapped rows up, adds blank lines, and removes rows', () => {
    const baseInvoice: any = {
      lines: [
        {
          lineNo: 1,
          description: { value: 'CPVC Pipe 1 inch; Brass Elbow 1/2' },
          hsn: { value: '3917' },
          qtyMilli: { value: 1000 },
          ratePaise: { value: 10000 },
          taxableValuePaise: { value: 10000 },
          gstRateBp: { value: 1800 }
        }
      ]
    };

    const split = splitInvoiceLine(baseInvoice, 1);
    expect(split.lines.length).toBe(2);
    expect(split.lines[0].description.value).toBe('CPVC Pipe 1 inch');
    expect(split.lines[1].description.value).toBe('Brass Elbow 1/2');

    const merged = mergeInvoiceLineWithAbove(split, 2);
    expect(merged.lines.length).toBe(1);
    expect(merged.lines[0].description.value).toBe('CPVC Pipe 1 inch Brass Elbow 1/2');

    const added = addBlankInvoiceLine(merged);
    expect(added.lines.length).toBe(2);

    const removed = removeInvoiceLine(added, 2);
    expect(removed.lines.length).toBe(1);
  });
});
