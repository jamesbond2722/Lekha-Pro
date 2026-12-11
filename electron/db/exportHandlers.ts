import { ipcMain, dialog, BrowserWindow, app } from 'electron';
import * as fs from 'fs';
import * as path from 'path';

function resolveDefaultExportDir(customDir?: string): string {
  if (customDir && fs.existsSync(customDir)) return customDir;
  const fallback = path.join(app.getPath('documents'), 'LekhaPro', 'Exports');
  try {
    fs.mkdirSync(fallback, { recursive: true });
  } catch { /* ignore */ }
  return fallback;
}

export function registerExportHandlers(): void {
  ipcMain.handle(
    'file:chooseFolder',
    async (_event, payload?: { title?: string; defaultDir?: string }) => {
      try {
        const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0] || undefined;
        const result = await dialog.showOpenDialog(win as any, {
          title: payload?.title || 'Choose Folder',
          defaultPath: resolveDefaultExportDir(payload?.defaultDir),
          properties: ['openDirectory', 'createDirectory'],
        });
        if (result.canceled || !result.filePaths?.[0]) {
          return { success: false, canceled: true };
        }
        return { success: true, folderPath: result.filePaths[0] };
      } catch (err: any) {
        return { success: false, error: err?.message || 'Could not open folder picker.' };
      }
    },
  );

  ipcMain.handle(
    'report:exportXlsx',
    async (
      _event,
      payload?: { suggestedFileName?: string; defaultDir?: string; bytes?: number[] | Uint8Array },
    ) => {
      try {
        const rawBytes = payload?.bytes;
        if (!rawBytes || (Array.isArray(rawBytes) ? rawBytes.length === 0 : rawBytes.byteLength === 0)) {
          return { success: false, error: 'Workbook data is empty.' };
        }
        const safeName = (payload?.suggestedFileName || 'Report.xlsx').replace(/[<>:"/\|?*]/g, '_');
        const baseDir = resolveDefaultExportDir(payload?.defaultDir);
        const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0] || undefined;
        const result = await dialog.showSaveDialog(win as any, {
          title: 'Save Excel Workbook',
          defaultPath: path.join(baseDir, safeName),
          filters: [{ name: 'Excel Workbook (*.xlsx)', extensions: ['xlsx'] }],
        });
        if (result.canceled || !result.filePath) {
          return { success: false, canceled: true };
        }
        fs.writeFileSync(result.filePath, Buffer.from(rawBytes));
        return { success: true, filePath: result.filePath };
      } catch (err: any) {
        return { success: false, error: err?.message || 'Could not save Excel workbook.' };
      }
    },
  );

  ipcMain.handle(
    'file:saveFile',
    async (
      _event,
      payload?: {
        suggestedFileName?: string;
        defaultDir?: string;
        content?: string;
        title?: string;
        filters?: Array<{ name: string; extensions: string[] }>;
      },
    ) => {
      try {
        const safeName = (payload?.suggestedFileName || 'export.txt').replace(/[<>:"/\|?*]/g, '_');
        const baseDir = resolveDefaultExportDir(payload?.defaultDir);
        const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0] || undefined;
        const result = await dialog.showSaveDialog(win as any, {
          title: payload?.title || 'Save File',
          defaultPath: path.join(baseDir, safeName),
          filters: payload?.filters,
        });
        if (result.canceled || !result.filePath) {
          return { success: false, canceled: true };
        }
        fs.writeFileSync(result.filePath, payload?.content ?? '', 'utf8');
        return { success: true, filePath: result.filePath };
      } catch (err: any) {
        return { success: false, error: err?.message || 'Could not save file.' };
      }
    },
  );
}
