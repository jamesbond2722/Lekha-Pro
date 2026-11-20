export const STATEMENT_LINE_LABELS: Record<string, { label: string; statement: 'Balance Sheet' | 'Profit & Loss' }> = {
  // Balance Sheet Liabilities
  'BS.L.OF': { label: "Owners' Funds", statement: 'Balance Sheet' },
  'BS.L.OF.CAP': { label: "(a)(i) Owners' / Partners' Capital Account", statement: 'Balance Sheet' },
  'BS.L.OF.CUR': { label: "(a)(ii) Owners' / Partners' Current Account", statement: 'Balance Sheet' },
  'BS.L.OF.RES': { label: "(b) Reserves and surplus", statement: 'Balance Sheet' },
  'BS.L.NC': { label: "Non-current liabilities", statement: 'Balance Sheet' },
  'BS.L.NC.BOR': { label: "(a) Long-term borrowings", statement: 'Balance Sheet' },
  'BS.L.NC.PBOR': { label: "(b) Loans from partners / proprietor", statement: 'Balance Sheet' },
  'BS.L.NC.DTL': { label: "(c) Deferred tax liabilities (net)", statement: 'Balance Sheet' },
  'BS.L.NC.OTH': { label: "(d) Other long-term liabilities", statement: 'Balance Sheet' },
  'BS.L.NC.PRV': { label: "(e) Long-term provisions", statement: 'Balance Sheet' },
  'BS.L.C': { label: "Current liabilities", statement: 'Balance Sheet' },
  'BS.L.C.BOR': { label: "(a) Short-term borrowings", statement: 'Balance Sheet' },
  'BS.L.C.TP': { label: "(b) Trade payables", statement: 'Balance Sheet' },
  'BS.L.C.TP.MSME': { label: "(b)(A) Trade payables: Dues of MSME", statement: 'Balance Sheet' },
  'BS.L.C.TP.OTH': { label: "(b)(B) Trade payables: Dues of others", statement: 'Balance Sheet' },
  'BS.L.C.OTH': { label: "(c) Other current liabilities", statement: 'Balance Sheet' },
  'BS.L.C.PRV': { label: "(d) Short-term provisions", statement: 'Balance Sheet' },
  'BS.L.TOT': { label: "TOTAL EQUITY AND LIABILITIES", statement: 'Balance Sheet' },

  // Balance Sheet Assets
  'BS.A.NC': { label: "Non-current assets", statement: 'Balance Sheet' },
  'BS.A.NC.PPE': { label: "(a)(i) Property, plant and equipment", statement: 'Balance Sheet' },
  'BS.A.NC.INT': { label: "(a)(ii) Intangible assets", statement: 'Balance Sheet' },
  'BS.A.NC.CWIP': { label: "(a)(iii) Capital work-in-progress", statement: 'Balance Sheet' },
  'BS.A.NC.IAUD': { label: "(a)(iv) Intangible assets under development", statement: 'Balance Sheet' },
  'BS.A.NC.INV': { label: "(b) Non-current investments", statement: 'Balance Sheet' },
  'BS.A.NC.DTA': { label: "(c) Deferred tax assets (net)", statement: 'Balance Sheet' },
  'BS.A.NC.LTLA': { label: "(d) Long-term loans and advances", statement: 'Balance Sheet' },
  'BS.A.NC.OTH': { label: "(e) Other non-current assets", statement: 'Balance Sheet' },
  'BS.A.C': { label: "Current assets", statement: 'Balance Sheet' },
  'BS.A.C.CINV': { label: "(a) Current investments", statement: 'Balance Sheet' },
  'BS.A.C.STK': { label: "(b) Inventories", statement: 'Balance Sheet' },
  'BS.A.C.TR': { label: "(c) Trade receivables", statement: 'Balance Sheet' },
  'BS.A.C.CASH': { label: "(d) Cash and bank balances", statement: 'Balance Sheet' },
  'BS.A.C.STLA': { label: "(e) Short-term loans and advances", statement: 'Balance Sheet' },
  'BS.A.C.OTH': { label: "(f) Other current assets", statement: 'Balance Sheet' },
  'BS.A.TOT': { label: "TOTAL ASSETS", statement: 'Balance Sheet' },

  // Profit & Loss Lines
  'PL.I.REV': { label: "I Revenue from operations", statement: 'Profit & Loss' },
  'PL.II.OI': { label: "II Other income", statement: 'Profit & Loss' },
  'PL.III.TOT': { label: "III Total income", statement: 'Profit & Loss' },
  'PL.IV.COGS': { label: "IV(a) Cost of goods sold / materials consumed", statement: 'Profit & Loss' },
  'PL.IV.EMP': { label: "IV(b) Employee benefits expense", statement: 'Profit & Loss' },
  'PL.IV.DEP': { label: "IV(c) Depreciation and amortisation", statement: 'Profit & Loss' },
  'PL.IV.FIN': { label: "IV(d) Finance costs", statement: 'Profit & Loss' },
  'PL.IV.OTH': { label: "IV(e) Other expenses", statement: 'Profit & Loss' },
  'PL.IV.TOT': { label: "Total expenses", statement: 'Profit & Loss' },
  'PL.V': { label: "V Profit before exceptional items, remuneration & tax", statement: 'Profit & Loss' },
  'PL.X.PREM': { label: "X Partners' remuneration", statement: 'Profit & Loss' },
  'PL.XI': { label: "XI Profit before tax", statement: 'Profit & Loss' },
  'PL.XII': { label: "XII Tax expense", statement: 'Profit & Loss' },
  'PL.XV': { label: "XV Profit / (Loss) for the period", statement: 'Profit & Loss' }
};

export function getStatementLineDisplay(lineCode: string | null | undefined): string | null {
  if (!lineCode) return null;
  const item = STATEMENT_LINE_LABELS[lineCode];
  if (!item) return lineCode;
  return `${item.statement} as: ${item.label}`;
}
