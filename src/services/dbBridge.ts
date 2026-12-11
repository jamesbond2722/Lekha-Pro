/**
 * Single access point to the Electron database bridge.
 *
 * Every screen and service must get the bridge from here. Before this file the
 * services used `window.db`, which never existed (`preload.cjs` exposes
 * `window.lekhaDb`), so features such as the edit log, feature flags, voucher
 * series, lock dates, financial years, saved report views and bill-wise
 * tracking silently returned empty results.
 */

export interface LekhaDbBridge {
  listCompanies: () => Promise<any>;
  listRecentCompanies?: () => Promise<any>;
  consumePendingOpenFile?: () => Promise<any>;
  browseCompanyFile: () => Promise<any>;
  getDefaultCompanyPath: () => Promise<any>;
  openCompany: (
    target: string | { filePath: string; username?: string; password?: string }
  ) => Promise<any>;
  createCompany: (options: any) => Promise<any>;
  getCompanyLocations?: () => Promise<any>;
  chooseCompanyFolder?: (options?: { saveAsDefault?: boolean; initialDir?: string }) => Promise<any>;
  showCompanyInFolder?: (filePath: string) => Promise<any>;
  deleteCompany?: (payload: { filePath: string; mode: 'remove_recent' | 'trash' | 'permanent'; password?: string }) => Promise<any>;
  getCompanySecurity?: () => Promise<any>;
  updateCompanySecurity?: (payload: { currentPassword?: string; newPassword?: string | null; hint?: string | null }) => Promise<any>;
  listCompanyUsers?: () => Promise<any>;
  addCompanyUser?: (payload: { fullName: string; username: string; role: string; password: string }) => Promise<any>;
  updateCompanyUser?: (action: any) => Promise<any>;
  getEntityRegistry: () => Promise<any>;
  closeCompany: () => Promise<any>;
  diagnostics: () => Promise<any>;
  query: (queryName: string, params?: any) => Promise<any>;
  runInTransaction?: (operations: any) => Promise<any>;
  postVoucher: (voucherInput: any) => Promise<any>;
  cancelVoucher: (voucherId: string, reason: string, performedBy?: string) => Promise<any>;
  importTallyBundle?: (bundle: any, options: any) => Promise<any>;
  pingLiveImport?: (port?: number) => Promise<any>;
  fetchLiveImport?: (options?: { port?: number; companyName?: string; fromDate?: string; toDate?: string; chunkDays?: number }) => Promise<any>;
  cancelLiveImport?: () => Promise<{ success: boolean }>;
  onLiveImportProgress?: (callback: (progress: any) => void) => () => void;
  parseXlsxFile?: (fileName: string, bytes: number[] | Uint8Array) => Promise<any>;
  saveXlsxFile?: (suggestedFileName: string, bytes: number[] | Uint8Array) => Promise<{ success: boolean; filePath?: string; canceled?: boolean; error?: string }>;
  getPrintDefaults?: (profile?: string) => Promise<{ success: boolean; config?: Record<string, unknown>; error?: string }>;
  getCompanyPrefs?: () => Promise<{ success: boolean; prefs?: Record<string, unknown>; error?: string }>;
  setCompanyPrefs?: (patch: Record<string, unknown>) => Promise<{ success: boolean; prefs?: Record<string, unknown>; error?: string }>;
  ensureRoundOffLedger?: () => Promise<{ success: boolean; ledgerId?: string | null; error?: string }>;
  ensureTcsPayableLedger?: () => Promise<{ success: boolean; ledgerId?: string | null; error?: string }>;
  verifyImportedBooks?: () => Promise<{ success: boolean; data?: any; error?: string }>;
  savePrintDefaults?: (profile: string, config: Record<string, unknown> | null) => Promise<{ success: boolean; defaults?: Record<string, Record<string, unknown>>; error?: string }>;
  [key: string]: any;
}

export function getDbBridge(): LekhaDbBridge | null {
  if (typeof window === 'undefined') return null;
  const win = window as any;
  return win.lekhaDb || null;
}

/** Same as getDbBridge, but throws a clear error when the bridge is missing. */
export function requireDbBridge(): LekhaDbBridge {
  const db = getDbBridge();
  if (!db) {
    throw new Error(
      'The LekhaPro database bridge is not available. Start the desktop app with "npm run desktop" instead of opening the web page on its own.'
    );
  }
  return db;
}

export function isDesktopRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  return !!(window as any).electronAPI?.isElectron;
}

/**
 * The one shared way for screens and services to ask the database a question.
 *
 * `window.lekhaDb.query` already unwraps the main-process reply: it resolves to
 * the data itself, or throws on failure. To stay safe if a caller or an older
 * bridge still hands back the wrapped shape `{ success, data, error }`, this
 * helper accepts both:
 *  - object with a boolean `success`  -> throw `error` when false, else return `data`
 *  - anything else                    -> returned as is
 */
export async function runDbQuery<T>(queryName: string, params?: unknown): Promise<T> {
  const bridge = getDbBridge();
  if (!bridge) throw new Error('Database is not ready');
  const res = await bridge.query(queryName, params);
  if (res !== null && typeof res === 'object' && typeof (res as { success?: unknown }).success === 'boolean') {
    const wrapped = res as { success: boolean; data?: unknown; error?: unknown };
    if (!wrapped.success) {
      throw new Error(wrapped.error ? String(wrapped.error) : `Database query "${queryName}" failed.`);
    }
    return wrapped.data as T;
  }
  return res as T;
}
