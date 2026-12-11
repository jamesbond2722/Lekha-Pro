const { app, BrowserWindow, ipcMain, Menu, dialog, session, protocol, clipboard, shell } = require('electron');
const { APP_ORIGIN, registerAppSchemePrivileges, registerAppProtocolHandler } = require('./appProtocol.cjs');
const { createIsAppOrigin, registerMediaPermissions } = require('./mediaPermissions.cjs');
const { installIpcSenderGuard } = require('./ipcGuard.cjs');
const { installCrashReporter, attachRendererCrashWatcher } = require('./crashReporter.cjs');

registerAppSchemePrivileges(protocol);
const path = require('path');
const fs = require('fs');
const { extractLekhaFileArg, setPendingCompanyFile } = require('./singleInstance');

let log = null;
let mainWindow = null;

if (process.env.LEKHA_USER_DATA) {
  fs.mkdirSync(process.env.LEKHA_USER_DATA, { recursive: true });
  app.setPath('userData', process.env.LEKHA_USER_DATA);
}

const initialCompanyFile = extractLekhaFileArg(process.argv.slice(1));
if (initialCompanyFile) setPendingCompanyFile(initialCompanyFile);

const isSmokeRun = process.env.LEKHA_SMOKE === '1';
const isIsolatedTestRun = Boolean(process.env.LEKHA_USER_DATA);
const gotSingleInstanceLock = isSmokeRun || isIsolatedTestRun ? true : app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
    const handedFile = extractLekhaFileArg(argv.slice(1));
    if (handedFile) {
      setPendingCompanyFile(handedFile);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('app:open-company-file', handedFile);
      }
    }
  });

  app.on('open-file', (event, filePath) => {
    event.preventDefault();
    const valid = extractLekhaFileArg([filePath]);
    if (valid) {
      setPendingCompanyFile(valid);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('app:open-company-file', valid);
      }
    }
  });
}

function setupLogging() {
  if (log) return;
  try {
    const electronLog = require('electron-log');
    const logDir = process.env.LEKHA_USER_DATA
      ? path.join(process.env.LEKHA_USER_DATA, 'logs')
      : path.join(app.getPath('documents'), 'LekhaPro', 'logs');
    fs.mkdirSync(logDir, { recursive: true });
    electronLog.transports.file.resolvePathFn = () => path.join(logDir, 'main.log');
    electronLog.transports.file.level = 'info';
    electronLog.transports.file.maxSize = 5 * 1024 * 1024;
    log = electronLog;
    log.info('LekhaPro starting', {
      version: app.getVersion(),
      electron: process.versions.electron,
      node: process.versions.node,
      platform: process.platform,
    });
  } catch (err) {
    console.error('Could not start file logging:', err);
    log = { info: console.log, warn: console.warn, error: console.error };
  }
}

setupLogging();
installCrashReporter(process, () => mainWindow, () => log);

const isAppOrigin = createIsAppOrigin({
  appRoots: [path.join(__dirname, '..'), __dirname, app.getAppPath()],
  devUrl: process.env.DEV_URL || 'http://localhost:3000',
  isPackaged: app.isPackaged,
});
installIpcSenderGuard(ipcMain, isAppOrigin, log);

let dbRegistrationError = null;
try {
  const { registerDbIpcHandlers } = require('./db/ipcHandlers');
  registerDbIpcHandlers();
  log?.info('database IPC handlers registered');
} catch (dbErr) {
  dbRegistrationError = dbErr?.message || String(dbErr);
  log?.error('Failed to register DB IPC handlers:', dbErr);
}

function runSelfCheck() {
  try {
    const { runStartupSelfCheck } = require('./systemCheck');
    const result = runStartupSelfCheck();
    for (const step of result.steps) {
      const line = `${step.ok ? 'OK  ' : 'FAIL'} ${step.name}: ${step.detail}`;
      if (step.ok) log?.info(line);
      else log?.error(line);
    }
    return result;
  } catch (err) {
    log?.error('Self-check crashed:', err);
    return { ok: false, steps: [{ name: 'self-check', ok: false, detail: err?.message || String(err) }], checkedAt: new Date().toISOString() };
  }
}

function resolveWindowIcon() {
  return [path.join(__dirname, 'icon.png'), path.join(__dirname, '../build/icon.png')].find((p) => fs.existsSync(p));
}

