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
  confirmClose: () => ipcRenderer.invoke('window:confirmClose'),
  onRequestClose: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('app:request-close', listener);
    return () => ipcRenderer.removeListener('app:request-close', listener);
  },
  isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  savePdf: (payload) => ipcRenderer.invoke('window:savePdf', payload),
  openFile: (filePath) => ipcRenderer.invoke('window:openFile', filePath),
  showInFolder: (filePath) => ipcRenderer.invoke('window:showInFolder', filePath),
  openExternal: (url) => ipcRenderer.invoke('window:openExternal', url),
  createSupportBundle: (payload) => ipcRenderer.invoke('support:createBundle', payload),
  chooseAndVerifyUpdate: (expectedSha256) => ipcRenderer.invoke('update:chooseAndVerify', expectedSha256),
  onOpenCompanyFile: (callback) => {
    const listener = (_event, filePath) => callback(filePath);
    ipcRenderer.on('app:open-company-file', listener);
    return () => ipcRenderer.removeListener('app:open-company-file', listener);
  }
});

// Windows built-in text reading (OCR) for the Scan Purchase Bill screen. Takes PNG bytes.
contextBridge.exposeInMainWorld('lekhaOcr', {
  windows: (pngBytes) => ipcRenderer.invoke('ocr:windows', { bytes: pngBytes })
});

// Offline speech-to-text via whisper.cpp in the main process. Audio is never saved.
contextBridge.exposeInMainWorld('lekhaVoice', {
  ready: (params) => ipcRenderer.invoke('voice:ready', params),
  transcribe: (payload) => ipcRenderer.invoke('voice:transcribe', payload)
});

// Sign-in and user management. The main process decides every permission.
contextBridge.exposeInMainWorld('lekhaAuth', {
  status: () => ipcRenderer.invoke('auth:status'),
  setupOwner: (input) => ipcRenderer.invoke('auth:setupOwner', input),
  skipSetup: () => ipcRenderer.invoke('auth:skipSetup'),
  login: (input) => ipcRenderer.invoke('auth:login', input),
  lock: () => ipcRenderer.invoke('auth:lock'),
  listLoginProfiles: () => ipcRenderer.invoke('auth:listLoginProfiles'),
  listUsers: () => ipcRenderer.invoke('auth:listUsers'),
  addUser: (input) => ipcRenderer.invoke('auth:addUser', input),
  resetPassword: (input) => ipcRenderer.invoke('auth:resetPassword', input),
  changePassword: (input) => ipcRenderer.invoke('auth:changePassword', input),
  recoverPassword: (input) => ipcRenderer.invoke('auth:recoverPassword', input),
  setActive: (input) => ipcRenderer.invoke('auth:setActive', input),
  setRole: (input) => ipcRenderer.invoke('auth:setRole', input),
  getCompanyAccess: (userId) => ipcRenderer.invoke('auth:getCompanyAccess', userId),
  setCompanyAccess: (input) => ipcRenderer.invoke('auth:setCompanyAccess', input)
});

