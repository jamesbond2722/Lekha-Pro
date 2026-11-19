const { contextBridge, ipcRenderer } = require('electron');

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
  openCompany: (filePath) => ipcRenderer.invoke('db:openCompany', filePath),
  closeCompany: () => ipcRenderer.invoke('db:closeCompany'),
  query: (queryName, params) => ipcRenderer.invoke('db:query', { queryName, params }),
  runInTransaction: (operations) => ipcRenderer.invoke('db:runInTransaction', operations),
  reports: {
    dayBook: (filter) => ipcRenderer.invoke('reports:dayBook', filter),
    trialBalance: (filter) => ipcRenderer.invoke('reports:trialBalance', filter),
    pnl: (filter) => ipcRenderer.invoke('reports:pnl', filter),
    balanceSheet: (filter) => ipcRenderer.invoke('reports:balanceSheet', filter),
    stockSummary: (filter) => ipcRenderer.invoke('reports:stockSummary', filter),
    gstSummary: (filter) => ipcRenderer.invoke('reports:gstSummary', filter)
  }
});
