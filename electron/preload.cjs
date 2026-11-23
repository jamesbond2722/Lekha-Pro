const { contextBridge, ipcRenderer } = require('electron');

/**
 * Narrow database bridge.
 *
 * `query` deliberately unwraps the main-process reply:
 *   - on success it resolves to the data (array / object / number)
 *   - on failure it throws an Error carrying the real SQLite message, so no
 *     screen can silently show empty data after a backend failure (rule 3).
 *
 * Methods that manage files (open/create/list) keep their `{ success, ... }`
 * envelope because the caller needs to distinguish "cancelled" from "failed".
 */
async function invokeQuery(queryName, params) {
  const res = await ipcRenderer.invoke('db:query', { queryName, params });
  if (res && res.success === false) {
    throw new Error(res.error || `Database query "${queryName}" failed.`);
  }
  return res ? res.data : null;
}

// Native Window Controls
contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximize: () => ipcRenderer.invoke('window:maximize'),
  close: () => ipcRenderer.invoke('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:isMaximized')
});

// Narrow, typed SQLite Database API (No raw SQL strings)
contextBridge.exposeInMainWorld('lekhaDb', {
  listCompanies: () => ipcRenderer.invoke('db:listCompanies'),
  browseCompanyFile: () => ipcRenderer.invoke('db:browseCompanyFile'),
  getDefaultCompanyPath: () => ipcRenderer.invoke('db:getDefaultCompanyPath'),
  openCompany: (filePath) => ipcRenderer.invoke('db:openCompany', filePath),
  createCompany: (options) => ipcRenderer.invoke('db:createCompany', options),
  getEntityRegistry: () => ipcRenderer.invoke('db:getEntityRegistry'),
  closeCompany: () => ipcRenderer.invoke('db:closeCompany'),
  diagnostics: () => ipcRenderer.invoke('diagnostics:get'),
  query: invokeQuery,
  runInTransaction: (operations) => ipcRenderer.invoke('db:runInTransaction', operations),
  postVoucher: (voucherInput) => ipcRenderer.invoke('engine:postVoucher', voucherInput),
  cancelVoucher: (voucherId, reason, performedBy) => ipcRenderer.invoke('engine:cancelVoucher', { voucherId, reason, performedBy }),
  calculateProfitAllocation: (options) => ipcRenderer.invoke('engine:calculateProfitAllocation', options),
  postProfitAllocation: (params) => ipcRenderer.invoke('engine:postProfitAllocation', params),
  reports: {
    dayBook: (filter) => ipcRenderer.invoke('reports:dayBook', filter),
    trialBalance: (filter) => ipcRenderer.invoke('reports:trialBalance', filter),
    pnl: (filter) => ipcRenderer.invoke('reports:pnl', filter),
    balanceSheet: (filter) => ipcRenderer.invoke('reports:balanceSheet', filter),
    icaiBalanceSheet: (filter) => ipcRenderer.invoke('reports:icaiBalanceSheet', filter),
    icaiPnl: (filter) => ipcRenderer.invoke('reports:icaiPnl', filter),
    capitalAccountsNote: (filter) => ipcRenderer.invoke('reports:capitalAccountsNote', filter),
    stockSummary: (filter) => ipcRenderer.invoke('reports:stockSummary', filter),
    gstSummary: (filter) => ipcRenderer.invoke('reports:gstSummary', filter)
  }
});
