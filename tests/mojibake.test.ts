import { describe, expect, it } from 'vitest';
import { findMojibake, findMojibakeByLine, repairMojibake, stripBom } from '../scripts/mojibakeLib.mjs';

describe('repairMojibake', () => {
  it('repairs the sequences seen on screen', () => {
    expect(repairMojibake('ITC Reversal Â· 032026').text).toBe('ITC Reversal · 032026');
    expect(repairMojibake('Rule 37 â€” 180-day').text).toBe('Rule 37 — 180-day');
    expect(repairMojibake('a â†’ b').text).toBe('a → b');
    expect(repairMojibake('Â§3.12').text).toBe('§3.12');
    expect(repairMojibake('Ã— 2').text).toBe('× 2');
  });
  it('handles curly quotes, whose bytes include Windows-1252 characters', () => {
    expect(repairMojibake('â€œDownload GSTR-2Bâ€\u009d').text).toBe('“Download GSTR-2B”');
    expect(repairMojibake('â€“').text).toBe('–');
  });
  it('handles maths signs and the non-breaking space', () => {
    expect(repairMojibake('â‰¤ 13').text).toBe('≤ 13');
    expect(repairMojibake('4(A) âˆ’ 4(B)').text).toBe('4(A) − 4(B)');
    expect(repairMojibake('a\u00c2\u00a0b').text).toBe('a\u00a0b');
  });
  it('leaves clean text exactly as it is', () => {
    const clean = 'Plain — text, ₹ 100, é, 日本, Â alone, "quotes"';
    const r = repairMojibake(clean);
    expect(r.text).toBe(clean);
    expect(r.changes).toHaveLength(0);
  });
  it('is safe to run twice', () => {
    const once = repairMojibake('Rule 37 â€” x').text;
    expect(repairMojibake(once).text).toBe(once);
  });
  it('reports what it changed', () => {
    const r = repairMojibake('x Â· y â€” z');
    expect(r.changes.map((c) => c.from)).toEqual(['Â·', 'â€”']);
    expect(r.changes.map((c) => c.to)).toEqual(['·', '—']);
  });
});

describe('findMojibake / findMojibakeByLine', () => {
  it('finds pieces without changing anything', () => {
    expect(findMojibake('ok')).toHaveLength(0);
    expect(findMojibake('Â·')).toHaveLength(1);
  });
  it('gives 1-based line numbers for LF and CRLF text', () => {
    const lines = findMojibakeByLine('ok\r\nbad â€” here\nok');
    expect(lines).toHaveLength(1);
    expect(lines[0].line).toBe(2);
    expect(lines[0].found).toEqual(['â€”']);
  });
});

describe('stripBom', () => {
  it('removes a leading BOM only', () => {
    expect(stripBom('\ufeffabc')).toBe('abc');
    expect(stripBom('abc')).toBe('abc');
  });
});
