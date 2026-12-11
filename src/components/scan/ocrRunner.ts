import type { OcrDocument } from '../../../scan-engine/src/core/types';
import { readImageText, type OcrPageInput } from '../../../scan-engine/src/adapters/ocr';
import { getScanEngine, type ScanEngineChoice } from './scanEngine';
import {
  NO_LANGUAGE_NOTICE, WINDOWS_OCR_PERMANENT_CODES, recognizeWithWindows, type WindowsOcrOutcome,
} from './windowsOcr';

export const OCR_IDLE_MS = 2 * 60 * 1000;
export const LOW_CONFIDENCE_LIMIT = 60;
export const BLURRY_MESSAGE = 'This photo is blurry. Retake it or check every field carefully.';
export const CANCELLED_MESSAGE = 'Reading was cancelled.';

export interface OcrWorkerLike {
  recognize(image: any): Promise<{ data: { words: { text: string; confidence: number; bbox: { x0: number; y0: number; x1: number; y1: number } }[] } }>;
  terminate(): Promise<unknown>;
}
export type OcrLogger = (m: { status: string; progress: number }) => void;
export type WorkerFactory = (langs: string, logger: OcrLogger) => Promise<OcrWorkerLike>;

export interface OcrImage { pageIndex: number; png: Uint8Array; width: number; height: number }
export interface OcrRunOptions {
  langs?: string; // 'eng' (default) or 'eng+hin', 'eng+kan' (Tesseract only)
  engine?: ScanEngineChoice; // default: the saved "Scan engine" choice
  onProgress?: (percent: number) => void;
  id: string; fileName: string; fileHash: string;
}
export interface OcrRunResult {
  document: OcrDocument;
  averageConfidence: number | null; // 0..100, null when no word was read or the engine gives no confidence
  warning?: string; // blurry photo (Tesseract only)
  notice?: string;  // plain information, e.g. Windows reader not set up so Tesseract was used
  engine: 'windows' | 'tesseract';
}

export type WindowsReader = (png: Uint8Array) => Promise<WindowsOcrOutcome>;

/** Average word confidence of the whole document in percent, or null when there are no words. */
export function averageConfidencePercent(doc: OcrDocument): number | null {
  let sum = 0;
  let n = 0;
  for (const p of doc.pages) for (const w of p.words) { if (w.conf === undefined) continue; sum += w.conf * 100; n++; }
  return n === 0 ? null : sum / n;
}

/** True when the read is too weak to trust (no words at all also counts). */
export function isLowConfidence(avg: number | null): boolean {
  return avg === null || avg < LOW_CONFIDENCE_LIMIT;
}

