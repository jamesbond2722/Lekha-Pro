const { dialog, app, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { isAllowedExternalUrl } = require('./ipcGuard.cjs');
const { verifyOfflineUpdateFile, writeSupportBundle } = require('./engine/supportAndUpdate');

function registerWindowIpc(ipcMain, getMainWindow) {
  ipcMain.handle('window:minimize', () => {
    const win = getMainWindow();
    if (win) win.minimize();
  });

  ipcMain.handle('window:maximize', () => {
    const win = getMainWindow();
    if (!win) return;
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
  });

  ipcMain.handle('window:close', () => {
    const win = getMainWindow();
    if (win) win.close();
  });

  ipcMain.handle('window:confirmClose', () => {
    const win = getMainWindow();
    if (win) {
      win.__allowClose = true;
      win.close();
    }
  });

  ipcMain.handle('window:isMaximized', () => {
    const win = getMainWindow();
    return win ? win.isMaximized() : false;
  });

  ipcMain.handle('window:savePdf', async (_event, payload) => {
    const win = getMainWindow();
    if (!win || win.isDestroyed()) {
      return { success: false, error: 'Main window is not available.' };
    }
    try {
      const safeName = String((payload && payload.suggestedFileName) || 'LekhaPro_Document.pdf')
        .replace(/[^a-zA-Z0-9_.-]/g, '_');
      const docsDir = app ? app.getPath('documents') : process.cwd();
      const targetName = safeName.toLowerCase().endsWith('.pdf') ? safeName : `${safeName}.pdf`;
      const dialogRes = await dialog.showSaveDialog(win, {
        title: 'Save PDF Document',
        defaultPath: path.join(docsDir, targetName),
        filters: [{ name: 'PDF Document', extensions: ['pdf'] }]
      });
      if (dialogRes.canceled || !dialogRes.filePath) {
        return { success: false, canceled: true };
      }
      const pdfBuffer = await win.webContents.printToPDF({
        printBackground: true,
        landscape: Boolean(payload && payload.landscape),
        pageSize: (payload && payload.pageSize) || 'A4',
        margins: { top: 0.35, bottom: 0.35, left: 0.35, right: 0.35 }
      });
      fs.writeFileSync(dialogRes.filePath, pdfBuffer);
      return { success: true, filePath: dialogRes.filePath };
    } catch (err) {
      return { success: false, error: err && err.message ? err.message : String(err) };
    }
  });

  ipcMain.handle('window:openFile', async (_event, filePath) => {
    if (!filePath || typeof filePath !== 'string') return { success: false };
    const err = await shell.openPath(filePath);
    return { success: !err, error: err || undefined };
  });

  ipcMain.handle('window:showInFolder', async (_event, filePath) => {
    if (!filePath || typeof filePath !== 'string') return { success: false };
    shell.showItemInFolder(filePath);
    return { success: true };
  });

  ipcMain.handle('support:createBundle', async (_event, payload) => {
    try {
      const docsDir = app ? app.getPath('documents') : process.cwd();
      const logFilePath = path.join(docsDir, 'LekhaPro', 'logs', 'main.log');
      const outputDir = path.join(docsDir, 'LekhaPro', 'support');
      const res = writeSupportBundle({
        outputDir,
        logFilePath,
        diagnostics: (payload && payload.diagnostics) || {},
        selfCheck: (payload && payload.selfCheck) || null,
      });
      return { success: true, ...res };
    } catch (err) {
      return { success: false, error: err && err.message ? err.message : String(err) };
    }
  });

  ipcMain.handle('update:chooseAndVerify', async (_event, expectedSha256) => {
    const win = getMainWindow();
    const pick = await dialog.showOpenDialog(win || undefined, {
      title: 'Choose Offline LekhaPro Update Installer',
      properties: ['openFile'],
      filters: [{ name: 'Windows Installer (*.exe)', extensions: ['exe'] }],
    });
    if (pick.canceled || !pick.filePaths || !pick.filePaths[0]) {
      return { success: false, canceled: true };
    }
    const check = verifyOfflineUpdateFile(pick.filePaths[0], String(expectedSha256 || ''));
    return { success: check.ok, filePath: pick.filePaths[0], ...check };
  });

  ipcMain.handle('window:openExternal', async (_event, rawUrl) => {
    if (!isAllowedExternalUrl(rawUrl)) {
      return {
        success: false,
        error: 'Only approved HTTPS government portal links (gst.gov.in, incometax.gov.in) and mailto links are permitted.',
      };
    }
    await shell.openExternal(String(rawUrl).trim());
    return { success: true };
  });
}

module.exports = { registerWindowIpc };
