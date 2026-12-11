#!/usr/bin/env node
/**
 * Headless smoke test for LekhaPro.
 * Run `npm run smoke` (dev bundle) or `npm run smoke:packaged` (release/win-unpacked).
 */
import { spawn } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packagedMode = process.argv.includes('--packaged');

const unpackedExe = path.join(root, 'release', 'win-unpacked', 'LekhaPro.exe');
const devElectronBinary = path.join(
  root,
  'node_modules',
  'electron',
  'dist',
  process.platform === 'win32' ? 'electron.exe' : 'electron'
);

const executable = packagedMode ? unpackedExe : devElectronBinary;
const args = packagedMode ? [] : [path.join(root, 'dist-electron', 'main.cjs')];
const resultFile = path.join(os.tmpdir(), `lekhapro-smoke-${Date.now()}.json`);

if (!fs.existsSync(executable)) {
  console.error(
    packagedMode
      ? `Packaged executable not found at ${unpackedExe}. Run "npm run dist" first.`
      : `Electron binary not found at ${devElectronBinary}. Run "npm install" first.`
  );
  process.exit(1);
}

const env = { ...process.env, LEKHA_SMOKE: '1', LEKHA_SMOKE_OUT: resultFile };
delete env.ELECTRON_RUN_AS_NODE;

const child = spawn(executable, args, { cwd: root, stdio: 'inherit', env });

child.on('error', (err) => {
  console.error('Could not start LekhaPro for smoke test:', err.message);
  process.exit(1);
});

child.on('exit', (code) => {
  let payload = null;
  try {
    if (fs.existsSync(resultFile)) payload = JSON.parse(fs.readFileSync(resultFile, 'utf8'));
  } catch (err) {
    console.error('Could not read smoke result file:', err.message);
  }

  if (payload) {
    for (const step of payload.steps || []) {
      console.log(`${step.ok ? 'OK  ' : 'FAIL'} ${step.name}: ${step.detail}`);
    }
    if (payload.error) console.log('ERROR:', payload.error);
  }

  try {
    if (fs.existsSync(resultFile)) fs.unlinkSync(resultFile);
  } catch (unlinkErr) {
    console.warn('Could not delete temp smoke result file:', unlinkErr.message);
  }

  if (!payload || !payload.ok || code !== 0) {
    console.error(`SMOKE FAILED (exit ${code}).`);
    process.exit(1);
  }

  console.log('SMOKE OK');
  process.exit(0);
});
