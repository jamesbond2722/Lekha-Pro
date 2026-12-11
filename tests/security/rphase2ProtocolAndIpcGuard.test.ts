import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);
const { resolveAppProtocolPath } = require('../../electron/appProtocol.cjs');
const { isAllowedExternalUrl, installIpcSenderGuard } = require('../../electron/ipcGuard.cjs');
const { createIsAppOrigin } = require('../../electron/mediaPermissions.cjs');

describe('R-Phase 2: app:// protocol path-traversal guard', () => {
  const distDir = path.resolve('/app/dist');

  it('resolves valid app://lekhapro assets inside dist/', () => {
    expect(resolveAppProtocolPath(distDir, 'app://lekhapro/')).toBe(path.join(distDir, 'index.html'));
    expect(resolveAppProtocolPath(distDir, 'app://lekhapro/ocr/worker.min.js')).toBe(
      path.join(distDir, 'ocr', 'worker.min.js')
    );
  });

  it('rejects directory traversal, wrong host, and null bytes', () => {
    expect(resolveAppProtocolPath(distDir, 'app://lekhapro/../../Windows/win.ini')).toBeNull();
    expect(resolveAppProtocolPath(distDir, 'app://lekhapro/%2e%2e/secret.txt')).toBeNull();
    expect(resolveAppProtocolPath(distDir, 'app://evil.com/index.html')).toBeNull();
    expect(resolveAppProtocolPath(distDir, 'app://lekhapro/index.html%00.png')).toBeNull();
  });
});

describe('R-Phase 2: External URL allow-list & IPC sender guard', () => {
  it('allows only approved HTTPS statutory portals and mailto links', () => {
    expect(isAllowedExternalUrl('https://www.gst.gov.in/returns/dashboard')).toBe(true);
    expect(isAllowedExternalUrl('https://einvoice1.gst.gov.in/')).toBe(true);
    expect(isAllowedExternalUrl('mailto:demo@example.com')).toBe(true);

    expect(isAllowedExternalUrl('http://www.gst.gov.in/')).toBe(false);
    expect(isAllowedExternalUrl('https://evil.example.com/phish')).toBe(false);
    expect(isAllowedExternalUrl('file:///C:/Windows/System32/cmd.exe')).toBe(false);
    expect(isAllowedExternalUrl('javascript:alert(1)')).toBe(false);
  });

  it('recognizes app://lekhapro as a trusted origin and blocks untrusted IPC frames', async () => {
    const isAppOrigin = createIsAppOrigin({
      appRoots: [path.resolve('/app')],
      devUrl: 'http://localhost:3000',
      isPackaged: true,
    });
    expect(isAppOrigin('app://lekhapro/index.html')).toBe(true);
    expect(isAppOrigin('https://evil.example.com/')).toBe(false);

    const handlers = new Map<string, (...args: any[]) => any>();
    const fakeIpcMain: any = {
      handle: (ch: string, fn: (...args: any[]) => any) => handlers.set(ch, fn),
    };
    installIpcSenderGuard(fakeIpcMain, isAppOrigin, { warn: vi.fn() });
    fakeIpcMain.handle('db:query', () => ({ ok: true }));

    const wrapped = handlers.get('db:query')!;
    await expect(wrapped({ senderFrame: { url: 'app://lekhapro/index.html' } })).resolves.toEqual({ ok: true });
    await expect(wrapped({ senderFrame: { url: 'https://evil.example.com/' } })).rejects.toThrow(/Unauthorized IPC origin/);
  });
});
