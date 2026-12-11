// @vitest-environment jsdom
import React, { useState } from 'react';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { TaxInvoicePrint } from '../src/components/print/TaxInvoicePrint';
import { exportToXlsxXml } from '../src/services/exportService';
import { buildTrialBalanceExportData } from '../src/shared/reportExportBuilders';
import { DEFAULT_REPORT_F12_CONFIG } from '../src/shared/reportF12Config';
import { useGridNavigation } from '../src/shortcuts/useGridNavigation';
import { formatPaise } from '../src/utils/formatters';

const mockUseApp = vi.fn();
vi.mock('../src/context/AppContext', () => ({
  useApp: () => mockUseApp()
}));

const TestGrid: React.FC = () => {
  const [rows, setRows] = useState(['Row 0', 'Row 1', 'Row 2']);
  const { handleCellKeyDown } = useGridNavigation({
    gridId: 'test-grid',
    rowCount: rows.length,
    colCount: 1,
    onDeleteRow: (idx) => setRows((prev) => prev.filter((_, i) => i !== idx))
  });

  return (
    <div>
      {rows.map((label, rIdx) => (
        <input
          key={label}
          data-grid-id="test-grid"
          data-grid-row={rIdx}
          data-grid-col={0}
          defaultValue={label}
          onKeyDown={(e) => handleCellKeyDown(e, rIdx, 0)}
        />
      ))}
    </div>
  );
};

describe('Phase 7: Multi-page Print, Clean Excel Export, Indian Paise & Grid Delete Focus', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('G1: TaxInvoicePrint removes max-height and overflow clipping during print', () => {
    mockUseApp.mockReturnValue({
      activeCompany: { id: 'c1', name: 'Test Co', state: 'Karnataka', stateCode: '29' },
      pluginSettings: { whatsappShare: false, showBankOnInvoice: false },
      printMode: 'taxInvoice',
      setPrintVoucher: vi.fn(),
      printVoucher: {
        id: 'v1',
        companyId: 'c1',
        voucherNumber: 'INV-1',
        voucherType: 'Sales',
        date: '2024-06-01',
        partyName: 'Buyer',
        totalAmountPaise: 100000,
        isInterState: false,
        subtotalPaise: 100000,
        cgstTotalPaise: 0,
        sgstTotalPaise: 0,
        igstTotalPaise: 0,
        roundOffPaise: 0,
        createdAt: '',
        updatedAt: '',
        entries: [
          { id: 'e1', ledgerId: 'l1', ledgerName: 'Buyer', type: 'Dr', amountPaise: 100000 },
          { id: 'e2', ledgerId: 'l2', ledgerName: 'Sales', type: 'Cr', amountPaise: 100000 }
        ],
        stockEntries: []
      }
    });

    render(<TaxInvoicePrint />);
    const modalRoot = document.body.querySelector('[data-modal-root="true"]');
    const printArea = document.body.querySelector('#print-area');
    expect(modalRoot?.className).toContain('print:static');
    expect(modalRoot?.className).toContain('print:overflow-visible');
    expect(document.body.innerHTML).toContain('print:max-h-none');
    expect(printArea?.className).toContain('print:overflow-visible');
  });

  it('G2: exportToXlsxXml exports clean CSV without XML/Excel MIME mismatch and separates Nett Dr/Cr columns', () => {
    const createObjectURL = vi.fn(() => 'blob:mock');
    const revokeObjectURL = vi.fn();
    (globalThis.URL as any).createObjectURL = createObjectURL;
    (globalThis.URL as any).revokeObjectURL = revokeObjectURL;

    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const blobParts: Array<{ type: string }> = [];
    const OrigBlob = globalThis.Blob;
    vi.spyOn(globalThis, 'Blob').mockImplementation(function (parts: any, opts: any) {
      blobParts.push(opts);
      return new OrigBlob(parts, opts);
    } as any);

    exportToXlsxXml({
      reportId: 'tb',
      title: 'Trial Balance',
      columns: [{ key: 'name', label: 'Particulars', type: 'text' }, { key: 'amt', label: 'Amount', type: 'money' }],
      rows: [{ name: 'Cash', amt: 150000 }]
    });
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(blobParts[0]?.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

    const payload = buildTrialBalanceExportData({
      items: [
        {
          ledgerId: 'l1',
          ledgerName: 'Cash',
          groupName: 'Cash-in-Hand',
          openingPaise: 0,
          openingType: 'Dr',
          debitPaise: 150000,
          creditPaise: 50000,
          closingDrPaise: 100000,
          closingCrPaise: 0
        }
      ],
      cfg: { ...DEFAULT_REPORT_F12_CONFIG.trialBalance, viewMode: 'ledger', nettTransactionsOnly: true },
      expandedGroups: new Set()
    });
    expect(payload.headers).toContain('Nett Transactions (Rs)');
    expect(payload.headers).toContain('Dr/Cr');
    expect(payload.rows[0]).toContain('1000.00');
    expect(payload.rows[0]).toContain('Dr');
    expect(formatPaise(15000000)).toBe('₹1,50,000.00');
  });

  it('G3: Alt+D deletes grid row and restores focus onto the surviving row after React commit', async () => {
    render(<TestGrid />);
    const inputs = screen.getAllByRole('textbox') as HTMLInputElement[];
    inputs[1].focus();
    fireEvent.keyDown(inputs[1], { key: 'd', altKey: true });

    await waitFor(() => {
      expect(screen.getAllByRole('textbox')).toHaveLength(2);
      expect((document.activeElement as HTMLInputElement)?.value).toBe('Row 2');
    });
  });
});
