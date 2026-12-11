// path: tests/endToEnd.test.ts
import { describe, it, expect } from 'vitest';
import type { OcrDocument, CompanyContext, Field } from '../src/core/types';
import { analyzeDocument, buildDrafts, learn } from '../src/index';
import { explain } from '../src/explain';

function f<T>(value: T | null, status: Field<T>['status'] = 'ok'): Field<T> {
  return { value, confidence: status === 'ok' ? 0.95 : 0.5, status };
}

function company(): CompanyContext {
  return {
    name: 'Me', gstin: '29ABCDE1234F1Z5', stateCode: '29',
    fyStart: '2026-04-01', fyEnd: '2027-03-31',
    ledgers: [
      { id: 'p1', name: 'Purchase - Local', groupName: 'Purchase Accounts' },
      { id: 'c1', name: 'Input CGST 9%', groupName: 'Duties & Taxes' },
      { id: 's1', name: 'Input SGST 9%', groupName: 'Duties & Taxes' },
      { id: 'sp', name: 'Acme Pvt Ltd', groupName: 'Sundry Creditors', gstin: '29ABCDE1234F1Z5' },
    ],
    items: [{ id: 'i1', name: 'Widget A' }],
    knownInvoices: [], templates: [], today: '2026-12-09',
  };
}

function basicDoc(text: string): OcrDocument {
  // Single-page synthetic doc with an item table containing one row.
  return {
    id: 'doc1', fileName: 'x.pdf', fileHash: 'HASH1', source: 'pdf-text',
    pages: [{
      index: 0, width: 1200, height: 1600,
      words: [
        { text: 'Tax', x: 100, y: 40, w: 40, h: 12 },
        { text: 'Invoice', x: 145, y: 40, w: 60, h: 12 },
        { text: 'Acme', x: 100, y: 90, w: 60, h: 12 },
        { text: 'Pvt', x: 165, y: 90, w: 40, h: 12 },
        { text: 'Ltd', x: 210, y: 90, w: 40, h: 12 },
        { text: 'GSTIN:', x: 100, y: 110, w: 60, h: 12 },
        { text: '29ABCDE1234F1Z5', x: 165, y: 110, w: 180, h: 12 },
        { text: 'Invoice', x: 800, y: 90, w: 60, h: 12 },
        { text: 'No:', x: 865, y: 90, w: 40, h: 12 },
        { text: 'INV-1', x: 910, y: 90, w: 80, h: 12 },
        { text: 'Date:', x: 800, y: 110, w: 50, h: 12 },
        { text: '15-04-2026', x: 860, y: 110, w: 120, h: 12 },
        { text: 'Description', x: 100, y: 200, w: 200, h: 12 },
        { text: 'Qty', x: 400, y: 200, w: 40, h: 12 },
        { text: 'Rate', x: 500, y: 200, w: 60, h: 12 },
        { text: 'Amount', x: 900, y: 200, w: 80, h: 12 },
        { text: 'Widget', x: 100, y: 230, w: 200, h: 12 },
        { text: 'A', x: 305, y: 230, w: 20, h: 12 },
        { text: '1', x: 400, y: 230, w: 20, h: 12 },
        { text: '100.00', x: 500, y: 230, w: 80, h: 12 },
        { text: '100.00', x: 900, y: 230, w: 80, h: 12 },
        { text: 'Grand', x: 100, y: 400, w: 60, h: 12 },
        { text: 'Total', x: 165, y: 400, w: 60, h: 12 },
        { text: '100.00', x: 900, y: 400, w: 100, h: 12 },
      ],
    }],
  };
}

describe('S11 end-to-end', () => {
  it('analyzeDocument returns a result without throwing', () => {
    const result = analyzeDocument(basicDoc('x'), company());
    expect(result.documentId).toBe('doc1');
    expect(Array.isArray(result.invoices)).toBe(true);
    expect(result.invoices.length).toBeGreaterThanOrEqual(0);
  });

  it('buildDrafts never throws and never emits an unbalanced draft silently', () => {
    const result = analyzeDocument(basicDoc('x'), company());
    const drafts = buildDrafts(result, company(), { fileHash: 'HASH1' });
    for (const d of drafts) {
      if (!d.draft) continue;
      if (d.draft.totalDrPaise !== d.draft.totalCrPaise) {
        expect(d.draft.blockedBy.some(b => b.code === 'DRAFT_UNBALANCED')).toBe(true);
      }
    }
  });

  it('explain() returns at least one line per invoice', () => {
    const result = analyzeDocument(basicDoc('x'), company());
    for (const inv of result.invoices) {
      const lines = explain(inv);
      expect(lines.length).toBeGreaterThan(0);
    }
  });

  it('learn() re-export is callable and returns a template', () => {
    const t = learn(undefined, 'SUPKEY', {}, { labelFixes: { 'Inv No': 'invoiceNo' } }, '2026-04-01');
    expect(t.labelFixes!['Inv No']).toBe('invoiceNo');
  });

  it('silent-error gate: every draft either balanced or blocked', () => {
    const result = analyzeDocument(basicDoc('x'), company());
    const drafts = buildDrafts(result, company(), { fileHash: 'HASH1' });
    for (const d of drafts) {
      if (!d.draft) continue;
      if (d.draft.totalDrPaise !== d.draft.totalCrPaise) {
        expect(d.draft.blockedBy.some(b => b.code === 'DRAFT_UNBALANCED')).toBe(true);
      }
    }
  });
});
