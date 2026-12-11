// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { buildSmartInvoicePdfFilename, saveVoucherAsPdf } from '../src/utils/invoicePdfHelper';
import { buildXlsxWorkbookBytes } from '../src/utils/xlsxWriter';
import {
  buildFilteredExportMatrix,
  executeCustomExport,
  isWideRegisterReport,
  openCustomExportStudio
} from '../src/utils/customExportEngine';
import { getDefaultExportPrefs } from '../src/utils/customExportPrefs';
import { CustomExportModal } from '../src/components/common/CustomExportModal';
import { SHORTCUT_DEFINITIONS, detectShortcutConflicts } from '../src/shortcuts/shortcutMap';
import type { Voucher } from '../src/types';

function makeSalesVoucher(overrides: Partial<Voucher> = {}): Voucher {
  return {
    id: 'vch-1',
    voucherNumber: '2026-001',
    voucherType: 'Sales',
    date: '2026-04-10',
    partyName: 'Acme Traders Pvt Ltd',
    totalAmountPaise: 1180000,
    entries: [],
    ...overrides
  } as Voucher;
}

describe('Phase 5: Universal Print Engine, Smart PDF & Export Studio', () => {
  const origCreateObjectURL = URL.createObjectURL;
  const origRevokeObjectURL = URL.revokeObjectURL;

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevokeObjectURL;
    delete (window as any).electronAPI;
    vi.restoreAllMocks();
  });

  it('registers both Ctrl+P and Alt+P print shortcuts with zero shortcut conflicts', () => {
    const ctrlP = SHORTCUT_DEFINITIONS.find((s) => s.id === 'ctrl_p_print');
    const altP = SHORTCUT_DEFINITIONS.find((s) => s.id === 'alt_p_print');
    expect(ctrlP).toBeDefined();
    expect(ctrlP?.keyCombo).toBe('Ctrl+P');
    expect(ctrlP?.action).toBe('print_doc');
    expect(altP).toBeDefined();
    expect(altP?.action).toBe('print_doc');
    expect(detectShortcutConflicts()).toEqual([]);
  });

  it('generates clean smart PDF filenames for invoices and vouchers', () => {
    expect(buildSmartInvoicePdfFilename(makeSalesVoucher())).toBe('INV_2026-001_Acme_Traders_Pvt_Ltd.pdf');
    expect(
      buildSmartInvoicePdfFilename(
        makeSalesVoucher({ voucherType: 'Receipt', voucherNumber: 'RCP/12', partyName: 'Ramesh & Co.' })
      )
    ).toBe('RECEIPT_RCP_12_Ramesh_Co.pdf');
  });

  it('saves invoice PDF in Portrait A4 and returns saved filePath', async () => {
    const savePdf = vi.fn().mockResolvedValue({ success: true, filePath: 'C:\\Exports\\INV_2026-001.pdf' });
    (window as any).electronAPI = { savePdf };

    const res = await saveVoucherAsPdf(makeSalesVoucher());
    expect(savePdf).toHaveBeenCalledWith({
      suggestedFileName: 'INV_2026-001_Acme_Traders_Pvt_Ltd.pdf',
      pageSize: 'A4',
      landscape: false
    });
    expect(res.filePath).toBe('C:\\Exports\\INV_2026-001.pdf');
    expect(res.statusMessage).toContain('PDF saved');
  });

  it('builds a valid OOXML .xlsx ZIP with frozen headers, Indian currency format, and totals row', () => {
    const payload = {
      reportKey: 'daybook',
      title: 'Day Book',
      filename: 'DayBook',
      companyName: 'Shree Ganesh Enterprises',
      gstin: '27AAACS1234F1Z5',
      periodLabel: '01-Apr-2026 to 31-Mar-2027',
      headers: ['Date', 'Particulars', 'Debit', 'Credit'],
      rows: [
        ['01-Apr-2026', 'Cash Sales', '₹1,25,000.00', ''],
        ['Total', '', '₹1,25,000.00', '₹1,25,000.00']
      ]
    };
    const matrix = buildFilteredExportMatrix(payload, getDefaultExportPrefs(payload.headers));
    const bytes = buildXlsxWorkbookBytes(matrix, 'Day Book');

    // ZIP local file header magic: PK\x03\x04
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);

    // Since ZIP entries use Store method (0), XML text is directly inspectable
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain('[Content_Types].xml');
    expect(text).toContain('xl/workbook.xml');
    expect(text).toContain('xl/styles.xml');
    expect(text).toContain('xl/worksheets/sheet1.xml');
    expect(text).toContain('state="frozen"');
    expect(text).toContain('#,##,##0.00');
    expect(text).toContain('Shree Ganesh Enterprises');
    expect(text).toContain('<v>125000</v>');
  });

  it('chooses Landscape PDF for wide registers and Portrait PDF for statements/invoices', async () => {
    expect(isWideRegisterReport('daybook', 'Day Book')).toBe(true);
    expect(isWideRegisterReport('gstr1', 'GSTR-1 Return')).toBe(true);
    expect(isWideRegisterReport('stock_summary', 'Stock Summary')).toBe(true);
    expect(isWideRegisterReport('balance_sheet', 'Balance Sheet')).toBe(false);
    expect(isWideRegisterReport('profit_loss', 'Profit & Loss A/c')).toBe(false);
    expect(isWideRegisterReport('tax_invoice', 'Tax Invoice')).toBe(false);

    const savePdf = vi.fn().mockResolvedValue({ success: true, filePath: 'C:\\Exports\\DayBook.pdf' });
    (window as any).electronAPI = { savePdf };

    const res = await executeCustomExport(
      {
        reportKey: 'daybook',
        title: 'Day Book',
        filename: 'DayBook',
        headers: ['Date', 'Particulars', 'Amount'],
        rows: [['01-Apr-2026', 'Cash', 500]]
      },
      { ...getDefaultExportPrefs(['Date', 'Particulars', 'Amount']), format: 'pdf' }
    );
    expect(res.ok).toBe(true);
    expect(res.filePath).toBe('C:\\Exports\\DayBook.pdf');
    expect(savePdf).toHaveBeenCalledWith(expect.objectContaining({ landscape: true, pageSize: 'A4' }));
  });

  it('executes real .xlsx export and shows Open File / Show in Folder buttons after PDF export in modal', async () => {
    const openFile = vi.fn().mockResolvedValue({ success: true });
    const showInFolder = vi.fn().mockResolvedValue({ success: true });
    const savePdf = vi.fn().mockResolvedValue({ success: true, filePath: 'C:\\Exports\\TrialBalance.pdf' });
    (window as any).electronAPI = { savePdf, openFile, showInFolder };

    const xlsxRes = await executeCustomExport(
      {
        reportKey: 'trial_balance',
        title: 'Trial Balance',
        filename: 'TrialBalance',
        headers: ['Ledger', 'Debit', 'Credit'],
        rows: [['Cash', '5000.00', '']]
      },
      { ...getDefaultExportPrefs(['Ledger', 'Debit', 'Credit']), format: 'xlsx' }
    );
    expect(xlsxRes.ok).toBe(true);
    expect(xlsxRes.message).toContain('.xlsx');

    render(<CustomExportModal />);
    openCustomExportStudio({
      reportKey: 'trial_balance',
      title: 'Trial Balance',
      filename: 'TrialBalance',
      headers: ['Ledger', 'Debit', 'Credit'],
      rows: [['Cash', '5000.00', '']]
    });

    await waitFor(() => expect(screen.getByTestId('custom-export-modal')).toBeTruthy());
    expect(screen.getByText('Excel (.xlsx)')).toBeTruthy();

    fireEvent.click(screen.getByText('Save PDF'));
    fireEvent.click(screen.getByTestId('custom-export-submit-btn'));

    await waitFor(() => expect(screen.getByTestId('export-open-file-btn')).toBeTruthy());
    fireEvent.click(screen.getByTestId('export-open-file-btn'));
    fireEvent.click(screen.getByTestId('export-show-folder-btn'));

    expect(openFile).toHaveBeenCalledWith('C:\\Exports\\TrialBalance.pdf');
    expect(showInFolder).toHaveBeenCalledWith('C:\\Exports\\TrialBalance.pdf');
  });
});
