#!/usr/bin/env node
/**
 * Runs the Electron app in headless smoke mode (KILO_MASTER_PROMPT task A3).
 *
 * It opens a temporary company file in the temp folder, applies migrations,
 * runs a query, prints SMOKE OK and exits 0. Any failure prints the reason and
 * exits 1, so an installer check can rely on it.
 *
 * On Windows the Electron GUI process does not print to the parent console, so
 * the result is written to a file and echoed here instead.
 *
 * Run: npm run smoke
 */

import { spawn } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const electronBinary = path.join(
  root,
  'node_modules',
  'electron',
  'dist',
  process.platform === 'win32' ? 'electron.exe' : 'electron'
);
const resultFile = path.join(os.tmpdir(), `lekhapro-smoke-${Date.now()}.json`);

if (!fs.existsSync(electronBinary)) {
  console.error(
    `Electron is not installed at ${electronBinary}.\n` +
      'Run "npm install" first (it runs electron-builder install-app-deps for the native SQLite module).'
  );
  process.exit(1);
}

const env = { ...process.env, LEKHA_SMOKE: '1', LEKHA_SMOKE_OUT: resultFile };
// The harness may run with this set, which turns Electron into plain Node.
delete env.ELECTRON_RUN_AS_NODE;

const child = spawn(electronBinary, [path.join(root, 'dist-electron', 'main.cjs')], {
  cwd: root,
  stdio: 'inherit',
  env
});

child.on('error', (err) => {
  console.error('Could not start Electron for the smoke test:', err.message);
  process.exit(1);
});

child.on('exit', (code) => {
  let payload = null;
  try {
    if (fs.existsSync(resultFile)) payload = JSON.parse(fs.readFileSync(resultFile, 'utf8'));
  } catch (err) {
    console.error('Could not read the smoke result file:', err.message);
  }

  if (payload) {
    for (const step of payload.steps || []) {
      console.log(`${step.ok ? 'OK  ' : 'FAIL'} ${step.name}: ${step.detail}`);
    }
    if (payload.error) console.log('ERROR:', payload.error);
  }

  try {
    if (fs.existsSync(resultFile)) fs.unlinkSync(resultFile);
  } catch {
    // ignore
  }

  if (!payload) {
    console.error(
      `SMOKE FAILED: Electron exited with code ${code} before writing a result.\n` +
        'This usually means the native SQLite module (better-sqlite3) was not rebuilt for Electron.\n' +
        'Run "npx electron-builder install-app-deps" (needs internet or Visual Studio Build Tools).'
    );
    process.exit(1);
  }

  if (payload.ok && code === 0) {
    console.log('SMOKE OK');
    process.exit(0);
  }

  console.error('SMOKE FAILED');
  process.exit(1);
});
