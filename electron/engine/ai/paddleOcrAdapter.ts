/**
 * LekhaPro: Phase P21 — Optional Offline PaddleOCR (PP-OCRv5 ONNX) Adapter
 * Runs strictly offline using local ONNX models placed in:
 *   %APPDATA%/LekhaPro/models/ocr/paddle/{det.onnx,rec.onnx,dict.txt}
 * Never auto-downloads from the internet. If `ppu-paddle-ocr` / `onnxruntime-node`
 * or the local ONNX models are not installed, gracefully reports `available: false`
 * so the Scan pipeline falls back cleanly to Tesseract + Windows OCR.
 */

import * as fs from 'fs';
import * as path from 'path';
import { getModelSubdir } from '../../db/assetPaths';

export interface PaddleOcrStatus {
  available: boolean;
  paddleDir: string;
  missingFiles: string[];
  reason: string;
}

export interface PaddleOcrWord {
  text: string;
  confidence: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

const REQUIRED_ONNX_FILES = ['det.onnx', 'rec.onnx', 'dict.txt'];

export function getPaddleModelsDir(customOcrDir?: string): string {
  return path.join(customOcrDir || getModelSubdir('ocr'), 'paddle');
}

export function checkPaddleOcrReady(customOcrDir?: string): PaddleOcrStatus {
  const paddleDir = getPaddleModelsDir(customOcrDir);
  const missingFiles = REQUIRED_ONNX_FILES.filter((f) => !fs.existsSync(path.join(paddleDir, f)));

  let pkgInstalled = false;
  try {
    require.resolve('ppu-paddle-ocr');
    require.resolve('onnxruntime-node');
    pkgInstalled = true;
  } catch {
    pkgInstalled = false;
  }

  if (!pkgInstalled) {
    return {
      available: false,
      paddleDir,
      missingFiles,
      reason: 'Optional ppu-paddle-ocr / onnxruntime-node packages are not installed. Using Tesseract + Windows OCR.'
    };
  }

  if (missingFiles.length > 0) {
    return {
      available: false,
      paddleDir,
      missingFiles,
      reason: `Missing local ONNX model file(s) in ${paddleDir}: ${missingFiles.join(', ')}. Using Tesseract + Windows OCR.`
    };
  }

  return {
    available: true,
    paddleDir,
    missingFiles: [],
    reason: 'PaddleOCR PP-OCRv5 ONNX is ready (local offline mode).'
  };
}

export async function runPaddleOcrOnPng(
  pngBytes: Uint8Array,
  customOcrDir?: string
): Promise<{ ok: boolean; words: PaddleOcrWord[]; error?: string }> {
  const status = checkPaddleOcrReady(customOcrDir);
  if (!status.available) {
    return { ok: false, words: [], error: status.reason };
  }

  try {
    // Dynamic require so builds without onnxruntime-node still compile & run cleanly
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const paddleMod = require('ppu-paddle-ocr');
    const PaddleOcrService = paddleMod.PaddleOcrService || paddleMod.default;
    if (!PaddleOcrService) {
      return { ok: false, words: [], error: 'ppu-paddle-ocr export not found.' };
    }

    const service = new PaddleOcrService({
      detection: { modelPath: path.join(status.paddleDir, 'det.onnx') },
      recognition: {
        modelPath: path.join(status.paddleDir, 'rec.onnx'),
        dictionaryPath: path.join(status.paddleDir, 'dict.txt')
      },
      autoDownload: false
    });
    await service.initialize();
    const raw = await service.recognize(Buffer.from(pngBytes));
    await service.destroy?.();

    const lines = Array.isArray(raw?.lines) ? raw.lines : Array.isArray(raw) ? raw : [];
    const words: PaddleOcrWord[] = lines.map((ln: any) => ({
      text: String(ln?.text || '').trim(),
      confidence: Number(ln?.confidence ?? 0.9),
      x: Math.round(ln?.box?.x ?? 0),
      y: Math.round(ln?.box?.y ?? 0),
      w: Math.round(ln?.box?.width ?? 0),
      h: Math.round(ln?.box?.height ?? 0)
    })).filter((w: PaddleOcrWord) => w.text.length > 0);

    return { ok: true, words };
  } catch (err: any) {
    return { ok: false, words: [], error: err?.message || String(err) };
  }
}
