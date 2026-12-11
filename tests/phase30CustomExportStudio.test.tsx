// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { CustomExportModal } from '../src/components/common/CustomExportModal';
import { ReportHeadingBar } from '../src/components/reports/ReportHeadingBar';
import { TaxInvoicePrint } from '../src/components/print/TaxInvoicePrint';
import { DEFAULT_PLUGIN_SETTINGS } from '../src/config/defaults';
import { exportToCsv } from '../src/services/tallyXml';
import {
  buildFilteredExportMatrix,
  executeCustomExport
} from '../src/utils/customExportEngine';
import {
  getPresetColumns,
  loadCustomExportPrefs,
  saveCustomExportPrefs
} from '../src/utils/customExportPrefs';
import type { Company, Voucher } from '../src/types';

const mockGetAppSettings = vi.fn(async () => ({ success: true, data: {} }));
const mockSetAppSetting = vi.fn(async () => ({ success: true }));
const mockSetPrintVoucher = vi.fn();
const mockSetPrintMode = vi.fn();

const COMPANY: Company = {
  id: 'c1',
  name: 'M.S.AGENCIES',
  gstin: '29CJTPS8438Q1ZQ',
  state: 'Karnataka',
  stateCode: '29',
  financialYearStart: '2025-04-01',
  financialYearEnd: '2026-03-31',
  booksBeginningFrom: '2025-04-01',
  baseCurrencySymbol: '₹'
};

const SAMPLE_VOUCHER: Voucher = {
  id: 'v_s1',
  companyId: 'c1',
  voucherNumber: 'INV-101',
  voucherType: 'Sales',
  date: '2026-03-15',
  partyName: 'Cash',
  isInterState: false,
  narration: 'Counter bill',
  subtotalPaise: 50000,
  cgstTotalPaise: 4500,
  sgstTotalPaise: 4500,
  igstTotalPaise: 0,
  roundOffPaise: 0,
  totalAmountPaise: 59000,
  createdAt: '2026-03-15',
  updatedAt: '2026-03-15',
  entries: [
    { id: 'e1', ledgerId: 'lc', ledgerName: 'Cash', type: 'Dr', amountPaise: 59000 },
    { id: 'e2', ledgerId: 'ls', ledgerName: 'Sales A/c', type: 'Cr', amountPaise: 50000 }
  ],
  stockEntries: [
    {
      id: 'se1',
      itemId: 'itm1',
      itemName: 'LED Bulb 9W',
      hsnCode: '8539',
      qty: 5,
      qtyMilli: 5000,
      unitSymbol: 'PCS',
      ratePaise: 10000,
      amountPaise: 50000,
      gstRatePercent: 18,
      cgstPaise: 4500,
      sgstPaise: 4500,
      igstPaise: 0,
      totalPaise: 59000
    }
  ]
};

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: COMPANY,
    pluginSettings: { ...DEFAULT_PLUGIN_SETTINGS, whatsappShare: false },
    printVoucher: SAMPLE_VOUCHER,
    setPrintVoucher: mockSetPrintVoucher,
    printMode: 'taxInvoice',
    setPrintMode: mockSetPrintMode,
    ledgers: [],
    vouchers: []
  })
}));

let lastDownloadedBlobText = '';
let lastDownloadName = '';
const origCreateObjectUrl = URL.createObjectURL;
const origRevokeObjectUrl = URL.revokeObjectURL;
const OrigBlob = globalThis.Blob;

beforeEach(() => {
  lastDownloadedBlobText = '';
  lastDownloadName = '';
  (window as any).lekhaDb = {
    getAppSettings: mockGetAppSettings,
    setAppSetting: mockSetAppSetting
  };
  (window as any).electronAPI = {
    savePdf: vi.fn(async () => ({ success: true, filePath: 'C:/tmp/out.pdf' }))
  };
  globalThis.Blob = function (parts: BlobPart[], opts?: BlobPropertyBag) {
    lastDownloadedBlobText = (parts || []).map((p) => String(p)).join('');
    return new OrigBlob(parts, opts);
  } as unknown as typeof Blob;
  URL.createObjectURL = vi.fn(() => 'blob:mock-export');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    lastDownloadName = this.download;
  });
});

afterEach(() => {
  cleanup();
  globalThis.Blob = OrigBlob;
  URL.createObjectURL = origCreateObjectUrl;
  URL.revokeObjectURL = origRevokeObjectUrl;
  delete (window as any).lekhaDb;
  delete (window as any).electronAPI;
  vi.restoreAllMocks();
});

