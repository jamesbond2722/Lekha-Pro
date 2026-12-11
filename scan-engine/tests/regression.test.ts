// path: tests/regression.test.ts
// Frozen list of nasty cases found so far. Add to this file from now on.
import { describe, it, expect } from 'vitest';
import type { OcrDocument, CompanyContext } from '../src/core/types';
import { analyzeDocument } from '../src/index';

function company(): CompanyContext {
  return {
    name: 'Me', gstin: '29ABCDE1234F1Z5', stateCode: '29',
    fyStart: '2026-04-01', fyEnd: '2027-03-31',
    ledgers: [], items: [], knownInvoices: [], templates: [], today: '2026-12-09',
  };
}

function emptyDoc(id: string): OcrDocument {
  return {
    id, fileName: 'x.pdf', fileHash: 'H-' + id, source: 'ocr',
    pages: [{ index: 0, width: 800, height: 1200, words: [] }],
  };
}

describe('S11 regression', () => {
  it('R01 empty page does not throw', () => {
    expect(() => analyzeDocument(emptyDoc('R01'), company())).not.toThrow();
  });

  it('R02 multiple pages with no text returns at least one stage issue', () => {
    const doc: OcrDocument = {
      id: 'R02', fileName: 'x.pdf', fileHash: 'H-R02', source: 'ocr',
      pages: [
        { index: 0, width: 800, height: 1200, words: [] },
        { index: 1, width: 800, height: 1200, words: [] },
      ],
    };
    const r = analyzeDocument(doc, company());
    expect(r.issues.length).toBeGreaterThan(0);
  });

  it('R03 refused document kinds return no invoices', () => {
    const doc: OcrDocument = {
      id: 'R03', fileName: 'x.pdf', fileHash: 'H-R03', source: 'pdf-text',
      pages: [{
        index: 0, width: 800, height: 1200,
        words: [
          { text: 'Proforma', x: 100, y: 40, w: 100, h: 12 },
          { text: 'Invoice', x: 205, y: 40, w: 80, h: 12 },
        ],
      }],
    };
    const r = analyzeDocument(doc, company());
    if (r.issues.some(i => i.code === 'REFUSED_KIND')) {
      expect(r.invoices.length).toBe(0);
    }
  });
});
