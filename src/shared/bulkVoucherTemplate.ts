/**
 * LekhaPro: Phase P16 — Bulk Excel Voucher Template Builder
 * Generates a clean 2-sheet .xlsx template:
 *   Sheet 1: Simple_Vouchers (Sales, Purchase, Receipt, Payment, Contra)
 *   Sheet 2: MultiLine_Journal (Journal / multi-tax entries grouped by GroupKey)
 */

import { buildMultiSheetXlsxWorkbookBytes } from '../utils/xlsxWriter';
import { saveBinaryFileWithPicker } from '../utils/fileSaveHelper';

export const SIMPLE_VOUCHER_HEADERS = [
  'Date',
  'VoucherType',
  'VoucherNo',
  'PartyLedger',
  'CounterLedger',
  'Amount',
  'GstRate',
  'RefNo',
  'Narration'
];

export const MULTILINE_JOURNAL_HEADERS = [
  'GroupKey',
  'Date',
  'VoucherType',
  'LedgerName',
  'Side',
  'Amount',
  'RefNo',
  'Narration'
];

export function buildBulkVoucherTemplateBytes(): Uint8Array {
  return buildMultiSheetXlsxWorkbookBytes([
    {
      sheetName: 'Simple_Vouchers',
      matrix: {
        metaLines: [],
        headers: SIMPLE_VOUCHER_HEADERS,
        rows: [
          ['2026-04-10', 'Sales', 'S-101', 'Sharma Enterprises', 'Sales Accounts', '10000.00', '18', 'INV-101', 'Goods sold on credit'],
          ['2026-04-11', 'Purchase', 'P-201', 'Metro Hardware', 'Purchase Accounts', '5000.00', '18', 'SUP-88', 'Material purchased'],
          ['2026-04-12', 'Receipt', 'R-051', 'Sharma Enterprises', 'Cash', '11800.00', '0', 'RCPT-51', 'Cash received against INV-101']
        ]
      }
    },
    {
      sheetName: 'MultiLine_Journal',
      matrix: {
        metaLines: [],
        headers: MULTILINE_JOURNAL_HEADERS,
        rows: [
          ['JV-1', '2026-04-30', 'Journal', 'Office Rent', 'Dr', '15000.00', 'RENT-APR', 'April office rent accrued'],
          ['JV-1', '2026-04-30', 'Journal', 'Electricity Expense', 'Dr', '2500.00', 'RENT-APR', 'April electricity'],
          ['JV-1', '2026-04-30', 'Journal', 'Expenses Payable', 'Cr', '17500.00', 'RENT-APR', 'April accrued expenses']
        ]
      }
    }
  ]);
}

export async function downloadBulkVoucherTemplate(): Promise<void> {
  const bytes = buildBulkVoucherTemplateBytes();
  await saveBinaryFileWithPicker({
    suggestedFileName: 'LekhaPro_Bulk_Vouchers_Template.xlsx',
    bytes,
    category: 'migration',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    title: 'Save Bulk Voucher Excel Template',
    filters: [{ name: 'Excel Workbook (*.xlsx)', extensions: ['xlsx'] }]
  });
}
