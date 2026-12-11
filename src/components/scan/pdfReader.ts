import type { OcrDocument } from '../../../scan-engine/src/core/types';
import { readPdfText } from '../../../scan-engine/src/adapters/pdfText';

export const PDF_MAX_PAGES = 20;
export const PDF_MIN_WORDS_PER_PAGE = 15;
export const PDF_RENDER_SCALE = 2.0;
export const PDF_RENDER_MAX_WIDTH_PX = 2400;

export interface PdfImagePage { pageIndex: number; canvasPng: Uint8Array }
export interface PdfReadResult { doc: OcrDocument | null; imagePages: PdfImagePage[] }
export interface PdfReadOptions {
  fileName?: string;
  pdfjs?: any; // tests pass a stand-in; the app loads the bundled pdf.js
  createCanvas?: () => HTMLCanvasElement;
}

export const PDF_PASSWORD_MESSAGE = 'This PDF is password protected. Remove the password and try again.';

/** Number of real words (split on spaces) in one page. */
export function countPageWords(page: { words: { text: string }[] }): number {
  let n = 0;
  for (const w of page.words) n += w.text.split(/\s+/).filter(Boolean).length;
  return n;
}

/** Page numbers (0-based) with fewer than `minWords` words: these are treated as scanned pictures. */
export function findScannedPages(pages: { index: number; words: { text: string }[] }[], minWords = PDF_MIN_WORDS_PER_PAGE): number[] {
  return pages.filter((p) => countPageWords(p) < minWords).map((p) => p.index);
}

/** Scale 2.0, but never wider than 2400 px. */
export function pickRenderScale(pageWidthPts: number): number {
  if (!(pageWidthPts > 0)) return PDF_RENDER_SCALE;
  return Math.min(PDF_RENDER_SCALE, PDF_RENDER_MAX_WIDTH_PX / pageWidthPts);
}

/** Turns what pdf.js / pdfText.ts threw into a plain-language Error. */
export function pdfErrorMessage(e: any): string {
  const code = e?.code;
  if (code === 'PDF_PASSWORD' || e?.name === 'PasswordException') return PDF_PASSWORD_MESSAGE;
  if (code === 'PDF_TOO_LARGE') {
    const n = /(\d+)\s+pages/.exec(String(e?.message ?? ''))?.[1];
    return `This PDF has ${n ? n + ' pages' : 'too many pages'}. Please use a PDF with ${PDF_MAX_PAGES} pages or fewer.`;
  }
  if (code === 'PDF_CORRUPT' || e?.name === 'InvalidPDFException') {
    return 'This PDF could not be opened. The file may be damaged. Please download or scan it again.';
  }
  return `This PDF could not be read (${e?.message || 'unknown reason'}).`;
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function renderPagePng(pdfDoc: any, pageIndex: number, createCanvas: () => HTMLCanvasElement): Promise<Uint8Array> {
  const page = await pdfDoc.getPage(pageIndex + 1);
  const viewport = page.getViewport({ scale: pickRenderScale(page.getViewport({ scale: 1 }).width) });
  const canvas = createCanvas();
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This computer could not draw the PDF page. Please try a smaller PDF.');
  await page.render({ canvasContext: ctx, viewport }).promise;
  const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, 'image/png'));
  if (!blob) throw new Error('Could not turn a scanned PDF page into a picture.');
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Reads a PDF fully offline. Pages with text give word boxes; pages with fewer than 15 words
 * are drawn to a picture (imagePages) so the next step (OCR) can read them.
 * onProgress gets 0..100 and is called after every page.
 * Throws an Error with a plain-language message when the PDF cannot be used.
 */
export async function readPdf(
  bytes: Uint8Array,
  onProgress: (percent: number) => void,
  opts: PdfReadOptions = {},
): Promise<PdfReadResult> {
  const pdfjs = opts.pdfjs ?? (await (await import('./pdfjsLoader')).loadPdfJs());
  const fileName = opts.fileName ?? 'bill.pdf';
  const fileHash = await sha256Hex(bytes);
  onProgress(0);

  let text;
  try {
    // pdf.js takes over the bytes it is given, so every call gets its own copy.
    text = await readPdfText(
      bytes.slice(),
      {
        maxPages: PDF_MAX_PAGES,
        minTextWordsPerPage: PDF_MIN_WORDS_PER_PAGE,
        fileHash,
        id: `pdf_${fileHash.slice(0, 12)}`,
        fileName,
        onPage: (done, total) => onProgress(Math.round((done / total) * 60)),
      },
      pdfjs,
    );
  } catch (e: any) {
    throw new Error(pdfErrorMessage(e));
  }

  const scanned = findScannedPages(text.document.pages);
  const imagePages: PdfImagePage[] = [];
  if (scanned.length > 0) {
    let pdfDoc: any;
    try {
      pdfDoc = await pdfjs.getDocument({ data: bytes.slice(), password: '', isEvalSupported: false }).promise;
      const createCanvas = opts.createCanvas ?? (() => document.createElement('canvas'));
      for (let i = 0; i < scanned.length; i++) {
        imagePages.push({ pageIndex: scanned[i], canvasPng: await renderPagePng(pdfDoc, scanned[i], createCanvas) });
        onProgress(60 + Math.round(((i + 1) / scanned.length) * 40));
      }
    } catch (e: any) {
      throw e instanceof Error ? e : new Error(pdfErrorMessage(e));
    } finally {
      if (pdfDoc) await pdfDoc.destroy();
    }
  }
  onProgress(100);
  return { doc: scanned.length === text.document.pages.length ? null : text.document, imagePages };
}