describe('Phase 30: Custom Export Studio (Alt+E Columns, Presets & Formats)', () => {
  it('opens Custom Export Studio on ReportHeadingBar Alt+E / Export button and filters selected columns + totals', async () => {
    const sampleHeaders = ['Date', 'Particulars', 'Vch Type', 'Vch No.', 'Debit (Rs)', 'Credit (Rs)', 'Narration'];
    const sampleRows = [
      ['01-04-2025', 'Cash', 'Payment', 'PAY-1', '500.00', '', 'Tea bill'],
      ['TOTAL (1 vouchers)', '', '', '', '500.00', '', '']
    ];

    render(
      <>
        <ReportHeadingBar
          title="Day Book"
          companyName="M.S.AGENCIES"
          gstin="29CJTPS8438Q1ZQ"
          fromDate="2025-04-01"
          toDate="2026-03-31"
          onBack={vi.fn()}
          onChangePeriod={vi.fn()}
          onExportCsv={() => exportToCsv('DayBook_MS.csv', sampleHeaders, sampleRows)}
        />
        <CustomExportModal />
      </>
    );

    // Click Export (Alt+E) -> opens Custom Export Studio instead of raw immediate CSV
    fireEvent.click(screen.getByTestId('custom-export-btn'));
    const modal = await screen.findByTestId('custom-export-modal');
    expect(modal).toBeTruthy();

    // Exclude Narration column and exclude Summary/Total row
    fireEvent.click(within(modal).getByTestId('export-col-toggle-Narration'));
    fireEvent.click(within(modal).getByRole('switch', { name: /Include Summary \/ Total Rows/i }));

    fireEvent.click(screen.getByTestId('custom-export-submit-btn'));
    await waitFor(() => expect(lastDownloadName).toBe('DayBook_MS.csv'));
    await waitFor(() => expect(lastDownloadedBlobText).toContain('M.S.AGENCIES'));
    expect(lastDownloadedBlobText).not.toContain('Tea bill');
    expect(lastDownloadedBlobText).not.toContain('TOTAL (1 vouchers)');
    expect(mockSetAppSetting).toHaveBeenCalled();
  });

  it('triggers PDF save and JSON output modes inside Custom Export Studio for Invoices', async () => {
    render(
      <>
        <TaxInvoicePrint />
        <CustomExportModal />
      </>
    );

    fireEvent.click(screen.getByTestId('print-export-csv-btn'));
    const modal = await screen.findByTestId('custom-export-modal');
    expect(within(modal).getByText(/Sales #INV-101/i)).toBeTruthy();

    // Switch to Simple Summary preset then export as PDF
    fireEvent.click(within(modal).getByRole('button', { name: 'Simple Summary' }));
    fireEvent.click(within(modal).getByRole('button', { name: 'Save PDF' }));
    fireEvent.click(screen.getByTestId('custom-export-submit-btn'));

    await waitFor(() =>
      expect((window as any).electronAPI.savePdf).toHaveBeenCalledWith({
        suggestedFileName: 'Sales_INV-101_2026-03-15.pdf',
        pageSize: 'A4',
        landscape: false
      })
    );
  });

  it('computes Simple vs Statutory presets, omits unselected columns cleanly, and persists prefs to SQLite', async () => {
    const headers = ['Date', 'Particulars', 'HSN/SAC', 'Vch No.', 'Taxable (Rs)', 'Total (Rs)', 'Narration'];
    const simpleCols = getPresetColumns(headers, 'simple');
    expect(simpleCols).toContain('Date');
    expect(simpleCols).toContain('Particulars');
    expect(simpleCols).not.toContain('Narration');
    expect(simpleCols).not.toContain('HSN/SAC');

    const matrix = buildFilteredExportMatrix(
      {
        reportKey: 'sales_reg',
        title: 'Sales Register',
        filename: 'SalesReg.csv',
        headers,
        rows: [
          ['15-03-2026', 'Cash', '8539', 'INV-1', '500.00', '590.00', 'Counter sale'],
          ['TOTAL (1 bills)', '', '', '', '500.00', '590.00', '']
        ],
        companyName: 'M.S.AGENCIES'
      },
      {
        format: 'json',
        preset: 'simple',
        selectedColumns: ['Date', 'Particulars', 'Total (Rs)'],
        includeCompanyHeader: false,
        includeTotalRows: true
      }
    );
    expect(matrix.headers).toEqual(['Date', 'Particulars', 'Total (Rs)']);
    expect(matrix.rows[0]).toEqual(['15-03-2026', 'Cash', '590.00']);

    const jsonRes = await executeCustomExport(
      {
        reportKey: 'sales_reg',
        title: 'Sales Register',
        filename: 'SalesReg.csv',
        headers,
        rows: [['15-03-2026', 'Cash', '8539', 'INV-1', '500.00', '590.00', 'Counter sale']]
      },
      {
        format: 'json',
        preset: 'simple',
        selectedColumns: ['Date', 'Particulars', 'Total (Rs)'],
        includeCompanyHeader: true,
        includeTotalRows: false
      }
    );
    expect(jsonRes.ok).toBe(true);
    await waitFor(() => expect(lastDownloadName).toBe('SalesReg.json'));
    expect(lastDownloadedBlobText).toContain('"Total (Rs)": "590.00"');

    await saveCustomExportPrefs('Day Book', {
      format: 'json',
      preset: 'simple',
      selectedColumns: ['Date', 'Particulars'],
      includeCompanyHeader: false,
      includeTotalRows: false
    });
    expect(mockSetAppSetting).toHaveBeenCalled();

    mockGetAppSettings.mockResolvedValueOnce({
      success: true,
      data: {
        custom_export_prefs_day_book: JSON.stringify({
          format: 'json',
          preset: 'simple',
          selectedColumns: ['Date', 'Particulars'],
          includeCompanyHeader: false,
          includeTotalRows: false
        })
      }
    });
    const loaded = await loadCustomExportPrefs('Day Book', headers);
    expect(loaded.format).toBe('json');
    expect(loaded.selectedColumns).toEqual(['Date', 'Particulars']);
  });
});
