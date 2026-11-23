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
  browseCompanyFile: () => Promise<any>;
  getDefaultCompanyPath: () => Promise<any>;
  openCompany: (filePath: string) => Promise<any>;
  createCompany: (options: any) => Promise<any>;
  getEntityRegistry: () => Promise<any>;
  closeCompany: () => Promise<any>;
  diagnostics: () => Promise<any>;
  query: (queryName: string, params?: any) => Promise<any>;
  runInTransaction?: (operations: any) => Promise<any>;
  postVoucher: (voucherInput: any) => Promise<any>;
  cancelVoucher: (voucherId: string, reason: string, performedBy?: string) => Promise<any>;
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
