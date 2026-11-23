const { app, BrowserWindow, ipcMain, Menu, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let log = null;
let mainWindow = null;

/** Documents/LekhaPro/logs/main.log - the file the owner is told to open. */
function setupLogging() {
  if (log) return;
  try {
    const electronLog = require('electron-log');
    const logDir = path.join(app.getPath('documents'), 'LekhaPro', 'logs');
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
      logFile: path.join(logDir, 'main.log')
    });
  } catch (err) {
    console.error('Could not start file logging:', err);
    log = { info: console.log, warn: console.warn, error: console.error };
  }
}

// Ensure logging starts immediately
setupLogging();

// Register SQLite Database IPC handlers
let dbRegistrationError = null;
try {
  const { registerDbIpcHandlers } = require('./db/ipcHandlers');
  registerDbIpcHandlers();
  if (log) log.info('database IPC handlers registered');
} catch (dbErr) {
  dbRegistrationError = dbErr?.message || String(dbErr);
  if (log) log.error('Failed to register DB IPC handlers:', dbErr);
  else console.error('Failed to register DB IPC handlers:', dbErr);
}

/** Runs once on startup; the result is logged and also exposed for diagnostics. */
function runSelfCheck() {
  try {
    const { runStartupSelfCheck } = require('./systemCheck');
    const result = runStartupSelfCheck();
    for (const step of result.steps) {
      const line = `${step.ok ? 'OK  ' : 'FAIL'} ${step.name}: ${step.detail}`;
      if (step.ok) log?.info(line);
      else log?.error(line);
    }
    if (result.ok) log?.info('database ready');
    else log?.error('database NOT ready - the app must show a red error screen');
    return result;
  } catch (err) {
    log?.error('Self-check crashed:', err);
    return { ok: false, steps: [{ name: 'self-check', ok: false, detail: err?.message || String(err) }], checkedAt: new Date().toISOString() };
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1120,
    minHeight: 700,
    title: 'LekhaPro - Double-Entry Accounting, Inventory & GST',
    backgroundColor: '#0A192F',
    show: false,
    frame: true, // Standard native Windows window with minimize, maximize, close buttons
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  // Remove default menu to look like high-performance Tally desktop software
  Menu.setApplicationMenu(null);

  // Check if dist/index.html exists, or if dev server is running
  const devUrl = process.env.DEV_URL || 'http://localhost:3000';
  const candidateDistPaths = [
    path.join(__dirname, '../dist/index.html'),
    path.join(__dirname, 'dist/index.html'),
    path.join(app.getAppPath(), 'dist/index.html')
  ];
  const finalDistPath = candidateDistPaths.find((p) => fs.existsSync(p)) || candidateDistPaths[0];

  if (process.env.NODE_ENV === 'development' || !fs.existsSync(finalDistPath)) {
    mainWindow.loadURL(devUrl).catch((err) => {
      log?.error('Dev server not reachable, falling back to built file:', err?.message);
      if (fs.existsSync(finalDistPath)) {
        mainWindow.loadFile(finalDistPath);
      } else {
        dialog.showErrorBox(
          'LekhaPro could not start',
          `Neither the development server nor the built app was found.\nExpected: ${finalDistPath}`
        );
      }
    });
  } else {
    mainWindow.loadFile(finalDistPath).catch((err) => {
      log?.error('Failed to load the built app:', err);
    });
  }

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    log?.error('Renderer process gone:', details);
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize();
    mainWindow.show();
  });

  // Enable Ctrl+Shift+I to toggle DevTools if needed
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.control && input.shift && input.key.toLowerCase() === 'i') {
      mainWindow.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

/** Headless smoke test used by `npm run smoke` and by the installer check. */
function runSmokeTest() {
  const fsOut = process.env.LEKHA_SMOKE_OUT;
  const write = (payload) => {
    if (!fsOut) return;
    try {
      fs.writeFileSync(fsOut, JSON.stringify(payload, null, 2), 'utf8');
    } catch (err) {
      console.error('Could not write the smoke result file:', err);
    }
  };

  let result;
  try {
    const { runStartupSelfCheck } = require('./systemCheck');
    result = runStartupSelfCheck();
  } catch (err) {
    const message = err?.message || String(err);
    console.log('SMOKE FAILED:', message);
    write({ ok: false, error: message, steps: [] });
    app.exit(1);
    return;
  }

  for (const step of result.steps) {
    console.log(`${step.ok ? 'OK  ' : 'FAIL'} ${step.name}: ${step.detail}`);
  }

  write(result);

  if (result.ok) {
    console.log('SMOKE OK');
    app.exit(0);
  } else {
    console.log('SMOKE FAILED');
    app.exit(1);
  }
}

// IPC Window controls
ipcMain.handle('window:minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.handle('window:maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.handle('window:close', () => {
  if (mainWindow) mainWindow.close();
});

ipcMain.handle('window:isMaximized', () => {
  return mainWindow ? mainWindow.isMaximized() : false;
});

app.whenReady().then(() => {
  setupLogging();

  if (process.env.LEKHA_SMOKE === '1') {
    runSmokeTest();
    return;
  }

  const selfCheck = runSelfCheck();
  if (dbRegistrationError) {
    log?.error('DB registration error:', dbRegistrationError);
  }

  ipcMain.handle('diagnostics:selfcheck', () => selfCheck);
  ipcMain.handle('diagnostics:logPath', () => {
    try {
      return path.join(app.getPath('documents'), 'LekhaPro', 'logs', 'main.log');
    } catch {
      return null;
    }
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

process.on('uncaughtException', (err) => {
  log?.error('Uncaught exception in main process:', err);
  console.error('Uncaught exception in main process:', err);
});

process.on('unhandledRejection', (reason) => {
  log?.error('Unhandled rejection in main process:', reason);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
