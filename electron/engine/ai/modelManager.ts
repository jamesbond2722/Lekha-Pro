/**
 * LekhaPro: Phase P9 — Offline AI Model Manager & Stage-by-Stage Self-Tests
 * Checks %APPDATA%/LekhaPro/models/{ocr,whisper} (and dev fallbacks),
 * computes SHA-256 digests, and reports exact missing/failing stages in plain English.
 * Rule: Strictly <= 300 lines.
 */

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { getModelSubdir, getModelsRootDir } from '../../db/assetPaths';

export interface AiModelEntry {
  id: string;
  category: 'ocr' | 'whisper';
  label: string;
  fileName: string;
  required: boolean;
  installed: boolean;
  resolvedPath: string | null;
  sizeBytes: number;
  sha256: string | null;
  downloadHint: string;
}

export interface AiSelfTestStage {
  component: 'pdf' | 'ocr' | 'whisper';
  ok: boolean;
  stage: string;
  detail: string;
  fixHint?: string;
}

export interface AiModelCatalogSpec {
  id: string;
  category: 'ocr' | 'whisper';
  label: string;
  fileName: string;
  required: boolean;
  downloadHint: string;
}

export const AI_MODEL_CATALOG: AiModelCatalogSpec[] = [
  {
    id: 'tess_eng',
    category: 'ocr',
    label: 'Tesseract English (eng.traineddata)',
    fileName: 'eng.traineddata',
    required: true,
    downloadHint: 'github.com/tesseract-ocr/tessdata_fast -> eng.traineddata'
  },
  {
    id: 'tess_hin',
    category: 'ocr',
    label: 'Tesseract Hindi (hin.traineddata)',
    fileName: 'hin.traineddata',
    required: false,
    downloadHint: 'github.com/tesseract-ocr/tessdata_best -> hin.traineddata'
  },
  {
    id: 'tess_kan',
    category: 'ocr',
    label: 'Tesseract Kannada (kan.traineddata)',
    fileName: 'kan.traineddata',
    required: false,
    downloadHint: 'github.com/tesseract-ocr/tessdata_best -> kan.traineddata'
  },
  {
    id: 'whisper_cli',
    category: 'whisper',
    label: 'Whisper Windows Engine (whisper-cli.exe)',
    fileName: 'whisper-cli.exe',
    required: true,
    downloadHint: 'github.com/ggml-org/whisper.cpp/releases -> whisper-cli.exe'
  },
  {
    id: 'whisper_base',
    category: 'whisper',
    label: 'Whisper Base — Fast (ggml-base.bin)',
    fileName: 'ggml-base.bin',
    required: false,
    downloadHint: 'huggingface.co/ggerganov/whisper.cpp -> ggml-base.bin'
  },
  {
    id: 'whisper_small',
    category: 'whisper',
    label: 'Whisper Small Q5 — Recommended Default (ggml-small-q5_1.bin)',
    fileName: 'ggml-small-q5_1.bin',
    required: true,
    downloadHint: 'huggingface.co/ggerganov/whisper.cpp -> ggml-small-q5_1.bin'
  },
  {
    id: 'whisper_turbo',
    category: 'whisper',
    label: 'Whisper Large-v3-Turbo Q5 — Best Accuracy (ggml-large-v3-turbo-q5_0.bin)',
    fileName: 'ggml-large-v3-turbo-q5_0.bin',
    required: false,
    downloadHint: 'huggingface.co/ggerganov/whisper.cpp -> ggml-large-v3-turbo-q5_0.bin'
  }
];

function candidatePathsFor(spec: AiModelCatalogSpec, customRoot?: string): string[] {
  const root = customRoot || getModelsRootDir();
  const primary = path.join(root, spec.category, spec.fileName);
  const devFallbacks =
    spec.category === 'ocr'
      ? [
          path.join(process.cwd(), 'public', 'ocr', 'lang', spec.fileName),
          path.join(process.cwd(), 'resources', 'ocr', spec.fileName)
        ]
      : [path.join(process.cwd(), 'resources', 'whisper', spec.fileName)];
  return [primary, ...devFallbacks];
}

