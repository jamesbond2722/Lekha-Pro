// Starts a Tesseract worker that reads EVERYTHING from local offline app files (no internet, no CDN).
// Phase P10: Verifies worker.min.js and traineddata reachability before init so missing models
// surface a clear stage error pointing to Settings -> AI Models (Offline).
import { createWorker, OEM } from 'tesseract.js';
import type { OcrWorkerLike } from './ocrRunner';
import { probeOcrAssetUrls } from './scanDiagnostics';

export function ocrFolder(): string {
  return new URL('./ocr/', document.baseURI).href;
}

export async function createTesseractWorker(
  langs: string,
  logger: (m: { status: string; progress: number }) => void
): Promise<OcrWorkerLike> {
  const base = ocrFolder();
  const langList = langs.split('+').map((s) => s.trim()).filter(Boolean);

  const probe = await probeOcrAssetUrls(base, langList.length ? langList : ['eng']);
  if (!probe.ok) {
    const missingNames = probe.missing.map((u) => u.split('/').pop() || u).join(', ');
    throw new Error(
      `[Stage 5: OCR Assets] Offline OCR files are missing (${missingNames}). Open Settings -> AI Models (Offline) to check your OCR folder.`
    );
  }

  const worker = await createWorker(langs, OEM.LSTM_ONLY, {
    workerPath: `${base}worker.min.js`,
    corePath: `${base}core`,
    langPath: `${base}lang`,
    workerBlobURL: false,
    gzip: false,
    cacheMethod: 'none',
    logger
  });
  return worker as unknown as OcrWorkerLike;
}