function createWindow() {
  const allowDevTools = !app.isPackaged || process.env.LEKHA_DEVTOOLS === '1';
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 980,
    minHeight: 600,
    title: 'LekhaPro - Double-Entry Accounting, Inventory & GST',
    icon: resolveWindowIcon(),
    backgroundColor: '#F3F5F8',
    show: false,
    frame: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: allowDevTools,
    },
  });

  Menu.setApplicationMenu(null);
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (!isAppOrigin(targetUrl)) {
      log?.warn('[main] Blocked unexpected navigation:', targetUrl);
      event.preventDefault();
    }
  });

  const devUrl = process.env.DEV_URL || 'http://localhost:3000';
  const candidateDistPaths = [
    path.join(__dirname, '../dist/index.html'),
    path.join(__dirname, 'dist/index.html'),
    path.join(app.getAppPath(), 'dist/index.html'),
  ];
  const finalDistPath = candidateDistPaths.find((p) => fs.existsSync(p)) || candidateDistPaths[0];

  if (process.env.NODE_ENV === 'development' || !fs.existsSync(finalDistPath)) {
    mainWindow.loadURL(devUrl).catch((err) => {
      log?.error('Dev server not reachable, falling back to built file:', err?.message);
      if (fs.existsSync(finalDistPath)) mainWindow.loadFile(finalDistPath);
      else dialog.showErrorBox('LekhaPro could not start', `Neither dev server nor built app found.
Expected: ${finalDistPath}`);
    });
  } else {
    mainWindow.loadURL(`${APP_ORIGIN}/index.html`).catch((err) => {
      log?.warn('app:// load failed, falling back to loadFile:', err?.message || err);
      mainWindow.loadFile(finalDistPath).catch((fileErr) => log?.error('Failed to load built app:', fileErr));
    });
  }

  attachRendererCrashWatcher(mainWindow, () => log);

  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize();
    mainWindow.show();
  });

  if (allowDevTools) {
    mainWindow.webContents.on('before-input-event', (event, input) => {
      if (input.control && input.shift && input.key.toLowerCase() === 'i') {
        mainWindow.webContents.toggleDevTools();
        event.preventDefault();
      }
    });
  }

  mainWindow.on('close', (event) => {
    if (mainWindow && !mainWindow.__allowClose && !mainWindow.webContents.isLoading()) {
      event.preventDefault();
      mainWindow.webContents.send('app:request-close');
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function runSmokeTest() {
  const fsOut = process.env.LEKHA_SMOKE_OUT;
  const write = (payload) => {
    if (!fsOut) return;
    try { fs.writeFileSync(fsOut, JSON.stringify(payload, null, 2), 'utf8'); } catch (err) { console.error(err); }
  };
  try {
    const { runStartupSelfCheck } = require('./systemCheck');
    const result = runStartupSelfCheck();
    write(result);
    console.log(result.ok ? 'SMOKE OK' : 'SMOKE FAILED');
    app.exit(result.ok ? 0 : 1);
  } catch (err) {
    const message = err?.message || String(err);
    write({ ok: false, error: message, steps: [] });
    app.exit(1);
  }
}

require('./windowIpc.cjs').registerWindowIpc(ipcMain, () => mainWindow);
require('./windowsOcr.cjs').registerWindowsOcrIpc(ipcMain, () => log);
require('./voiceIpc.cjs').registerVoiceIpc(ipcMain, () => log);

app.whenReady().then(() => {
  setupLogging();
  try {
    const distDir = [
      path.join(__dirname, '../dist'),
      path.join(__dirname, 'dist'),
      path.join(app.getAppPath(), 'dist'),
    ].find((p) => fs.existsSync(p)) || path.join(__dirname, '../dist');
    registerAppProtocolHandler(protocol, distDir, log);
  } catch (err) {
    log?.error('Could not register app:// protocol:', err);
  }

  try {
    const csp = [
      "default-src 'self' app:",
      "script-src 'self' app: 'wasm-unsafe-eval'",
      "worker-src 'self' app: blob:",
      "style-src 'self' app: 'unsafe-inline'",
      "img-src 'self' app: data: blob:",
      "font-src 'self' app: data:",
      "connect-src 'self' app: http://127.0.0.1:*",
      "media-src 'self' app: blob:",
    ].join('; ');
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: isAppOrigin(details.url)
          ? { ...details.responseHeaders, 'Content-Security-Policy': [csp] }
          : details.responseHeaders,
      });
    });
  } catch (err) {
    log?.error('Could not attach CSP header hook:', err);
  }

  try { registerMediaPermissions(session.defaultSession, isAppOrigin, log); } catch (err) { log?.error(err); }

  if (process.env.LEKHA_SMOKE === '1') { runSmokeTest(); return; }

  const selfCheck = runSelfCheck();
  if (dbRegistrationError) log?.error('DB registration error:', dbRegistrationError);

  ipcMain.handle('clipboard:writeText', (_event, text) => {
    try {
      clipboard.writeText(typeof text === 'string' ? text : String(text ?? ''));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : String(err) };
    }
  });
  ipcMain.handle('ai:inspectModels', (_event, opts) => {
    try {
      const { inspectAiModels } = require('./dist-electron/engine/ai/modelManager');
      return { success: true, data: inspectAiModels(opts || {}) };
    } catch (err) {
      return { success: false, error: err && err.message ? err.message : String(err) };
    }
  });
  ipcMain.handle('ai:runSelfTest', () => {
    try {
      const { runAiFoundationSelfTest } = require('./dist-electron/engine/ai/modelManager');
      return { success: true, data: runAiFoundationSelfTest() };
    } catch (err) {
      return { success: false, error: err && err.message ? err.message : String(err) };
    }
  });
  ipcMain.handle('ai:openModelsFolder', async () => {
    try {
      const fs = require('fs');
      const { getModelsRootDir, getModelSubdir } = require('./dist-electron/db/assetPaths');
      const root = getModelsRootDir();
      fs.mkdirSync(getModelSubdir('ocr'), { recursive: true });
      fs.mkdirSync(getModelSubdir('whisper'), { recursive: true });
      await shell.openPath(root);
      return { success: true, path: root };
    } catch (err) {
      return { success: false, error: err && err.message ? err.message : String(err) };
    }
  });
  ipcMain.handle('diagnostics:selfcheck', () => selfCheck);
  ipcMain.handle('diagnostics:logPath', () => {
    try { return path.join(app.getPath('documents'), 'LekhaPro', 'logs', 'main.log'); } catch { return null; }
  });

  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

let quitCleanupDone = false;
app.on('before-quit', (event) => {
  if (isSmokeRun || isIsolatedTestRun || quitCleanupDone) return;
  event.preventDefault();
  quitCleanupDone = true;
  Promise.resolve()
    .then(() => require('./db/companyManageHandlers').tryAutoBackupOnClose(app.getPath('userData')))
    .catch((err) => log?.warn('Auto-backup on close failed:', err?.message || err))
    .finally(() => {
      try { require('./engine/voice/whisperService').shutdownWhisperServer(); } catch { /* ignore */ }
      try { require('./db/dbManager').closeCompanyDatabase(); } catch { /* ignore */ }
      app.quit();
    });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
