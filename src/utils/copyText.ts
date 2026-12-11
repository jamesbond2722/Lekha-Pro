/**
 * LekhaPro: Single Shared Clipboard Copy Utility (Phase P1 / Rule R1)
 * Order: Electron main-process IPC -> navigator.clipboard -> hidden textarea fallback.
 * Never throws; always returns { ok, error }.
 */

export interface CopyTextResult {
  ok: boolean;
  error?: string;
}

interface LekhaClipboardBridge {
  lekha?: {
    copyText?: (text: string) => Promise<{ ok?: boolean; error?: string } | boolean>;
  };
}

export async function copyText(rawText: string): Promise<CopyTextResult> {
  const text = typeof rawText === 'string' ? rawText : String(rawText ?? '');
  if (typeof window === 'undefined') {
    return { ok: false, error: 'Clipboard is unavailable outside the browser window.' };
  }

  // 1. Electron main-process clipboard (bypasses renderer permission denials)
  const ipcCopy = (window as unknown as LekhaClipboardBridge).lekha?.copyText;
  if (typeof ipcCopy === 'function') {
    try {
      const res = await ipcCopy(text);
      if (res === true || (res && typeof res === 'object' && res.ok !== false)) {
        return { ok: true };
      }
    } catch {
      // fall through to browser fallbacks
    }
  }

  // 2. Async Clipboard API
  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return { ok: true };
    } catch {
      // fall through to textarea fallback
    }
  }

  // 3. Hidden textarea + execCommand('copy')
  if (typeof document !== 'undefined' && document.body) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    try {
      ta.focus();
      ta.select();
      const succeeded = typeof document.execCommand === 'function' && document.execCommand('copy');
      if (succeeded) {
        return { ok: true };
      }
    } catch {
      // handled below
    } finally {
      document.body.removeChild(ta);
    }
  }

  return { ok: false, error: 'Could not copy — press Ctrl+C' };
}
