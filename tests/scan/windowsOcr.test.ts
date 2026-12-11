import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
import { parseWindowsOcrOutput, recognizeWithWindows, NO_LANGUAGE_NOTICE } from '../../src/components/scan/windowsOcr';
import { normalizeScanEngine, setScanEngine, getScanEngine, SCAN_ENGINE_LABELS } from '../../src/components/scan/scanEngine';
import { createOcrRunner, type OcrImage, type OcrLogger, type OcrWorkerLike, type WindowsReader } from '../../src/components/scan/ocrRunner';

const j = (...o: object[]) => o.map((x) => JSON.stringify(x)).join('\r\n') + '\r\n';
const okOut = j(
  { type: 'meta', language: 'en-US' },
  { type: 'word', line: 0, text: 'Invoice', x: 10, y: 20.4, w: 80, h: 22 },
  { type: 'word', line: 0, text: 'नमस्ते', x: 100, y: 20, w: 60, h: 22 },
  { type: 'end', words: 2 },
);

describe('parseWindowsOcrOutput', () => {
  it('reads words, whole-number boxes and the language (also Hindi text)', () => {
    const r = parseWindowsOcrOutput('\uFEFF' + okOut);
    expect(r).toEqual({
      ok: true, language: 'en-US',
      words: [{ text: 'Invoice', x: 10, y: 20, w: 80, h: 22 }, { text: 'नमस्ते', x: 100, y: 20, w: 60, h: 22 }],
    });
  });
  it('turns the script error into its code and message', () => {
    const r = parseWindowsOcrOutput(j({ type: 'error', code: 'NO_LANGUAGE', message: 'no language' }));
    expect(r).toEqual({ ok: false, code: 'NO_LANGUAGE', message: 'no language' });
  });
  it('skips broken word lines but keeps good ones', () => {
    const r = parseWindowsOcrOutput(j({ type: 'word', text: ' ', x: 1, y: 1, w: 1, h: 1 }, { type: 'word', text: 'A', x: 'x', y: 1, w: 1, h: 1 }, { type: 'word', text: 'B', x: 1, y: 2, w: -5, h: 3 }, { type: 'end', words: 3 }));
    expect(r).toMatchObject({ ok: true, words: [{ text: 'B', w: 0 }] });
  });
  it('refuses empty, unreadable or unfinished output with a plain message', () => {
    for (const bad of ['', '   \n', 'not json', j({ type: 'word', text: 'A', x: 1, y: 1, w: 1, h: 1 })]) {
      const r = parseWindowsOcrOutput(bad);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.code).toBe('BAD_OUTPUT');
    }
  });
  it('a finished answer with no words is ok with an empty list', () => {
    expect(parseWindowsOcrOutput(j({ type: 'meta', language: 'en-US' }, { type: 'end', words: 0 }) as string)).toMatchObject({ ok: true, words: [] });
  });
});

describe('recognizeWithWindows bridge', () => {
  it('says plainly when the app bridge is missing', async () => {
    const r = await recognizeWithWindows(new Uint8Array(1));
    expect(r).toMatchObject({ ok: false, code: 'NO_BRIDGE' });
  });
  it('passes the PNG to window.lekhaOcr.windows and parses the reply', async () => {
    const windows = vi.fn(async () => ({ ok: true, output: okOut }));
    (globalThis as any).window = { lekhaOcr: { windows } };
    const png = Uint8Array.from([1, 2]);
    const r = await recognizeWithWindows(png);
    delete (globalThis as any).window;
    expect(windows).toHaveBeenCalledWith(png);
    expect(r.ok).toBe(true);
  });
  it('passes a failure code through', async () => {
    (globalThis as any).window = { lekhaOcr: { windows: async () => ({ ok: false, code: 'TIMEOUT', message: 'slow' }) } };
    const r = await recognizeWithWindows(new Uint8Array(1));
    delete (globalThis as any).window;
    expect(r).toEqual({ ok: false, code: 'TIMEOUT', message: 'slow' });
  });
});

describe('scan engine setting', () => {
  it('accepts the three choices and treats anything else as Automatic', () => {
    expect(normalizeScanEngine('Windows')).toBe('windows');
    expect(normalizeScanEngine(' tesseract ')).toBe('tesseract');
    expect(normalizeScanEngine('auto')).toBe('auto');
    expect(normalizeScanEngine(undefined)).toBe('auto');
    expect(normalizeScanEngine(5)).toBe('auto');
    expect(SCAN_ENGINE_LABELS).toEqual({ auto: 'Automatic', tesseract: 'Tesseract', windows: 'Windows' });
    expect(setScanEngine('windows')).toBe('windows');
    expect(getScanEngine()).toBe('windows');
    setScanEngine('auto');
  });
});

// ---- engine choice inside the runner (stand-in readers) ----
const img = (i: number): OcrImage => ({ pageIndex: i, png: Uint8Array.from([1]), width: 100, height: 100 });
const opts = { id: 'x', fileName: 'a.png', fileHash: 'h' };
function tess() {
  let logger: OcrLogger = () => {};
  const worker = {
    recognize: vi.fn(async () => { logger({ status: 'recognizing text', progress: 1 }); return { data: { words: [{ text: 'T', confidence: 90, bbox: { x0: 0, y0: 0, x1: 5, y1: 5 } }] } }; }),
    terminate: vi.fn(async () => undefined),
  } as OcrWorkerLike & { recognize: any };
  return { worker, factory: vi.fn(async (_l: string, lg: OcrLogger) => { logger = lg; return worker; }) };
}
const winOk: WindowsReader = async () => ({ ok: true, words: [{ text: 'W', x: 1, y: 1, w: 5, h: 5 }] });

