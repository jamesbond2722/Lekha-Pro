import type { OcrDocument } from '../../../scan-engine/src/core/types';
import { mergeMixed } from '../../../scan-engine/src/adapters/ocr';
import type { ScanFileKind } from './scanFileTypes';
import { countPageWords, readPdf, sha256Hex } from './pdfReader';
import { pngSize, prepareImage } from './imagePrep';
import { getSharedOcrRunner, type OcrImage } from './ocrRunner';
import { ScanStageTracker, type ScanDiagnosticsReport } from './scanDiagnostics';

const NO_TEXT_IMAGE_MSG =
  '[Stage 6: OCR Words] OCR completed but returned 0 readable words. Retake the photo (flat, well lit, crisp focus) or check Settings -> AI Models.';

/** Plain message used when scanned PDF pages are routed to offline OCR. */
export function scannedPagesMessage(pageIndexes: number[]): string {
  const pages = pageIndexes.map((i) => i + 1).join(', ');
  return `Pages ${pages} contain scanned images and are being read with offline OCR.`;
}

/**
 * Puts OCR pages into the text document in the right places.
 * With no text document (every page was scanned) the OCR document is used as it is.
 */
export function mergeScannedPages(
  textDoc: OcrDocument | null,
  ocrDoc: OcrDocument,
  scannedIndexes: number[]
): OcrDocument {
  if (!textDoc) return ocrDoc;
  const byIndex = new Map(ocrDoc.pages.map((p) => [p.index, p]));
  const aligned = textDoc.pages.map((p) => byIndex.get(p.index) ?? p);
  return mergeMixed(textDoc, { ...ocrDoc, pages: aligned }, scannedIndexes);
}

function totalWords(doc: OcrDocument | null): number {
  if (!doc) return 0;
  return doc.pages.reduce((sum, p) => sum + countPageWords(p), 0);
}

export interface ReadBillFileCallbacks {
  onWarning?: (message: string) => void;
  onDiagnostics?: (report: ScanDiagnosticsReport) => void;
}

/**
 * Turns a PDF or photo into an OcrDocument, fully offline, with stage-by-stage diagnostics.
 * Spreadsheets (Excel/CSV) are handled directly by SpreadsheetMapperCard.
 */
