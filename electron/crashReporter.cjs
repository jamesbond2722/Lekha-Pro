/**
 * electron/crashReporter.cjs
 * ---------------------------------------------------------------------------
 * Phase 1B Safety Net (F4.1 / F8.1):
 *   - Extracted from electron/main.cjs to keep main.cjs strictly < 300 lines.
 *   - Captures main-process uncaughtException, unhandledRejection, and
 *     renderer `render-process-gone` events.
 *   - Logs full diagnostics to Documents/LekhaPro/logs/main.log and pushes a
 *     sanitized `app:background-error` notification to the renderer so
 *     background failures never fail silently.
 * ---------------------------------------------------------------------------
 */

function toSafeBackgroundPayload(code, title, plainMessage, rawErr) {
  const detail =
    rawErr instanceof Error
      ? `${rawErr.name}: ${rawErr.message}`
      : typeof rawErr === 'string'
        ? rawErr
        : JSON.stringify(rawErr ?? 'Unknown error');
  return {
    code,
    title,
    plainMessage,
    detail: String(detail).slice(0, 400),
    occurredAt: new Date().toISOString(),
  };
}

function notifyRenderer(getMainWindow, getLog, payload) {
  try {
    const win = typeof getMainWindow === 'function' ? getMainWindow() : null;
    if (win && !win.isDestroyed() && win.webContents && !win.webContents.isLoading()) {
      win.webContents.send('app:background-error', payload);
    }
  } catch (sendErr) {
    const log = typeof getLog === 'function' ? getLog() : null;
    log?.warn?.('Could not forward background error to renderer:', sendErr?.message || sendErr);
  }
}

function installCrashReporter(proc, getMainWindow, getLog) {
  proc.on('uncaughtException', (err) => {
    const log = typeof getLog === 'function' ? getLog() : null;
    log?.error?.('Uncaught exception in main process:', err);
    console.error('Uncaught exception in main process:', err);
    notifyRenderer(
      getMainWindow,
      getLog,
      toSafeBackgroundPayload(
        'ERR_MAIN_UNCAUGHT',
        'Background task interrupted',
        'A background operation ran into an unexpected problem. Your saved accounting data is safe.',
        err,
      ),
    );
  });

  proc.on('unhandledRejection', (reason) => {
    const log = typeof getLog === 'function' ? getLog() : null;
    log?.error?.('Unhandled rejection in main process:', reason);
    notifyRenderer(
      getMainWindow,
      getLog,
      toSafeBackgroundPayload(
        'ERR_MAIN_PROMISE',
        'Background operation did not finish',
        'A background task could not complete. Check Help -> Fix a problem if this repeats.',
        reason,
      ),
    );
  });
}

function attachRendererCrashWatcher(win, getLog) {
  if (!win || !win.webContents) return;
  win.webContents.on('render-process-gone', (_event, details) => {
    const log = typeof getLog === 'function' ? getLog() : null;
    log?.error?.('Renderer process gone:', details);
  });
}

module.exports = {
  installCrashReporter,
  attachRendererCrashWatcher,
  toSafeBackgroundPayload,
};
