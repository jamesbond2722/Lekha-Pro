import { buildMultiSheetXlsxWorkbookBytes, type XlsxSheetInput } from './xlsxWriter';
import { saveBinaryFileWithPicker } from './fileSaveHelper';
import type { Company, Ledger, StockItem, Voucher } from '../types';

export interface CaAuditPackInput {
  company: Company | null;
  vouchers: Voucher[];
  ledgers: Ledger[];
  stockItems: StockItem[];
  accountGroups?: Array<{ id: string; name: string }>;
}

const paiseToRupeeStr = (p: number) => (p / 100).toFixed(2);
const milliToQtyStr = (m: number) => (m / 1000).toFixed(3).replace(/\.?0+$/, '') || '0';

export function buildCaAuditPackSheets(input: CaAuditPackInput): XlsxSheetInput[] {
  const { company, vouchers, ledgers, stockItems, accountGroups = [] } = input;
  const activeVouchers = vouchers.filter((v) => !v.isCancelled && !v.isOptional);
  const groupNameById = new Map(accountGroups.map((g) => [g.id, g.name]));
  const ledgerById = new Map(ledgers.map((l) => [l.id, l]));

  const summarySheet: XlsxSheetInput = {
    sheetName: 'Summary',
    matrix: {
      metaLines: [],
      headers: ['Metric', 'Value'],
      rows: [
        ['Company Name', company?.name || 'N/A'],
        ['GSTIN', company?.gstin || 'Unregistered'],
        ['Financial Year', `${company?.financialYearStart || ''} to ${company?.financialYearEnd || ''}`],
        ['Active Vouchers', String(activeVouchers.length)],
        ['Total Ledgers', String(ledgers.length)],
        ['Total Stock Items', String(stockItems.length)],
        ['Generated On', new Date().toISOString().slice(0, 19).replace('T', ' ')],
      ],
    },
  };

  const drByLedger = new Map<string, number>();
  const crByLedger = new Map<string, number>();
  for (const v of activeVouchers) {
    for (const e of v.entries || []) {
      if (e.type === 'Dr') drByLedger.set(e.ledgerId, (drByLedger.get(e.ledgerId) || 0) + (e.amountPaise || 0));
      else crByLedger.set(e.ledgerId, (crByLedger.get(e.ledgerId) || 0) + (e.amountPaise || 0));
    }
  }

  const trialBalanceSheet: XlsxSheetInput = {
    sheetName: 'Trial Balance',
    columnTypes: ['text', 'text', 'money', 'money', 'money', 'money'],
    matrix: {
      metaLines: [],
      headers: ['Ledger Name', 'Group', 'Opening (Rs)', 'Debit (Rs)', 'Credit (Rs)', 'Closing Net (Rs)'],
      rows: ledgers.map((l) => {
        const openSigned = (l.openingBalanceType === 'Cr' ? -1 : 1) * (l.openingBalancePaise || 0);
        const dr = drByLedger.get(l.id) || 0;
        const cr = crByLedger.get(l.id) || 0;
        const net = openSigned + dr - cr;
        return [
          l.name,
          groupNameById.get(l.groupId) || l.groupId || '',
          paiseToRupeeStr(openSigned),
          paiseToRupeeStr(dr),
          paiseToRupeeStr(cr),
          paiseToRupeeStr(net),
        ];
      }),
    },
  };

  const dayBookSheet: XlsxSheetInput = {
    sheetName: 'DayBook',
    columnTypes: ['date', 'text', 'text', 'text', 'text', 'money', 'text'],
    matrix: {
      metaLines: [],
      headers: ['Date', 'Voucher Type', 'Voucher No', 'Party / Ledger', 'Ref No', 'Amount (Rs)', 'Status'],
      rows: vouchers.map((v) => [
        v.date,
        v.voucherType,
        v.voucherNumber,
        v.partyLedgerId ? (ledgerById.get(v.partyLedgerId)?.name || '') : (v.entries?.[0]?.ledgerName || ''),
        v.referenceNo || '',
        paiseToRupeeStr(v.totalAmountPaise || 0),
        v.isCancelled ? 'Cancelled' : v.isOptional ? 'Optional' : 'Posted',
      ]),
    },
  };

  const buildRegSheet = (sheetName: string, vType: 'Sales' | 'Purchase'): XlsxSheetInput => ({
    sheetName,
    columnTypes: ['date', 'text', 'text', 'text', 'text', 'money'],
    matrix: {
      metaLines: [],
      headers: ['Date', 'Voucher No', 'Ref / Inv No', 'Party Name', 'Party GSTIN', 'Total (Rs)'],
      rows: activeVouchers
        .filter((v) => v.voucherType === vType)
        .map((v) => {
          const p = v.partyLedgerId ? ledgerById.get(v.partyLedgerId) : undefined;
          return [v.date, v.voucherNumber, v.referenceNo || '', p?.name || '', p?.gstin || '', paiseToRupeeStr(v.totalAmountPaise || 0)];
        }),
    },
  });

  const ledgerMasterSheet: XlsxSheetInput = {
    sheetName: 'Ledger Master',
    columnTypes: ['text', 'text', 'text', 'money', 'text'],
    matrix: {
      metaLines: [],
      headers: ['Name', 'Group', 'GSTIN', 'Opening Balance (Rs)', 'Dr/Cr'],
      rows: ledgers.map((l) => [
        l.name,
        groupNameById.get(l.groupId) || l.groupId || '',
        l.gstin || '',
        paiseToRupeeStr(l.openingBalancePaise || 0),
        l.openingBalanceType || 'Dr',
      ]),
    },
  };

  const stockSheet: XlsxSheetInput = {
    sheetName: 'Stock Summary',
    columnTypes: ['text', 'text', 'text', 'qty', 'money'],
    matrix: {
      metaLines: [],
      headers: ['Item Name', 'HSN/SAC', 'Unit', 'Opening Qty', 'Opening Rate (Rs)'],
      rows: stockItems.map((si) => [
        si.name,
        si.hsnCode || '',
        si.unitSymbol || 'PCS',
        milliToQtyStr(si.openingQtyMilli || 0),
        paiseToRupeeStr(si.openingRatePaise || 0),
      ]),
    },
  };

  let salesTotal = 0;
  let purchaseTotal = 0;
  for (const v of activeVouchers) {
    if (v.voucherType === 'Sales') salesTotal += v.totalAmountPaise || 0;
    if (v.voucherType === 'Purchase') purchaseTotal += v.totalAmountPaise || 0;
  }
  const gstSummarySheet: XlsxSheetInput = {
    sheetName: 'GST & Turnover',
    columnTypes: ['text', 'money'],
    matrix: {
      metaLines: [],
      headers: ['Particulars', 'Total Value (Rs)'],
      rows: [
        ['Total Gross Sales', paiseToRupeeStr(salesTotal)],
        ['Total Gross Purchases', paiseToRupeeStr(purchaseTotal)],
      ],
    },
  };

  return [
    summarySheet,
    trialBalanceSheet,
    dayBookSheet,
    buildRegSheet('Sales Register', 'Sales'),
    buildRegSheet('Purchase Register', 'Purchase'),
    ledgerMasterSheet,
    stockSheet,
    gstSummarySheet,
  ];
}

export async function exportCaAuditPackWorkbook(input: CaAuditPackInput) {
  const sheets = buildCaAuditPackSheets(input);
  const bytes = buildMultiSheetXlsxWorkbookBytes(sheets);
  const slug = (input.company?.name || 'LekhaPro').replace(/[^a-zA-Z0-9_-]+/g, '_');
  const today = new Date().toISOString().slice(0, 10);
  return saveBinaryFileWithPicker({
    suggestedFileName: `${slug}_CA_Audit_Pack_${today}.xlsx`,
    bytes,
    category: 'reports',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    title: 'Export 8-Sheet CA Audit Pack (.xlsx)',
    filters: [{ name: 'Excel Workbook (*.xlsx)', extensions: ['xlsx'] }],
  });
}
