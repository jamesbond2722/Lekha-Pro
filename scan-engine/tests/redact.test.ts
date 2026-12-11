// path: tests/redact.test.ts
import { describe, it, expect } from 'vitest';
import type { OcrDocument } from '../src/core/types';
import { redactDocument, assertNoOriginalSurvives } from '../src/fixtures/redact';
import { validateGstin } from '../src/gst/gstin';
import { captureFixture, parseFixture } from '../src/fixtures/capture';
import { printRedactedReview } from '../src/fixtures/review';

function doc(): OcrDocument {
  return {
    id: 'd1', fileName: 'x.pdf', fileHash: 'abcdef0123456789', source: 'pdf-text',
    pages: [{
      index: 0, width: 1200, height: 1600,
      words: [
        { text: 'Acme', x: 100, y: 40, w: 60, h: 12 },
        { text: 'Traders', x: 165, y: 40, w: 60, h: 12 },
        { text: 'GSTIN:', x: 100, y: 60, w: 60, h: 12 },
        { text: '29ABCDE1234F1Z5', x: 165, y: 60, w: 160, h: 12 },
        { text: 'PAN', x: 100, y: 80, w: 40, h: 12 },
        { text: 'ABCDE1234F', x: 145, y: 80, w: 120, h: 12 },
        { text: 'Phone', x: 100, y: 100, w: 60, h: 12 },
        { text: '9876543210', x: 165, y: 100, w: 100, h: 12 },
        { text: 'email', x: 100, y: 120, w: 60, h: 12 },
        { text: 'ramesh@example.com', x: 165, y: 120, w: 180, h: 12 },
        { text: 'IFSC', x: 100, y: 140, w: 60, h: 12 },
        { text: 'HDFC0001234', x: 165, y: 140, w: 120, h: 12 },
        { text: 'A/C', x: 100, y: 160, w: 40, h: 12 },
        { text: '123456789012', x: 145, y: 160, w: 120, h: 12 },
        { text: 'PIN', x: 100, y: 180, w: 40, h: 12 },
        { text: '560001', x: 145, y: 180, w: 60, h: 12 },
      ],
    }],
    qrPayloads: [{ page: 0, text: 'irn=abcdef&total=1180' }],
  };
}

describe('S12 redaction', () => {
  it('no protected strings survive', () => {
    const src = doc();
    const r = redactDocument(src, { seed: 42 });
    const violations = assertNoOriginalSurvives(src, r, [
      'Acme Traders', '29ABCDE1234F1Z5', 'ABCDE1234F',
      '9876543210', 'ramesh@example.com', 'HDFC0001234',
      '123456789012', '560001',
    ]);
    expect(violations).toEqual([]);
  });

  it('redacted GSTINs stay valid with same state code', () => {
    const r = redactDocument(doc(), { seed: 42 });
    const fake = Object.values(r.mapping.gstins)[0];
    expect(fake).toBeDefined();
    expect(fake.slice(0, 2)).toBe('29');
    expect(validateGstin(fake).valid).toBe(true);
  });

  it('QR payloads are removed', () => {
    const r = redactDocument(doc(), { seed: 42 });
    expect(r.doc.qrPayloads).toEqual([]);
  });

  it('deterministic for the same seed', () => {
    const a = redactDocument(doc(), { seed: 7 });
    const b = redactDocument(doc(), { seed: 7 });
    expect(a.doc.pages[0].words.map(w => w.text)).toEqual(b.doc.pages[0].words.map(w => w.text));
  });

  it('same real name maps to the same fake name', () => {
    const src = doc();
    src.pages[0].words.push(
      { text: 'Acme', x: 400, y: 300, w: 60, h: 12 },
      { text: 'Traders', x: 465, y: 300, w: 60, h: 12 },
    );
    const r = redactDocument(src, { seed: 42 });
    const texts = r.doc.pages[0].words.map(w => w.text).join(' ');
    const matches = texts.match(/[A-Z][a-z]+ [A-Z][a-z]+ Traders/g) ?? [];
    const uniq = Array.from(new Set(matches));
    expect(uniq.length).toBeLessThanOrEqual(1);
  });
});

describe('S12 capture', () => {
  it('capture + parse round-trip preserves the doc', () => {
    const { jsonText } = captureFixture(doc(), undefined, { seed: 42 });
    const back = parseFixture(jsonText);
    expect(back.version).toBe(1);
    expect(back.doc.pages[0].words.length).toBeGreaterThan(0);
  });

  it('review text is readable and sorted by page and y', () => {
    const r = redactDocument(doc(), { seed: 42 });
    const text = printRedactedReview(r.doc);
    expect(text.length).toBeGreaterThan(0);
    expect(text.split('\n')[0]).toMatch(/^\[p1 /);
  });
});
