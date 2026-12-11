const path = require('path');
const { fileURLToPath } = require('url');
const { APP_ORIGIN } = require('./appProtocol.cjs');

function createIsAppOrigin({ appRoots, devUrl, isPackaged }) {
  const roots = (appRoots || []).filter(Boolean).map((r) => path.resolve(r).toLowerCase());
  let devOrigin = null;
  if (!isPackaged && devUrl) {
    try {
      devOrigin = new URL(devUrl).origin;
    } catch (err) {
      console.warn('mediaPermissions: DEV_URL is not a valid address:', err && err.message);
    }
  }
  return function isAppOrigin(rawUrl) {
    if (typeof rawUrl !== 'string' || !rawUrl) return false;
    let u;
    try {
      u = new URL(rawUrl);
    } catch {
      return false;
    }
    const appParsed = new URL(APP_ORIGIN);
    if (u.protocol === appParsed.protocol && u.hostname.toLowerCase() === appParsed.hostname.toLowerCase()) {
      return true;
    }
    if (u.protocol === 'file:') {
      let p;
      try {
        p = path.resolve(fileURLToPath(u)).toLowerCase();
      } catch {
        return false;
      }
      return roots.some((r) => p === r || p.startsWith(r + path.sep));
    }
    return devOrigin !== null && u.origin === devOrigin;
  };
}

function isMicOnly(details) {
  const types = details && (details.mediaTypes || (details.mediaType ? [details.mediaType] : null));
  if (!types) return true;
  return types.length > 0 && types.every((t) => t === 'audio');
}

function registerMediaPermissions(ses, isAppOrigin, log) {
  ses.setPermissionRequestHandler((wc, permission, callback, details) => {
    const url = (details && details.requestingUrl) || (wc && wc.getURL && wc.getURL()) || '';
    const ok = permission === 'media' && isMicOnly(details) && isAppOrigin(url);
    if (!ok && log) log.warn('Permission denied:', permission, url);
    callback(ok);
  });
  ses.setPermissionCheckHandler((wc, permission, requestingOrigin, details) => {
    const url = (details && details.requestingUrl) || (wc && wc.getURL && wc.getURL()) || requestingOrigin || '';
    return permission === 'media' && isMicOnly(details) && isAppOrigin(url);
  });
}

module.exports = { createIsAppOrigin, registerMediaPermissions, isMicOnly };
