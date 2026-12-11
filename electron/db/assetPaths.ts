import * as path from 'path';
import * as fs from 'fs';

let electronApp: any = null;
try {
  electronApp = require('electron').app;
} catch {
  // Pure Node / Vitest environment
}

/**
 * Resolves directory paths for templates and migrations safely across
 * development, bundled dist-electron, and packaged production builds.
 */
export function getAssetPath(subfolder: 'templates' | 'migrations' | 'defs'): string {
  const isPackaged = electronApp ? electronApp.isPackaged : false;

  const resPath = (process as any).resourcesPath as string | undefined;
  if (isPackaged && resPath) {
    const resourceDir = path.join(resPath, subfolder);
    if (fs.existsSync(resourceDir)) return resourceDir;
  }

  const appPath = electronApp ? electronApp.getAppPath() : process.cwd();
  const candidates = [
    path.join(__dirname, subfolder),
    path.join(__dirname, '..', subfolder),
    path.join(__dirname, '..', 'electron', subfolder),
    path.join(appPath, 'electron', subfolder),
    ...(subfolder === 'defs'
      ? [
          path.join(__dirname, '..', 'electron', 'engine', 'reports', 'defs'),
          path.join(appPath, 'electron', 'engine', 'reports', 'defs'),
          path.join(process.cwd(), 'electron', 'engine', 'reports', 'defs')
        ]
      : []),
    path.join(appPath, 'dist-electron', subfolder),
    path.join(process.cwd(), 'electron', subfolder),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return path.join(appPath, 'electron', subfolder);
}

/**
 * Phase P9: Single resolver for offline AI models.
 * Stored in %APPDATA%/LekhaPro/models/{ocr,whisper} so the installer stays small.
 */
export function getModelsRootDir(): string {
  if (process.env.LEKHA_MODELS_DIR) {
    return path.resolve(process.env.LEKHA_MODELS_DIR);
  }
  try {
    if (electronApp) {
      return path.join(electronApp.getPath('userData'), 'models');
    }
  } catch {
    // Pure Node / Vitest fallback
  }
  const appData = process.env.APPDATA || process.env.LEKHA_USER_DATA || process.cwd();
  return path.join(appData, 'LekhaPro', 'models');
}

export function getModelSubdir(kind: 'ocr' | 'whisper'): string {
  return path.join(getModelsRootDir(), kind);
}