// Narrow, typed SQLite Database API (No raw SQL strings)
contextBridge.exposeInMainWorld('lekhaDb', {
  listCompanies: () => ipcRenderer.invoke('db:listCompanies'),
  listRecentCompanies: () => ipcRenderer.invoke('db:listRecentCompanies'),
  consumePendingOpenFile: () => ipcRenderer.invoke('db:consumePendingOpenFile'),
  browseCompanyFile: () => ipcRenderer.invoke('db:browseCompanyFile'),
  getDefaultCompanyPath: () => ipcRenderer.invoke('db:getDefaultCompanyPath'),
  openCompany: (filePath) => ipcRenderer.invoke('db:openCompany', filePath),
  createCompany: (options) => ipcRenderer.invoke('db:createCompany', options),
  getCompanyLocations: () => ipcRenderer.invoke('db:getCompanyLocations'),
  chooseCompanyFolder: (options) => ipcRenderer.invoke('db:chooseCompanyFolder', options),
  showCompanyInFolder: (filePath) => ipcRenderer.invoke('db:showCompanyInFolder', filePath),
  deleteCompany: (payload) => ipcRenderer.invoke('db:deleteCompany', payload),
  getCompanySecurity: () => ipcRenderer.invoke('db:getCompanySecurity'),
  updateCompanySecurity: (payload) => ipcRenderer.invoke('db:updateCompanySecurity', payload),
  listCompanyUsers: () => ipcRenderer.invoke('db:listCompanyUsers'),
  addCompanyUser: (payload) => ipcRenderer.invoke('db:addCompanyUser', payload),
  updateCompanyUser: (payload) => ipcRenderer.invoke('db:updateCompanyUser', payload),
  getEntityRegistry: () => ipcRenderer.invoke('db:getEntityRegistry'),
  closeCompany: () => ipcRenderer.invoke('db:closeCompany'),
  splitCompany: (params) => ipcRenderer.invoke('db:splitCompany', params),
  importTallyBundle: (bundle, options) => ipcRenderer.invoke('tally:importBundle', { bundle, options }),
  pingLiveImport: (port) => ipcRenderer.invoke('tally:livePing', { port }),
  fetchLiveImport: (options) => ipcRenderer.invoke('tally:liveFetch', options),
  cancelLiveImport: () => ipcRenderer.invoke('tally:liveCancel'),
  onLiveImportProgress: (callback) => {
    const handler = (_event, progress) => callback(progress);
    ipcRenderer.on('tally:liveProgress', handler);
    return () => ipcRenderer.removeListener('tally:liveProgress', handler);
  },
  parseXlsxFile: (fileName, bytes) => ipcRenderer.invoke('spreadsheet:parseXlsx', { fileName, bytes }),
  saveXlsxFile: (suggestedFileName, bytes) => ipcRenderer.invoke('report:exportXlsx', { suggestedFileName, bytes }),
  saveFile: (payload) => ipcRenderer.invoke('file:saveFile', payload),
  getPrintDefaults: (profile) => ipcRenderer.invoke('print:getDefaults', profile),
  savePrintDefaults: (profile, config) => ipcRenderer.invoke('print:saveDefaults', { profile, config }),
  getCompanyPrefs: () => ipcRenderer.invoke('companyPrefs:get'),
  setCompanyPrefs: (patch) => ipcRenderer.invoke('companyPrefs:set', patch),
  ensureRoundOffLedger: () => ipcRenderer.invoke('defaultLedgers:ensureRoundOff'),
  ensureTcsPayableLedger: () => ipcRenderer.invoke('defaultLedgers:ensureTcsPayable'),
  verifyImportedBooks: () => ipcRenderer.invoke('import:verifyBooks'),
  diagnostics: () => ipcRenderer.invoke('diagnostics:get'),
  getAppSettings: () => ipcRenderer.invoke('settings:getAll'),
  setAppSetting: (key, value) => ipcRenderer.invoke('settings:set', { key, value }),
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
    gstSummary: (filter) => ipcRenderer.invoke('reports:gstSummary', filter),
    ledgerStatement: (filter) => ipcRenderer.invoke('reports:ledgerStatement', filter),
    ratioAndCashFlow: (filter) => ipcRenderer.invoke('reports:ratioAndCashFlow', filter),
    exceptionReports: (filter) => ipcRenderer.invoke('reports:exceptionReports', filter)
  },
  backup: {
    create: (options) => ipcRenderer.invoke('backup:create', options),
    ensureFresh: (options) => ipcRenderer.invoke('backup:ensureFresh', options),
    restore: (options) => ipcRenderer.invoke('backup:restore', options),
    list: (options) => ipcRenderer.invoke('backup:list', options),
    getStatus: (options) => ipcRenderer.invoke('backup:getStatus', options),
    prune: (options) => ipcRenderer.invoke('backup:prune', options),
    getDefaultDir: () => ipcRenderer.invoke('backup:getDefaultDir'),
    chooseFolder: () => ipcRenderer.invoke('backup:chooseFolder'),
    resetFolder: () => ipcRenderer.invoke('backup:resetFolder'),
    chooseRestoreFile: () => ipcRenderer.invoke('backup:chooseRestoreFile'),
    exportAuditorPack: (opts) => ipcRenderer.invoke('backup:exportAuditorPack', opts),
    getCloudMirror: () => ipcRenderer.invoke('backup:getCloudMirror'),
    chooseCloudMirror: (opts) => ipcRenderer.invoke('backup:chooseCloudMirror', opts),
    clearCloudMirror: () => ipcRenderer.invoke('backup:clearCloudMirror'),
    mirrorNow: () => ipcRenderer.invoke('backup:mirrorNow')
  }
});

contextBridge.exposeInMainWorld('lekha', {
  copyText: (text) => ipcRenderer.invoke('clipboard:writeText', text),
  aiModels: {
    inspect: (opts) => ipcRenderer.invoke('ai:inspectModels', opts),
    runSelfTest: () => ipcRenderer.invoke('ai:runSelfTest'),
    openFolder: () => ipcRenderer.invoke('ai:openModelsFolder')
  }
});
