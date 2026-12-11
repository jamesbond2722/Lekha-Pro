import type { Word } from '../../../scan-engine/src/core/types';

export type WindowsOcrErrorCode =
  | 'NOT_WINDOWS' | 'NO_BRIDGE' | 'NO_LANGUAGE' | 'API_MISSING' | 'SCRIPT_MISSING' | 'POWERSHELL_MISSING'
  | 'POWERSHELL_FAILED' | 'TIMEOUT' | 'IMAGE_FAILED' | 'IMAGE_TOO_LARGE' | 'OCR_FAILED'
  | 'BAD_INPUT' | 'BAD_OUTPUT' | 'OUTPUT_TOO_LARGE';

export type WindowsOcrOutcome =
  | { ok: true; words: Word[]; language?: string }
  | { ok: false; code: WindowsOcrErrorCode | string; message: string };

/** Problems that will not go away until the computer is changed: do not try again for every file. */
export const WINDOWS_OCR_PERMANENT_CODES = ['NOT_WINDOWS', 'NO_BRIDGE', 'NO_LANGUAGE', 'API_MISSING', 'SCRIPT_MISSING', 'POWERSHELL_MISSING'];

export const NO_LANGUAGE_NOTICE =
  'Windows has no text-reading language installed (Windows Settings > Time & language > Language & region). The built-in Tesseract reader was used instead.';

const bad = (code: string, message: string): WindowsOcrOutcome => ({ ok: false, code, message });
const whole = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : NaN);

/** Reads what windows-ocr.ps1 printed (one JSON object per line) into words, or a plain error. */
export function parseWindowsOcrOutput(text: string): WindowsOcrOutcome {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return bad('BAD_OUTPUT', 'The Windows text reader gave no answer.');
  const words: Word[] = [];
  let language: string | undefined;
  let ended = false;
  for (const line of lines) {
    let obj: any;
    try {
      obj = JSON.parse(line);
    } catch {
      return bad('BAD_OUTPUT', 'The Windows text reader gave an answer that could not be understood.');
    }
    if (obj?.type === 'error') return bad(String(obj.code || 'OCR_FAILED'), String(obj.message || 'Windows could not read the text.'));
    if (obj?.type === 'meta') { language = typeof obj.language === 'string' ? obj.language : undefined; continue; }
    if (obj?.type === 'end') { ended = true; continue; }
    if (obj?.type !== 'word') continue;
    const text = typeof obj.text === 'string' ? obj.text.trim() : '';
    const [x, y, w, h] = [whole(obj.x), whole(obj.y), whole(obj.w), whole(obj.h)];
    if (!text || [x, y, w, h].some(Number.isNaN)) continue;
    words.push({ text, x, y, w: Math.max(0, w), h: Math.max(0, h) });
  }
  if (!ended) return bad('BAD_OUTPUT', 'The Windows text reader stopped before it finished.');
  return { ok: true, words, language };
}

/** Sends one PNG to Windows OCR through the app bridge (window.lekhaOcr). Never throws. */
export async function recognizeWithWindows(png: Uint8Array): Promise<WindowsOcrOutcome> {
  const bridge = (globalThis as any).window?.lekhaOcr ?? (globalThis as any).lekhaOcr;
  if (!bridge || typeof bridge.windows !== 'function') {
    return bad('NO_BRIDGE', 'The Windows text reader is only available in the installed app.');
  }
  let reply: any;
  try {
    reply = await bridge.windows(png);
  } catch (e: any) {
    return bad('POWERSHELL_FAILED', `The Windows text reader could not be reached (${e?.message || 'unknown reason'}).`);
  }
  if (!reply || reply.ok !== true) return bad(String(reply?.code || 'POWERSHELL_FAILED'), String(reply?.message || 'The Windows text reader failed.'));
  return parseWindowsOcrOutput(String(reply.output ?? ''));
}