describe('runner engine selection', () => {
  it('Automatic uses Windows when it returns words (Tesseract never starts, no blurry warning)', async () => {
    const t = tess();
    const r = await createOcrRunner(t.factory, 1000, winOk).run([img(0)], { ...opts, engine: 'auto' });
    expect(r.engine).toBe('windows');
    expect(r.document.pages[0].words[0].text).toBe('W');
    expect(r.warning).toBeUndefined();
    expect(r.averageConfidence).toBeNull();
    expect(t.factory).not.toHaveBeenCalled();
  });
  it('Automatic falls back quietly to Tesseract when Windows OCR is not available', async () => {
    const t = tess();
    const win = vi.fn<WindowsReader>(async () => ({ ok: false, code: 'NOT_WINDOWS', message: 'no' }));
    const runner = createOcrRunner(t.factory, 1000, win);
    const r = await runner.run([img(0)], { ...opts, engine: 'auto' });
    expect(r.engine).toBe('tesseract');
    expect(r.notice).toBeUndefined();
    await runner.run([img(0)], { ...opts, engine: 'auto' });
    expect(win).toHaveBeenCalledTimes(1); // not asked again once known to be unavailable
    await runner.shutdown();
  });
  it('language not installed: clear notice and Tesseract result', async () => {
    const t = tess();
    const win: WindowsReader = async () => ({ ok: false, code: 'NO_LANGUAGE', message: 'x' });
    const runner = createOcrRunner(t.factory, 1000, win);
    const r = await runner.run([img(0)], { ...opts, engine: 'auto' });
    expect(r.engine).toBe('tesseract');
    expect(r.notice).toBe(NO_LANGUAGE_NOTICE);
    await runner.shutdown();
  });
  it('Windows with no words falls back to Tesseract', async () => {
    const t = tess();
    const win: WindowsReader = async () => ({ ok: true, words: [] });
    const runner = createOcrRunner(t.factory, 1000, win);
    const r = await runner.run([img(0)], { ...opts, engine: 'auto' });
    expect(r.engine).toBe('tesseract');
    await runner.shutdown();
  });
  it('explicit Windows that fails says why and uses Tesseract', async () => {
    const t = tess();
    const win: WindowsReader = async () => ({ ok: false, code: 'TIMEOUT', message: 'It took too long.' });
    const runner = createOcrRunner(t.factory, 1000, win);
    const r = await runner.run([img(0)], { ...opts, engine: 'windows' });
    expect(r.engine).toBe('tesseract');
    expect(r.notice).toBe('It took too long. Tesseract was used instead.');
    await runner.shutdown();
  });
  it('Tesseract choice never calls Windows', async () => {
    const t = tess();
    const win = vi.fn<WindowsReader>(winOk);
    const runner = createOcrRunner(t.factory, 1000, win);
    const r = await runner.run([img(0)], { ...opts, engine: 'tesseract' });
    expect(r.engine).toBe('tesseract');
    expect(win).not.toHaveBeenCalled();
    await runner.shutdown();
  });
  it('uses the saved engine choice when none is given', async () => {
    const t = tess();
    setScanEngine('tesseract');
    const win = vi.fn<WindowsReader>(winOk);
    const runner = createOcrRunner(t.factory, 1000, win);
    await runner.run([img(0)], opts);
    setScanEngine('auto');
    expect(win).not.toHaveBeenCalled();
    await runner.shutdown();
  });
  it('cancel stops a Windows read between pages', async () => {
    const t = tess();
    const runnerRef: { current?: ReturnType<typeof createOcrRunner> } = {};
    const win: WindowsReader = async () => { runnerRef.current?.cancel(); return { ok: true, words: [{ text: 'W', x: 1, y: 1, w: 5, h: 5 }] }; };
    const runner = createOcrRunner(t.factory, 1000, win);
    runnerRef.current = runner;
    await expect(runner.run([img(0), img(1)], { ...opts, engine: 'auto' })).rejects.toThrow('cancelled');
    expect(t.factory).not.toHaveBeenCalled();
  });
});

describe('main-process argument check (electron/windowsOcr.cjs)', () => {
  const { validatePngArgs } = createRequire(import.meta.url)('../../electron/windowsOcr.cjs');
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(20).fill(0)]);
  it('accepts a PNG as bytes or ArrayBuffer', () => {
    expect(validatePngArgs({ bytes: png }).ok).toBe(true);
    expect(validatePngArgs({ bytes: png.buffer }).ok).toBe(true);
  });
  it('refuses missing, tiny, non-PNG or oversized input with a plain message', () => {
    for (const p of [undefined, {}, { bytes: 'abc' }, { bytes: new Uint8Array(5) }, { bytes: new Uint8Array(40) }, { bytes: new Uint8Array(26 * 1024 * 1024) }]) {
      const r = validatePngArgs(p);
      expect(r.ok).toBe(false);
      expect(typeof r.message).toBe('string');
    }
  });
});
