import * as fs from 'node:fs';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';

function findRceditX64() {
  const localAppData = process.env.LOCALAPPDATA;
  if (!localAppData) return null;
  const cacheDir = path.join(localAppData, 'electron-builder', 'Cache', 'winCodeSign');
  if (!fs.existsSync(cacheDir)) return null;

  for (const entry of fs.readdirSync(cacheDir)) {
    const candidate = path.join(cacheDir, entry, 'rcedit-x64.exe');
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

/**
 * Stamps build/icon.ico and metadata into the packed Windows LekhaPro.exe
 * without requiring Developer Mode symlink extraction from winCodeSign.
 */
export default async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;

  const rcedit = findRceditX64();
  if (!rcedit) {
    console.warn('[afterPack] rcedit-x64.exe not found in electron-builder cache; skipping exe icon stamp.');
    return;
  }

  const exeName = `${context.packager.appInfo.productFilename}.exe`;
  const exePath = path.join(context.appOutDir, exeName);
  const icoPath = path.join(context.packager.projectDir, 'build', 'icon.ico');
  if (!fs.existsSync(exePath) || !fs.existsSync(icoPath)) return;

  execFileSync(rcedit, [
    exePath,
    '--set-icon',
    icoPath,
    '--set-version-string',
    'ProductName',
    'LekhaPro',
    '--set-version-string',
    'FileDescription',
    'LekhaPro Offline Accounting & GST'
  ]);
  console.log(`[afterPack] Stamped icon (${icoPath}) into ${exePath}`);
}
