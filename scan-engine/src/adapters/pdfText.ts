// path: src/adapters/pdfText.ts
// Thin adapter: pdf.js (pdfjs-dist) -> OcrDocument with source 'pdf-text'.
// Nothing in this file is runnable in a Node-only test without the pdf.js runtime.
// Marked UNRUN. Antigravity must run on real PDFs and report.

import type { OcrDocument, OcrPage, Word } from '../core/types';

export type PdfErrorCode =
  | 'PDF_PASSWORD'
  | 'PDF_CORRUPT'
  | 'PDF_TOO_LARGE'
  | 'PDF_IMAGE_ONLY'
  | 'PDF_UNKNOWN';

export interface PdfAdapterResult {
  document: OcrDocument;
  imageOnlyPages: number[];
  error?: { code: PdfErrorCode; message: string };
}

export interface PdfAdapterOptions {
  maxPages?: number;
  minTextWordsPerPage?: number;
  fileHash: string;
  id: string;
  fileName: string;
  /** Called after each page is read: (pagesDone, totalPages). */
  onPage?: (done: number, total: number) => void;
}

interface PdfJsTextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
}

export async function readPdfText(
  fileBytes: Uint8Array,
  opts: PdfAdapterOptions,
  pdfjsLib: any,
): Promise<PdfAdapterResult> {
  const maxPages = opts.maxPages ?? 100;
  const minWords = opts.minTextWordsPerPage ?? 5;

  const doc = await pdfjsLib.getDocument({ data: fileBytes, password: '', isEvalSupported: false }).promise.catch((e: any) => {
    const name = String(e?.name ?? '');
    const code: PdfErrorCode =
      name === 'PasswordException' ? 'PDF_PASSWORD'
        : name === 'InvalidPDFException' ? 'PDF_CORRUPT'
          : 'PDF_UNKNOWN';
    throw { code, message: String(e?.message ?? 'PDF open failed') };
  });

  if (doc.numPages > maxPages) {
    const total = doc.numPages;
    await doc.destroy();
    throw { code: 'PDF_TOO_LARGE', message: `Document has ${total} pages; limit ${maxPages}.` };
  }

  const pages: OcrPage[] = [];
  const imageOnlyPages: number[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const textContent = await page.getTextContent();
    const viewport = page.getViewport({ scale: 1 });
    const words: Word[] = [];
    for (const item of textContent.items as PdfJsTextItem[]) {
      if (!item.str || !item.str.trim()) continue;
      const tx = item.transform;
      const x = tx[4];
      const yTop = viewport.height - tx[5] - item.height;
      words.push({ text: item.str, x: Math.round(x), y: Math.round(yTop), w: Math.round(item.width), h: Math.round(item.height) });
    }
    if (words.length < minWords) imageOnlyPages.push(i - 1);
    pages.push({
      index: i - 1,
      width: Math.round(viewport.width),
      height: Math.round(viewport.height),
      words,
    });
    opts.onPage?.(i, doc.numPages);
  }
  await doc.destroy();

  return {
    document: {
      id: opts.id,
      fileName: opts.fileName,
      fileHash: opts.fileHash,
      source: 'pdf-text',
      pages,
    },
    imageOnlyPages,
  };
}

export function hasAnyText(doc: OcrDocument): boolean {
  return doc.pages.some(p => p.words.length > 0);
}
