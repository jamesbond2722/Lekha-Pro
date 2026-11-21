const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

// Register SQLite Database IPC handlers
try {
  const { registerDbIpcHandlers } = require('./db/ipcHandlers');
  registerDbIpcHandlers();
} catch (dbErr) {
  console.error('Failed to register DB IPC handlers:', dbErr);
}

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1120,
    minHeight: 700,
    title: 'LekhaPro — Double-Entry Accounting, Inventory & GST',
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
  const finalDistPath = candidateDistPaths.find(p => fs.existsSync(p)) || candidateDistPaths[0];

  if (process.env.NODE_ENV === 'development' || !fs.existsSync(finalDistPath)) {
    mainWindow.loadURL(devUrl).catch(() => {
      if (fs.existsSync(finalDistPath)) {
        mainWindow.loadFile(finalDistPath);
      }
    });
  } else {
    mainWindow.loadFile(finalDistPath);
  }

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
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
