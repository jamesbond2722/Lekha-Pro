const ALLOWED_EXTERNAL_HOSTS = new Set([
  'gst.gov.in',
  'www.gst.gov.in',
  'services.gst.gov.in',
  'einvoice1.gst.gov.in',
  'ewaybillgst.gov.in',
  'cbic-gst.gov.in',
  'incometax.gov.in',
  'www.incometax.gov.in',
  'eportal.incometax.gov.in',
]);

function isAllowedExternalUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (/^mailto:/i.test(trimmed)) return true;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  return ALLOWED_EXTERNAL_HOSTS.has(parsed.hostname.toLowerCase());
}

/**
 * Wraps ipcMain.handle so every IPC handler verifies event.senderFrame.url
 * belongs to the application's own origin before running.
 */
function installIpcSenderGuard(ipcMain, isAppOrigin, log) {
  if (!ipcMain || typeof ipcMain.handle !== 'function' || ipcMain.__lekhaGuarded) {
    return;
  }
  const originalHandle = ipcMain.handle.bind(ipcMain);
  ipcMain.handle = (channel, listener) => {
    return originalHandle(channel, async (event, ...args) => {
      const frameUrl =
        (event && event.senderFrame && event.senderFrame.url) ||
        (event && event.sender && typeof event.sender.getURL === 'function' ? event.sender.getURL() : '');
      if (frameUrl && !isAppOrigin(frameUrl)) {
        log?.warn(`[ipcGuard] Rejected IPC "${channel}" from untrusted frame:`, frameUrl);
        throw new Error(`Unauthorized IPC origin for channel "${channel}".`);
      }
      return listener(event, ...args);
    });
  };
  ipcMain.__lekhaGuarded = true;
}

module.exports = {
  ALLOWED_EXTERNAL_HOSTS,
  isAllowedExternalUrl,
  installIpcSenderGuard,
};
