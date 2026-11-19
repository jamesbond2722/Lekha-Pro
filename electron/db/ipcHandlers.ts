import { ipcMain } from 'electron';
import { 
  openCompanyDatabase, 
  closeCompanyDatabase, 
  getCompanyDb, 
  runInCompanyTransaction 
} from './dbManager';
import { executeNamedQuery } from './queries';

export function registerDbIpcHandlers(): void {
  // 1. Open company database file (.lekha)
  ipcMain.handle('db:openCompany', async (_event, filePath: string) => {
    try {
      const res = openCompanyDatabase(filePath);
      return res;
    } catch (err: any) {
      return { success: false, filePath, version: 0, error: err?.message || String(err) };
    }
  });

  // 2. Close active company database
  ipcMain.handle('db:closeCompany', async () => {
    try {
      return { success: closeCompanyDatabase() };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  // 3. Named Query invocation (No raw SQL strings)
  ipcMain.handle('db:query', async (_event, payload: { queryName: string; params?: any }) => {
    try {
      const db = getCompanyDb();
      const data = executeNamedQuery(db, payload.queryName, payload.params);
      return { success: true, data };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  // 4. Run multiple named operations inside a single atomic SQLite transaction
  ipcMain.handle(
    'db:runInTransaction',
    async (_event, operations: Array<{ queryName: string; params?: any }>) => {
      try {
        const results = runInCompanyTransaction((db) => {
          return operations.map((op) => executeNamedQuery(db, op.queryName, op.params));
        });
        return { success: true, results };
      } catch (err: any) {
        return { success: false, error: err?.message || String(err) };
      }
    }
  );
}