export async function readBillFile(
  file: File,
  kind: ScanFileKind,
  onProgress: (percent: number) => void,
  onWarningOrCallbacks?: ((message: string) => void) | ReadBillFileCallbacks
): Promise<OcrDocument> {
  const cb: ReadBillFileCallbacks =
    typeof onWarningOrCallbacks === 'function'
      ? { onWarning: onWarningOrCallbacks }
      : onWarningOrCallbacks || {};

  const tracker = new ScanStageTracker(file.name, kind);

  if (kind === 'spreadsheet') {
    onProgress(100);
    tracker.record('read_bytes', 'Stage 1: Spreadsheet Route', true, 'Excel/CSV files open in the Column Mapper directly.');
    cb.onDiagnostics?.(tracker.report());
    throw new Error('Excel/CSV files should be opened via the Spreadsheet Column Mapper.');
  }

  if (kind === 'image') {
    onProgress(0);
    const bytes = new Uint8Array(await file.arrayBuffer());
    tracker.record('read_bytes', 'Stage 1: Read File', bytes.length > 0, `Read ${bytes.length} bytes.`);
    if (bytes.length === 0) {
      cb.onDiagnostics?.(tracker.report());
      throw new Error('[Stage 1: Read File] The selected image file is empty (0 bytes).');
    }

    const fileHash = await sha256Hex(bytes);
    const prepared = await prepareImage(file);
    tracker.record('ocr_route', 'Stage 4: Image Prep', true, `Prepared ${prepared.width}x${prepared.height} PNG.`);
    onProgress(10);

    try {
      const res = await getSharedOcrRunner().run(
        [{ pageIndex: 0, png: prepared.png, width: prepared.width, height: prepared.height }],
        {
          id: `img_${fileHash.slice(0, 12)}`,
          fileName: file.name,
          fileHash,
          onProgress: (p) => onProgress(10 + Math.round(p * 0.9))
        }
      );
      const words = totalWords(res.document);
      tracker.record('ocr_words', 'Stage 6: OCR Words', words > 0, `OCR returned ${words} word(s).`);
      cb.onDiagnostics?.(tracker.report());
      if (words === 0) throw new Error(NO_TEXT_IMAGE_MSG);
      if (res.notice) cb.onWarning?.(res.notice);
      if (res.warning) cb.onWarning?.(res.warning);
      return res.document;
    } catch (err: any) {
      const msg = err?.message || String(err);
      tracker.record('ocr_init', 'Stage 5: OCR Engine', false, msg);
      cb.onDiagnostics?.(tracker.report());
      throw err instanceof Error ? err : new Error(msg);
    }
  }

  if (kind === 'pdf') {
    const bytes = new Uint8Array(await file.arrayBuffer());
    tracker.record('read_bytes', 'Stage 1: Read File', bytes.length > 0, `Read ${bytes.length} bytes.`);
    if (bytes.length === 0) {
      cb.onDiagnostics?.(tracker.report());
      throw new Error('[Stage 1: Read File] The selected PDF file is empty (0 bytes).');
    }

    let pdfResult;
    try {
      pdfResult = await readPdf(bytes, (p) => onProgress(Math.round(p * 0.3)), { fileName: file.name });
      const textWords = totalWords(pdfResult.doc);
      tracker.record(
        'pdf_open',
        'Stage 2: Open PDF',
        true,
        `Opened PDF (${(pdfResult.doc?.pages.length ?? 0) || pdfResult.imagePages.length} page(s)).`
      );
      tracker.record(
        'pdf_text_layer',
        'Stage 3: PDF Text Layer',
        textWords > 0 || pdfResult.imagePages.length > 0,
        `Extracted ${textWords} digital word(s); ${pdfResult.imagePages.length} page(s) routed to OCR.`
      );
    } catch (err: any) {
      const msg = err?.message || String(err);
      tracker.record('pdf_open', 'Stage 2: Open PDF', false, msg);
      cb.onDiagnostics?.(tracker.report());
      throw new Error(`[Stage 2: Open PDF] ${msg}`);
    }

    const { doc, imagePages } = pdfResult;
    if (imagePages.length === 0) {
      cb.onDiagnostics?.(tracker.report());
      if (!doc || totalWords(doc) === 0) {
        throw new Error('[Stage 3: PDF Text Layer] PDF opened but contained 0 readable words and 0 image pages.');
      }
      onProgress(100);
      return doc;
    }

    const images: OcrImage[] = imagePages.map((p) => {
      const size = pngSize(p.canvasPng);
      if (!size) {
        throw new Error(`[Stage 4: OCR Route] Page ${p.pageIndex + 1} could not be rendered to PNG.`);
      }
      return { pageIndex: p.pageIndex, png: p.canvasPng, width: size.width, height: size.height };
    });

    const fileHash = await sha256Hex(bytes);
    try {
      const res = await getSharedOcrRunner().run(images, {
        id: `pdf_${fileHash.slice(0, 12)}`,
        fileName: file.name,
        fileHash,
        onProgress: (p) => onProgress(30 + Math.round(p * 0.7))
      });
      const ocrWords = totalWords(res.document);
      tracker.record('ocr_words', 'Stage 6: OCR Words', ocrWords > 0, `OCR returned ${ocrWords} word(s) across ${images.length} page(s).`);
      cb.onDiagnostics?.(tracker.report());
      if (ocrWords === 0 && totalWords(doc) === 0) {
        throw new Error(NO_TEXT_IMAGE_MSG);
      }
      if (res.notice) cb.onWarning?.(res.notice);
      if (res.warning) cb.onWarning?.(res.warning);
      return mergeScannedPages(doc, res.document, images.map((i) => i.pageIndex));
    } catch (err: any) {
      const msg = err?.message || String(err);
      tracker.record('ocr_init', 'Stage 5: OCR Engine', false, msg);
      cb.onDiagnostics?.(tracker.report());
      throw err instanceof Error ? err : new Error(msg);
    }
  }

  onProgress(0);
  throw new Error(`Unsupported scan file type "${kind}".`);
}
