import { describe, expect, it, vi } from 'vitest';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const req = createRequire(import.meta.url);
const { createIsAppOrigin, registerMediaPermissions } = req('../../electron/mediaPermissions.cjs');

const root = path.resolve('/app/LekhaPro');
const indexUrl = pathToFileURL(path.join(root, 'dist', 'index.html')).href;
const isApp = createIsAppOrigin({ appRoots: [root], devUrl: 'http://localhost:3000', isPackaged: false });

describe('isAppOrigin', () => {
  it('accepts the app page and the dev server', () => {
    expect(isApp(indexUrl)).toBe(true);
    expect(isApp('http://localhost:3000/#/voice')).toBe(true);
  });
  it('rejects other files, other sites, junk', () => {
    expect(isApp(pathToFileURL(path.resolve('/other/place/x.html')).href)).toBe(false);
    expect(isApp('https://example.com/')).toBe(false);
    expect(isApp('http://localhost:4000/')).toBe(false);
    expect(isApp('not a url')).toBe(false);
    expect(isApp('')).toBe(false);
  });
  it('packaged app does not trust the dev server', () => {
    const packaged = createIsAppOrigin({ appRoots: [root], devUrl: 'http://localhost:3000', isPackaged: true });
    expect(packaged('http://localhost:3000/')).toBe(false);
    expect(packaged(indexUrl)).toBe(true);
  });
});

describe('registerMediaPermissions', () => {
  function setup() {
    let request: (...a: any[]) => void = () => undefined;
    let check: (...a: any[]) => boolean = () => false;
    const ses = {
      setPermissionRequestHandler: (h: any) => { request = h; },
      setPermissionCheckHandler: (h: any) => { check = h; },
    };
    registerMediaPermissions(ses, isApp, { warn: vi.fn() });
    const ask = (permission: string, url: string, details: any = {}) => {
      const cb = vi.fn();
      request({ getURL: () => url }, permission, cb, details);
      return cb.mock.calls[0][0];
    };
    return { ask, check: (permission: string, url: string, details: any = {}) => check({ getURL: () => url }, permission, 'file:///', details) };
  }
  it('allows the microphone for the app page only', () => {
    const { ask, check } = setup();
    expect(ask('media', indexUrl, { mediaTypes: ['audio'] })).toBe(true);
    expect(check('media', indexUrl, { mediaType: 'audio' })).toBe(true);
    expect(ask('media', 'https://example.com/', { mediaTypes: ['audio'] })).toBe(false);
  });
  it('denies camera and every other permission', () => {
    const { ask, check } = setup();
    expect(ask('media', indexUrl, { mediaTypes: ['video'] })).toBe(false);
    expect(ask('media', indexUrl, { mediaTypes: ['audio', 'video'] })).toBe(false);
    expect(ask('geolocation', indexUrl)).toBe(false);
    expect(ask('notifications', indexUrl)).toBe(false);
    expect(check('clipboard-read', indexUrl)).toBe(false);
  });
});
