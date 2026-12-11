// Runs the Windows built-in OCR (resources/ocr/windows-ocr.ps1) for the scan screen.
// The picture comes from the app window as PNG bytes; nothing leaves this computer.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const MAX_PNG_BYTES = 25 * 1024 * 1024;
const TIMEOUT_MS = 30 * 1000;
const MAX_OUTPUT_CHARS = 8 * 1024 * 1024;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Checks what the window sent. Returns { ok: true, buffer } or { ok: false, message }. */
function validatePngArgs(payload) {
  const raw = payload && payload.bytes;
  let buffer = null;
  if (raw instanceof ArrayBuffer) buffer = Buffer.from(raw);
  else if (ArrayBuffer.isView(raw)) buffer = Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength);
  if (!buffer) return { ok: false, message: 'No picture was given to the Windows text reader.' };
  if (buffer.length < 24 || buffer.length > MAX_PNG_BYTES) {
    return { ok: false, message: 'The picture is empty or larger than 25 MB.' };
  }
  if (!PNG_SIGNATURE.every((v, i) => buffer[i] === v)) {
    return { ok: false, message: 'The picture is not a PNG file.' };
  }
  return { ok: true, buffer };
}

/** Where the script lives: next to the app files when installed, in the project folder when developing. */
function resolveScriptPath() {
  const { app } = require('electron');
  const base = app && app.isPackaged ? process.resourcesPath : path.join(__dirname, '..', 'resources');
  return path.join(base, 'ocr', 'windows-ocr.ps1');
}

function failure(code, message) {
  return { ok: false, code, message };
}

/** Runs the script on one PNG. Always resolves: { ok: true, output } or { ok: false, code, message }. */
async function runWindowsOcr(payload, log) {
  if (process.platform !== 'win32') {
    return failure('NOT_WINDOWS', 'The Windows text reader only works on Windows.');
  }
  const checked = validatePngArgs(payload);
  if (!checked.ok) return failure('BAD_INPUT', checked.message);

  const script = resolveScriptPath();
  if (!fs.existsSync(script)) {
    if (log && log.error) log.error('windows-ocr.ps1 not found at', script);
    return failure('SCRIPT_MISSING', 'The Windows text reader file is missing from this installation.');
  }

  let tempDir = null;
  try {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekha-ocr-'));
    const imagePath = path.join(tempDir, 'page.png');
    fs.writeFileSync(imagePath, checked.buffer);
    return await new Promise((resolve) => {
      const child = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, '-ImagePath', imagePath],
        { windowsHide: true },
      );
      const chunks = [];
      let size = 0;
      let stderr = '';
      let finished = false;
      const done = (result) => { if (!finished) { finished = true; clearTimeout(timer); resolve(result); } };
      const timer = setTimeout(() => {
        child.kill();
        done(failure('TIMEOUT', 'The Windows text reader took longer than 30 seconds.'));
      }, TIMEOUT_MS);
      child.stdout.on('data', (d) => {
        size += d.length;
        if (size > MAX_OUTPUT_CHARS) { child.kill(); done(failure('OUTPUT_TOO_LARGE', 'The Windows text reader gave too much output.')); return; }
        chunks.push(d);
      });
      child.stderr.on('data', (d) => { if (stderr.length < 2000) stderr += d.toString('utf8'); });
      child.on('error', (err) => done(failure('POWERSHELL_MISSING', `PowerShell could not be started (${err.message}).`)));
      child.on('close', (code) => {
        if (code !== 0) {
          if (log && log.warn) log.warn('windows-ocr exited with', code, stderr);
          done(failure('POWERSHELL_FAILED', `The Windows text reader stopped unexpectedly (code ${code}).`));
          return;
        }
        done({ ok: true, output: Buffer.concat(chunks).toString('utf8') });
      });
    });
  } catch (err) {
    if (log && log.error) log.error('windows ocr failed', err);
    return failure('POWERSHELL_FAILED', `The Windows text reader could not run (${err && err.message ? err.message : err}).`);
  } finally {
    if (tempDir) {
      try {
        fs.rmSync(tempDir, { recursive: true, force: true });
      } catch (err) {
        if (log && log.warn) log.warn('could not delete temp OCR folder', tempDir, err);
      }
    }
  }
}

function registerWindowsOcrIpc(ipcMain, getLog) {
  ipcMain.handle('ocr:windows', (_event, payload) => runWindowsOcr(payload, typeof getLog === 'function' ? getLog() : null));
}

module.exports = { registerWindowsOcrIpc, runWindowsOcr, validatePngArgs, resolveScriptPath };
