const { app } = require('electron');
const path = require('path');
const { checkWhisperReady, transcribePcm } = require('./engine/voice/whisperService');

const MAX_BYTES = 16000 * 2 * 25;

function getWhisperResourceDir() {
  if (app && app.isPackaged && process.resourcesPath) {
    return path.join(process.resourcesPath, 'whisper');
  }
  return path.join(__dirname, '..', 'resources', 'whisper');
}

function registerVoiceIpc(ipcMain, getLog) {
  ipcMain.handle('voice:ready', async (_event, params) => {
    try {
      const model = params && params.model === 'small' ? 'small' : 'base';
      return checkWhisperReady(getWhisperResourceDir(), model);
    } catch (err) {
      return { ok: false, reason: err && err.message ? err.message : String(err) };
    }
  });

  ipcMain.handle('voice:transcribe', async (_event, payload) => {
    try {
      if (!payload || !payload.pcmBytes) {
        return { success: false, error: 'Missing audio buffer.' };
      }
      const raw = payload.pcmBytes;
      const buf = Buffer.isBuffer(raw)
        ? raw
        : raw instanceof Uint8Array
          ? Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength)
          : Array.isArray(raw)
            ? Buffer.from(raw)
            : null;
      if (!buf || buf.byteLength === 0) {
        return { success: false, error: 'Empty audio recording.' };
      }
      if (buf.byteLength > MAX_BYTES) {
        return { success: false, error: 'Recording is longer than 25 seconds.' };
      }
      const language = payload.language === 'hi' || payload.language === 'auto' ? payload.language : 'en';
      const model = payload.model === 'small' ? 'small' : 'base';
      const hintWords = Array.isArray(payload.hintWords)
        ? payload.hintWords.filter((w) => typeof w === 'string').slice(0, 60)
        : [];

      const text = await transcribePcm(buf, {
        language,
        model,
        hintWords,
        resourceDir: getWhisperResourceDir(),
      });
      return { success: true, text };
    } catch (err) {
      const log = typeof getLog === 'function' ? getLog() : null;
      if (log && log.warn) log.warn('voice:transcribe failed:', err && err.message ? err.message : err);
      return { success: false, error: err && err.message ? err.message : String(err) };
    }
  });
}

module.exports = { registerVoiceIpc };