export function createOcrRunner(factory: WorkerFactory, idleMs = OCR_IDLE_MS, windowsReader: WindowsReader = recognizeWithWindows) {
  let worker: OcrWorkerLike | null = null;
  let workerLangs = '';
  let idleTimer: ReturnType<typeof setTimeout> | null = null;
  let busy = false;
  let abortJob: (() => void) | null = null;
  let progressSink: ((fraction: number) => void) | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  let windowsUnavailable: { code: string; message: string } | null = null;
  let windowsCancelled = false;

  const logger: OcrLogger = (m) => {
    if (m.status === 'recognizing text') progressSink?.(m.progress);
  };

  const clearIdle = () => { if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; } };

  async function shutdown(): Promise<void> {
    clearIdle();
    const w = worker;
    worker = null;
    workerLangs = '';
    if (w) await w.terminate();
  }

  function armIdle() {
    clearIdle();
    idleTimer = setTimeout(() => {
      idleTimer = null;
      if (!busy) shutdown().catch((e) => console.error('Could not stop the reading engine', e));
    }, idleMs);
  }

  async function runNow(images: OcrImage[], opts: OcrRunOptions): Promise<OcrRunResult> {
    const langs = opts.langs || 'eng';
    clearIdle();
    busy = true;
    let cancelled = false;
    let rejectCancel: (e: Error) => void = () => {};
    const cancelPromise = new Promise<never>((_, rej) => { rejectCancel = rej; });
    // allow-silent: prevents unhandledRejection warning when cancelPromise is not triggered
    cancelPromise.catch(() => {});
    abortJob = () => { cancelled = true; rejectCancel(new Error(CANCELLED_MESSAGE)); };
    try {
      if (worker && workerLangs !== langs) await shutdown();
      if (!worker) {
        worker = await factory(langs, logger);
        workerLangs = langs;
      }
      const w = worker;
      let pageNo = 0;
      progressSink = (f) => opts.onProgress?.(Math.min(99, Math.round(((pageNo - 1 + f) / images.length) * 100)));
      const facade = {
        recognize: async (img: any) => {
          pageNo++;
          const res: Awaited<ReturnType<OcrWorkerLike['recognize']>> = await Promise.race([w.recognize(img), cancelPromise]);
          return { data: { words: res.data.words.filter((x) => x.text.trim().length > 0) } };
        },
      };
      const pages: OcrPageInput[] = images.map((im) => ({
        pageIndex: im.pageIndex,
        imageBitmap: new Blob([new Uint8Array(im.png)], { type: 'image/png' }) as unknown as ImageBitmap,
        width: im.width,
        height: im.height,
      }));
      let result;
      try {
        result = await readImageText(pages, { id: opts.id, fileName: opts.fileName, fileHash: opts.fileHash }, facade);
      } catch (e: any) {
        if (cancelled) throw new Error(CANCELLED_MESSAGE);
        throw new Error(`The picture could not be read (${e?.message || 'unknown reason'}).`);
      }
      opts.onProgress?.(100);
      const avg = averageConfidencePercent(result.document);
      return { document: result.document, averageConfidence: avg, warning: isLowConfidence(avg) ? BLURRY_MESSAGE : undefined, engine: 'tesseract' };
    } catch (e) {
      if (cancelled) await shutdown(); // Tesseract cannot stop half-way, so the engine is closed and restarted next time
      throw e;
    } finally {
      busy = false;
      abortJob = null;
      progressSink = null;
      if (worker) armIdle();
    }
  }

  type WindowsTry = { ok: true; result: OcrRunResult } | { ok: false; notice?: string };

  const whyTesseract = (code: string, message: string, explicit: boolean): string | undefined =>
    code === 'NO_LANGUAGE' ? NO_LANGUAGE_NOTICE : explicit ? `${message} Tesseract was used instead.` : undefined;

  /** Tries Windows OCR page by page. On any problem says why, so the caller can fall back to Tesseract. */
  async function tryWindows(images: OcrImage[], opts: OcrRunOptions, explicit: boolean): Promise<WindowsTry> {
    if (windowsUnavailable) return { ok: false, notice: whyTesseract(windowsUnavailable.code, windowsUnavailable.message, explicit) };
    const pages = [];
    for (let i = 0; i < images.length; i++) {
      const im = images[i];
      const out = await windowsReader(im.png);
      if (windowsCancelled) throw new Error(CANCELLED_MESSAGE);
      if (!out.ok) {
        if (WINDOWS_OCR_PERMANENT_CODES.includes(out.code)) windowsUnavailable = { code: out.code, message: out.message };
        return { ok: false, notice: whyTesseract(out.code, out.message, explicit) };
      }
      pages.push({ index: im.pageIndex, width: im.width, height: im.height, words: out.words });
      opts.onProgress?.(Math.round(((i + 1) / images.length) * 100));
    }
    if (!pages.some((p) => p.words.length > 0)) {
      return { ok: false, notice: explicit ? 'Windows could not find any text in the picture. Tesseract was used instead.' : undefined };
    }
    const document: OcrDocument = { id: opts.id, fileName: opts.fileName, fileHash: opts.fileHash, source: 'ocr', pages };
    // Windows OCR does not report how sure it is, so there is no blurry warning for it.
    return { ok: true, result: { document, averageConfidence: null, engine: 'windows' } };
  }

  async function runChosen(images: OcrImage[], opts: OcrRunOptions): Promise<OcrRunResult> {
    const choice = opts.engine ?? getScanEngine();
    if (choice === 'tesseract') return runNow(images, opts);
    windowsCancelled = false;
    abortJob = () => { windowsCancelled = true; };
    let tried: WindowsTry;
    try {
      tried = await tryWindows(images, opts, choice === 'windows');
    } finally {
      abortJob = null;
    }
    if (tried.ok) return tried.result;
    const res = await runNow(images, opts);
    return tried.notice ? { ...res, notice: tried.notice } : res;
  }

  return {
    /** Reads the images one after another (never in parallel). Files queue up behind each other. */
    run(images: OcrImage[], opts: OcrRunOptions): Promise<OcrRunResult> {
      const job = queue.then(() => runChosen(images, opts));
      queue = job.then(() => undefined, () => undefined); // keep the queue moving; the caller still gets the error from `job`
      return job;
    },
    /** Stops the file being read right now. */
    cancel(): void { abortJob?.(); },
    shutdown,
    isWorkerAlive(): boolean { return worker !== null; },
    /** Forget that Windows OCR was found unavailable (for example after a language was installed). */
    resetWindowsCheck(): void { windowsUnavailable = null; },
  };
}

export type OcrRunner = ReturnType<typeof createOcrRunner>;

let shared: OcrRunner | null = null;
/** The one reading engine used by the whole app. Started the first time it is needed. */
export function getSharedOcrRunner(): OcrRunner {
  if (!shared) {
    shared = createOcrRunner(async (langs, logger) => {
      const { createTesseractWorker } = await import('./tesseractLoader');
      return createTesseractWorker(langs, logger);
    });
  }
  return shared;
}