export function computeFileSha256(filePath: string): string {
  const hash = crypto.createHash('sha256');
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.alloc(64 * 1024);
  try {
    let bytesRead = 0;
    while ((bytesRead = fs.readSync(fd, buf, 0, buf.length, null)) > 0) {
      hash.update(bytesRead === buf.length ? buf : buf.subarray(0, bytesRead));
    }
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest('hex');
}

export function inspectAiModels(options?: { includeSha256?: boolean; customRoot?: string }): {
  modelsRoot: string;
  ocrDir: string;
  whisperDir: string;
  models: AiModelEntry[];
} {
  const modelsRoot = options?.customRoot || getModelsRootDir();
  const ocrDir = options?.customRoot ? path.join(options.customRoot, 'ocr') : getModelSubdir('ocr');
  const whisperDir = options?.customRoot ? path.join(options.customRoot, 'whisper') : getModelSubdir('whisper');

  const models: AiModelEntry[] = AI_MODEL_CATALOG.map((spec) => {
    const found = candidatePathsFor(spec, options?.customRoot).find((p) => fs.existsSync(p)) || null;
    if (!found) {
      return {
        ...spec,
        installed: false,
        resolvedPath: null,
        sizeBytes: 0,
        sha256: null
      };
    }
    const stat = fs.statSync(found);
    return {
      ...spec,
      installed: true,
      resolvedPath: found,
      sizeBytes: stat.size,
      sha256: options?.includeSha256 ? computeFileSha256(found) : null
    };
  });

  return { modelsRoot, ocrDir, whisperDir, models };
}

export function runAiFoundationSelfTest(customRoot?: string): AiSelfTestStage[] {
  const inv = inspectAiModels({ includeSha256: false, customRoot });
  const results: AiSelfTestStage[] = [];

  // 1. PDF engine check
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pdfPkg = require.resolve('pdfjs-dist/package.json');
    results.push({
      component: 'pdf',
      ok: Boolean(pdfPkg),
      stage: 'pdfjs-dist resolved',
      detail: 'Digital PDF text extraction library is installed and ready.'
    });
  } catch {
    results.push({
      component: 'pdf',
      ok: false,
      stage: 'pdfjs-dist missing',
      detail: 'Could not locate pdfjs-dist package.',
      fixHint: 'Run "npm install" to restore pdfjs-dist.'
    });
  }

  // 2. OCR language pack check
  const eng = inv.models.find((m) => m.id === 'tess_eng');
  if (eng?.installed) {
    results.push({
      component: 'ocr',
      ok: true,
      stage: 'OCR traineddata found',
      detail: `English OCR model ready (${Math.round(eng.sizeBytes / 1024)} KB) at ${eng.resolvedPath}`
    });
  } else {
    results.push({
      component: 'ocr',
      ok: false,
      stage: 'OCR language file missing',
      detail: `eng.traineddata not found in ${inv.ocrDir} or public/ocr/lang/.`,
      fixHint: 'Download eng.traineddata (plus hin/kan) into your Models -> ocr folder.'
    });
  }

  // 3. Whisper binary + model check
  const cli = inv.models.find((m) => m.id === 'whisper_cli');
  const anyModel = inv.models.find((m) => m.category === 'whisper' && m.id !== 'whisper_cli' && m.installed);
  if (cli?.installed && anyModel) {
    results.push({
      component: 'whisper',
      ok: true,
      stage: 'Whisper binary & model ready',
      detail: `Found ${cli.fileName} and ${anyModel.fileName} (${Math.round(anyModel.sizeBytes / (1024 * 1024))} MB).`
    });
  } else {
    const missing = [!cli?.installed ? 'whisper-cli.exe' : null, !anyModel ? 'ggml-small-q5_1.bin' : null]
      .filter(Boolean)
      .join(' and ');
    results.push({
      component: 'whisper',
      ok: false,
      stage: 'Whisper assets missing',
      detail: `Missing ${missing} in ${inv.whisperDir}.`,
      fixHint: 'Place whisper-cli.exe and ggml-small-q5_1.bin (or ggml-large-v3-turbo-q5_0.bin) in Models -> whisper.'
    });
  }

  return results;
}
