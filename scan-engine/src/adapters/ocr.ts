// path: src/adapters/ocr.ts
// Thin adapter: tesseract.js in a worker -> OcrDocument with source 'ocr'.
// UNRUN. Antigravity runs on real images and reports accuracy + speed.

import type { OcrDocument, OcrPage, Word } from '../core/types';

export type OcrErrorCode = 'OCR_FAILED' | 'OCR_CANCELLED' | 'OCR_UNKNOWN';

export interface OcrOptions {
  langs?: string[];
  dpi?: number;
  onProgress?: (progress: number) => void;
  signal?: { aborted: boolean };
  id: string;
  fileName: string;
  fileHash: string;
}

export interface OcrPageInput {
  pageIndex: number;
  imageBitmap: ImageBitmap | HTMLCanvasElement;
  width: number;
  height: number;
}

export interface OcrResult {
  document: OcrDocument;
  error?: { code: OcrErrorCode; message: string };
}

interface TesseractWord { text: string; confidence: number; bbox: { x0: number; y0: number; x1: number; y1: number } }

export async function readImageText(
  pages: OcrPageInput[],
  opts: OcrOptions,
  worker: {
    recognize: (image: ImageBitmap | HTMLCanvasElement) => Promise<{ data: { words: TesseractWord[] } }>;
  },
): Promise<OcrResult> {
  const out: OcrPage[] = [];
  const total = pages.length;
  let done = 0;
  for (const p of pages) {
    if (opts.signal?.aborted) {
      return { document: emptyDoc(opts), error: { code: 'OCR_CANCELLED', message: 'Cancelled by user.' } };
    }
    const res = await worker.recognize(p.imageBitmap).catch((e: any) => {
      throw { code: 'OCR_FAILED', message: String(e?.message ?? e) };
    });
    const words: Word[] = res.data.words.map(w => ({
      text: w.text,
      x: w.bbox.x0,
      y: w.bbox.y0,
      w: w.bbox.x1 - w.bbox.x0,
      h: w.bbox.y1 - w.bbox.y0,
      conf: Math.max(0, Math.min(1, w.confidence / 100)),
    }));
    out.push({ index: p.pageIndex, width: p.width, height: p.height, words });
    done++;
    opts.onProgress?.(done / total);
  }
  return {
    document: {
      id: opts.id, fileName: opts.fileName, fileHash: opts.fileHash,
      source: 'ocr', pages: out,
    },
  };
}

export function mergeMixed(textDoc: OcrDocument, ocrDoc: OcrDocument, imageOnlyPages: number[]): OcrDocument {
  const pages = textDoc.pages.map((p, i) => imageOnlyPages.includes(i) && ocrDoc.pages[i] ? ocrDoc.pages[i] : p);
  return { ...textDoc, pages, source: 'mixed' };
}

function emptyDoc(opts: OcrOptions): OcrDocument {
  return { id: opts.id, fileName: opts.fileName, fileHash: opts.fileHash, source: 'ocr', pages: [] };
}
