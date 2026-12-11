import { describe, it, expect, vi } from 'vitest';
import {
  PDF_PASSWORD_MESSAGE, countPageWords, findScannedPages, pdfErrorMessage, pickRenderScale, readPdf,
} from '../../src/components/scan/pdfReader';
import { scannedPagesMessage } from '../../src/components/scan/readBillFile';

// A tiny hand-written PDF: one page per entry; " | " starts a new line of text. Offsets are computed, so it is a valid file.
function makeTextPdf(pageTexts: string[]): Uint8Array {
  const objs: string[] = [];
  const n = pageTexts.length;
  objs.push('<< /Type /Catalog /Pages 2 0 R >>');
  objs.push(`<< /Type /Pages /Kids [${pageTexts.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] /Count ${n} >>`);
  objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  pageTexts.forEach((t, i) => {
    const stream = `BT /F1 12 Tf 14 TL 50 700 Td ${t.split(' | ').map((l) => `(${l}) Tj T*`).join(' ')} ET`;
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`);
    objs.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((o) => { out += `${String(o).padStart(10, '0')} 00000 n \n`; });
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}

const LONG = 'Tax Invoice No INV 101 | Date 10-12-2026 | Supplier Sample Supplier A Traders | GSTIN 29ABCDE1234F1ZW | Total 11800 only';

describe('pure helpers', () => {
  it('counts real words, not text pieces', () => {
    expect(countPageWords({ words: [{ text: 'Tax Invoice' }, { text: '  ' }, { text: 'No 5' }] })).toBe(4);
  });
  it('finds pages with fewer than 15 words', () => {
    const w = (n: number) => Array.from({ length: n }, () => ({ text: 'a' }));
    expect(findScannedPages([{ index: 0, words: w(15) }, { index: 1, words: w(14) }, { index: 2, words: [] }])).toEqual([1, 2]);
  });
  it('limits render width to 2400 px', () => {
    expect(pickRenderScale(612)).toBe(2);
    expect(pickRenderScale(2000)).toBeCloseTo(1.2);
    expect(pickRenderScale(0)).toBe(2);
  });
  it('gives plain messages for each PDF problem', () => {
    expect(pdfErrorMessage({ code: 'PDF_PASSWORD' })).toBe(PDF_PASSWORD_MESSAGE);
    expect(pdfErrorMessage({ name: 'PasswordException' })).toBe(PDF_PASSWORD_MESSAGE);
    expect(pdfErrorMessage({ code: 'PDF_TOO_LARGE', message: 'Document has 25 pages; limit 20.' })).toContain('25 pages');
    expect(pdfErrorMessage({ code: 'PDF_TOO_LARGE', message: 'Document has 25 pages; limit 20.' })).toContain('20 pages or fewer');
    expect(pdfErrorMessage({ code: 'PDF_CORRUPT' })).toContain('damaged');
    expect(pdfErrorMessage({ message: 'boom' })).toContain('boom');
  });
  it('lists scanned pages 1-based in the OCR message', () => {
    expect(scannedPagesMessage([1, 2])).toBe('Scanned PDF pages need OCR - coming in next step (page 2, 3).');
  });
});

// Real pdf.js on a generated PDF. Skipped (and shown as skipped) if pdfjs-dist is not installed yet.
const real: any = await import('pdfjs-dist/legacy/build/pdf.mjs').catch(() => null);

describe.skipIf(!real)('readPdf with real pdf.js', () => {
  it('reads a text PDF with no OCR needed and reports progress per page', async () => {
    const progress: number[] = [];
    const bytes = makeTextPdf([LONG, LONG]);
    const { doc, imagePages } = await readPdf(bytes, (p) => progress.push(p), { pdfjs: real, fileName: 'a.pdf' });
    expect(imagePages).toEqual([]);
    expect(doc?.source).toBe('pdf-text');
    expect(doc?.pages).toHaveLength(2);
    expect(doc?.pages[0].words.map((w) => w.text).join(' ')).toContain('Supplier Sample Supplier A Traders');
    expect(progress[0]).toBe(0);
    expect(progress[progress.length - 1]).toBe(100);
    expect(progress.length).toBeGreaterThanOrEqual(4);
    expect(bytes.byteLength).toBeGreaterThan(0); // our bytes were not taken over by pdf.js
  });
  it('refuses more than 20 pages with a clear message', async () => {
    const bytes = makeTextPdf(Array.from({ length: 21 }, () => LONG));
    await expect(readPdf(bytes, () => {}, { pdfjs: real })).rejects.toThrow('21 pages');
  });
  it('says plainly when the file is not a PDF', async () => {
    await expect(readPdf(new TextEncoder().encode('hello'), () => {}, { pdfjs: real })).rejects.toThrow(/damaged|could not be/);
  });
});

// Stand-in pdf.js for the scanned-page path (no real rendering in Node).
function fakePdfjs(pageWordCounts: number[]) {
  const mkPage = (n: number) => ({
    getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
    getTextContent: async () => ({
      items: Array.from({ length: n }, (_, i) => ({ str: `w${i}`, transform: [1, 0, 0, 1, 10, 700], width: 20, height: 10 })),
    }),
    render: vi.fn(() => ({ promise: Promise.resolve() })),
  });
  const pages = pageWordCounts.map(mkPage);
  const destroy = vi.fn(async () => {});
  const getDocument = vi.fn(() => ({ promise: Promise.resolve({ numPages: pages.length, getPage: async (i: number) => pages[i - 1], destroy }) }));
  return { lib: { getDocument }, pages, destroy, getDocument };
}
const fakeCanvas = () => ({
  width: 0, height: 0,
  getContext: () => ({}),
  toBlob: (cb: (b: Blob | null) => void) => cb(new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' })),
}) as unknown as HTMLCanvasElement;

describe('readPdf with a stand-in pdf.js (scanned pages)', () => {
  const bytes = new TextEncoder().encode('%PDF-1.4 fake');
  it('renders only pages with fewer than 15 words, at scale 2', async () => {
    const f = fakePdfjs([20, 3, 15]);
    const { doc, imagePages } = await readPdf(bytes, () => {}, { pdfjs: f.lib, createCanvas: fakeCanvas });
    expect(imagePages.map((p) => p.pageIndex)).toEqual([1]);
    expect(Array.from(imagePages[0].canvasPng)).toEqual([0x89, 0x50, 0x4e, 0x47]);
    expect(doc?.pages).toHaveLength(3);
    expect(f.pages[1].render).toHaveBeenCalledTimes(1);
    expect(f.pages[0].render).not.toHaveBeenCalled();
    expect(f.destroy).toHaveBeenCalled();
  });
  it('returns doc = null when every page is scanned', async () => {
    const f = fakePdfjs([0, 2]);
    const { doc, imagePages } = await readPdf(bytes, () => {}, { pdfjs: f.lib, createCanvas: fakeCanvas });
    expect(doc).toBeNull();
    expect(imagePages.map((p) => p.pageIndex)).toEqual([0, 1]);
  });
  it('gives the password message', async () => {
    const lib = { getDocument: () => ({ promise: Promise.reject({ name: 'PasswordException', message: 'No password given' }) }) };
    await expect(readPdf(bytes, () => {}, { pdfjs: lib })).rejects.toThrow(PDF_PASSWORD_MESSAGE);
  });
});
