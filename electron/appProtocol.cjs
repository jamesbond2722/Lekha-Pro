const fs = require('fs');
const path = require('path');

const APP_SCHEME = 'app';
const APP_HOST = 'lekhapro';
const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.cjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.traineddata': 'application/octet-stream',
};

function registerAppSchemePrivileges(protocol) {
  if (!protocol || typeof protocol.registerSchemesAsPrivileged !== 'function') return;
  protocol.registerSchemesAsPrivileged([
    {
      scheme: APP_SCHEME,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
        stream: true,
      },
    },
  ]);
}

/**
 * Resolves an app://lekhapro/... URL safely inside distDir.
 * Returns null on path traversal, wrong host, or null bytes.
 */
function resolveAppProtocolPath(distDir, rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl || rawUrl.includes('\0')) return null;
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== `${APP_SCHEME}:` || parsed.hostname.toLowerCase() !== APP_HOST) {
    return null;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(parsed.pathname || '/');
  } catch {
    return null;
  }
  if (decodedPath.includes('\0')) return null;

  const cleanRel = decodedPath.replace(/^\/+/, '') || 'index.html';
  const rootResolved = path.resolve(distDir);
  const candidate = path.resolve(rootResolved, cleanRel);

  const rootWithSep = rootResolved.endsWith(path.sep) ? rootResolved : rootResolved + path.sep;
  if (candidate !== rootResolved && !candidate.startsWith(rootWithSep)) {
    return null;
  }
  return candidate;
}

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] || 'application/octet-stream';
}

function registerAppProtocolHandler(protocol, distDir, log) {
  if (!protocol || typeof protocol.handle !== 'function') return false;
  const rootResolved = path.resolve(distDir);

  protocol.handle(APP_SCHEME, async (request) => {
    const resolved = resolveAppProtocolPath(rootResolved, request.url);
    if (!resolved) {
      log?.warn('[appProtocol] Blocked invalid or traversal URL:', request.url);
      return new Response('Forbidden', { status: 403 });
    }

    let target = resolved;
    if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      const indexFile = path.join(rootResolved, 'index.html');
      if (!path.extname(target) && fs.existsSync(indexFile)) {
        target = indexFile;
      } else {
        return new Response('Not Found', { status: 404 });
      }
    }

    try {
      const data = await fs.promises.readFile(target);
      return new Response(data, {
        status: 200,
        headers: {
          'Content-Type': getMimeType(target),
          'X-Content-Type-Options': 'nosniff',
        },
      });
    } catch (err) {
      log?.error('[appProtocol] Failed reading asset:', target, err?.message || err);
      return new Response('Internal Error', { status: 500 });
    }
  });

  return true;
}

module.exports = {
  APP_SCHEME,
  APP_HOST,
  APP_ORIGIN,
  registerAppSchemePrivileges,
  resolveAppProtocolPath,
  registerAppProtocolHandler,
  getMimeType,
};
