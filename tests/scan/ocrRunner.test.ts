import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  BLURRY_MESSAGE, CANCELLED_MESSAGE, OCR_IDLE_MS, averageConfidencePercent, createOcrRunner, isLowConfidence,
  type OcrImage, type OcrLogger, type OcrWorkerLike,
} from '../../src/components/scan/ocrRunner';
import { mergeScannedPages } from '../../src/components/scan/readBillFile';
import type { OcrDocument } from '../../scan-engine/src/core/types';

const word = (text: string, confidence: number) => ({ text, confidence, bbox: { x0: 1, y0: 2, x1: 11, y1: 12 } });
const img = (i: number): OcrImage => ({ pageIndex: i, png: Uint8Array.from([1, 2, 3]), width: 100, height: 200 });
const opts = { id: 'x', fileName: 'a.png', fileHash: 'h' };

function stub(words = [word('Invoice', 90), word('No', 80)], hang = false) {
  let logger: OcrLogger = () => {};
  const worker = {
    recognize: vi.fn(async () => {
      logger({ status: 'loading language', progress: 1 });
      logger({ status: 'recognizing text', progress: 0.5 });
      if (hang) return new Promise<never>(() => {});
      logger({ status: 'recognizing text', progress: 1 });
      return { data: { words } };
    }),
    terminate: vi.fn(async () => undefined),
  } as OcrWorkerLike & { recognize: any; terminate: any };
  const factory = vi.fn(async (_l: string, lg: OcrLogger) => { logger = lg; return worker; });
  return { worker, factory };
}

afterEach(() => { vi.useRealTimers(); });

describe('ocrRunner', () => {
  it('turns words into an OCR document with 0..1 confidence and reports progress', async () => {
    const s = stub();
    const runner = createOcrRunner(s.factory);
    const seen: number[] = [];
    const res = await runner.run([img(0), img(1)], { ...opts, onProgress: (p) => seen.push(p) });
    expect(res.document.source).toBe('ocr');
    expect(res.document.pages).toHaveLength(2);
    expect(res.document.pages[0].words[0]).toMatchObject({ text: 'Invoice', x: 1, y: 2, w: 10, h: 10, conf: 0.9 });
    expect(res.averageConfidence).toBeCloseTo(85);
    expect(res.warning).toBeUndefined();
    expect(seen[seen.length - 1]).toBe(100);
    expect(seen.every((p, i) => i === 0 || p >= seen[i - 1])).toBe(true);
    await runner.shutdown();
  });
  it('starts one worker lazily and reuses it', async () => {
    const s = stub();
    const runner = createOcrRunner(s.factory);
    expect(s.factory).not.toHaveBeenCalled();
    await runner.run([img(0)], opts);
    await runner.run([img(0)], opts);
    expect(s.factory).toHaveBeenCalledTimes(1);
    expect(s.factory).toHaveBeenCalledWith('eng', expect.any(Function));
    await runner.shutdown();
  });
  it('starts a new worker when the language changes', async () => {
    const s = stub();
    const runner = createOcrRunner(s.factory);
    await runner.run([img(0)], opts);
    await runner.run([img(0)], { ...opts, langs: 'eng+hin' });
    expect(s.factory).toHaveBeenCalledTimes(2);
    expect(s.worker.terminate).toHaveBeenCalledTimes(1);
    await runner.shutdown();
  });
  it('shows the blurry warning when average confidence is under 60', async () => {
    const s = stub([word('a', 40), word('b', 50)]);
    const runner = createOcrRunner(s.factory);
    const res = await runner.run([img(0)], opts);
    expect(res.warning).toBe(BLURRY_MESSAGE);
    await runner.shutdown();
  });
  it('stops the worker after 2 minutes idle', async () => {
    vi.useFakeTimers();
    const s = stub();
    const runner = createOcrRunner(s.factory);
    await runner.run([img(0)], opts);
    expect(runner.isWorkerAlive()).toBe(true);
    await vi.advanceTimersByTimeAsync(OCR_IDLE_MS - 1000);
    expect(s.worker.terminate).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2000);
    expect(s.worker.terminate).toHaveBeenCalledTimes(1);
    expect(runner.isWorkerAlive()).toBe(false);
    await runner.run([img(0)], opts);
    expect(s.factory).toHaveBeenCalledTimes(2);
    await runner.shutdown();
  });
  it('cancel stops a running read and closes the worker', async () => {
    const s = stub([], true);
    const runner = createOcrRunner(s.factory);
    const p = runner.run([img(0)], opts);
    await vi.waitFor(() => expect(s.worker.recognize).toHaveBeenCalled());
    runner.cancel();
    await expect(p).rejects.toThrow(CANCELLED_MESSAGE);
    expect(s.worker.terminate).toHaveBeenCalledTimes(1);
    expect(runner.isWorkerAlive()).toBe(false);
  });
  it('reads files one after another', async () => {
    const order: string[] = [];
    const s = stub();
    s.worker.recognize.mockImplementation(async () => {
      order.push('start');
      await new Promise((r) => setTimeout(r, 5));
      order.push('end');
      return { data: { words: [word('x', 90)] } };
    });
    const runner = createOcrRunner(s.factory);
    await Promise.all([runner.run([img(0)], opts), runner.run([img(0)], opts)]);
    expect(order).toEqual(['start', 'end', 'start', 'end']);
    await runner.shutdown();
  });
  it('gives a plain message when reading fails', async () => {
    const s = stub();
    s.worker.recognize.mockRejectedValue(new Error('boom'));
    const runner = createOcrRunner(s.factory);
    await expect(runner.run([img(0)], opts)).rejects.toThrow('could not be read (boom)');
    await runner.shutdown();
  });
});

describe('confidence helpers', () => {
  it('average and low-confidence rule', () => {
    const doc: OcrDocument = { id: 'i', fileName: 'f', fileHash: 'h', source: 'ocr', pages: [{ index: 0, width: 1, height: 1, words: [{ text: 'a', x: 0, y: 0, w: 1, h: 1, conf: 0.5 }, { text: 'b', x: 0, y: 0, w: 1, h: 1, conf: 0.7 }] }] };
    expect(averageConfidencePercent(doc)).toBeCloseTo(60);
    expect(averageConfidencePercent({ ...doc, pages: [] })).toBeNull();
    expect(isLowConfidence(59.9)).toBe(true);
    expect(isLowConfidence(60)).toBe(false);
    expect(isLowConfidence(null)).toBe(true);
  });
});

describe('mergeScannedPages', () => {
  const page = (index: number, t: string) => ({ index, width: 10, height: 10, words: [{ text: t, x: 0, y: 0, w: 1, h: 1 }] });
  const text: OcrDocument = { id: 't', fileName: 'f', fileHash: 'h', source: 'pdf-text', pages: [page(0, 'T0'), page(1, 'T1'), page(2, 'T2')] };
  const ocr: OcrDocument = { id: 'o', fileName: 'f', fileHash: 'h', source: 'ocr', pages: [page(1, 'O1')] };
  it('puts the scanned page in its place and marks the file mixed', () => {
    const m = mergeScannedPages(text, ocr, [1]);
    expect(m.source).toBe('mixed');
    expect(m.pages.map((p) => p.words[0].text)).toEqual(['T0', 'O1', 'T2']);
  });
  it('uses the OCR document alone when every page was scanned', () => {
    expect(mergeScannedPages(null, ocr, [0])).toBe(ocr);
  });
});
