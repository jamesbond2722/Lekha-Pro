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
export function getAssetPath(subfolder: 'templates' | 'migrations'): string {
  const isPackaged = electronApp ? electronApp.isPackaged : false;

  if (isPackaged && process.resourcesPath) {
    const resourceDir = path.join(process.resourcesPath, subfolder);
    if (fs.existsSync(resourceDir)) return resourceDir;
  }

  const appPath = electronApp ? electronApp.getAppPath() : process.cwd();
  const candidates = [
    path.join(__dirname, subfolder),
    path.join(__dirname, '..', subfolder),
    path.join(__dirname, '..', 'electron', subfolder),
    path.join(appPath, 'electron', subfolder),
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
