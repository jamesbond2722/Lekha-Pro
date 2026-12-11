// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LedgerStatementTable } from '../src/components/reports/LedgerStatementTable';
import { BillsOutstandingView } from '../src/components/reports/BillsOutstandingView';
import { buildBillSettlementVoucher } from '../src/components/reports/billsOutstandingSettlement';
import { DEFAULT_REPORT_F12_CONFIG } from '../src/shared/reportF12Config';
import { AdvancedInventoryView } from '../src/components/inventory/AdvancedInventoryView';

const openVoucherModalSpy = vi.fn();
const openTabSpy = vi.fn();
const closeActiveTabSpy = vi.fn();

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Meera Trading', financialYearStart: '2025-04-01' },
    activeTab: { id: 'tab_p13', metadata: {} },
    currentDate: '2026-03-31',
    periodFrom: '2025-04-01',
    periodTo: '2026-03-31',
    ledgers: [{ id: 'l_cash', name: 'Cash', isBankOrCash: true }],
    stockItems: [],
    godowns: [],
    vouchers: [],
    openTab: openTabSpy,
    openVoucherModal: openVoucherModalSpy,
    closeActiveTab: closeActiveTabSpy,
    setActiveView: vi.fn(),
    refreshData: vi.fn(),
    setIsPeriodModalOpen: vi.fn()
  })
}));
vi.mock('../src/context/ReportConfigContext', () => ({
  useReportConfig: () => ({ config: DEFAULT_REPORT_F12_CONFIG, openF12: vi.fn() })
}));
vi.mock('../src/i18n/LanguageContext', () => ({
  useTranslation: () => ({ t: (k: string) => k, tr: (s: string) => s, tm: (s: string) => s })
}));
vi.mock('../src/services/voucherExtrasService', () => ({
  fetchBillsOutstandingReport: vi.fn().mockResolvedValue([
    { id: 'b1', partyId: 'p1', partyName: 'Rohan Traders', refName: 'INV-108', date: '2026-02-01', dueDate: '2026-02-15', type: 'Dr', originalPaise: 50000, clearedPaise: 0, pendingPaise: 50000, overdueDays: 44 },
    { id: 'b2', partyId: 'p2', partyName: 'Kiran Suppliers', refName: 'PUR-055', date: '2026-03-01', dueDate: '2026-03-20', type: 'Cr', originalPaise: 30000, clearedPaise: 0, pendingPaise: 30000, overdueDays: 11 }
  ])
}));
vi.mock('../src/services/inventoryAdvancedService', () => ({
  inventoryAdvancedService: {
    getBatchStockReport: vi.fn().mockResolvedValue([]),
    getTransfers: vi.fn().mockResolvedValue([]),
    getReorderAlerts: vi.fn().mockResolvedValue([])
  }
}));
vi.mock('../src/components/reports/OutstandingReminderModal', () => ({ OutstandingReminderModal: () => null }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase 13: Sticky Register Totals, Space Row Marking, Bill Settlement & Hub Tab Nav', () => {
  it('supports sticky thead/tfoot and Space row-marking in LedgerStatementTable', () => {
    render(
      <LedgerStatementTable
        cfg={DEFAULT_REPORT_F12_CONFIG.ledgerStatement}
        rows={[
          { id: 'v1', date: '2026-01-05', particulars: 'Cash', voucherType: 'Receipt', voucherNumber: 'R-01', debitPaise: 0, creditPaise: 25000, runningBalancePaise: -25000 } as any,
          { id: 'v2', date: '2026-01-08', particulars: 'Bank', voucherType: 'Payment', voucherNumber: 'P-02', debitPaise: 10000, creditPaise: 0, runningBalancePaise: -15000 } as any
        ]}
        monthly={[]}
        totalDrPaise={10000}
        totalCrPaise={25000}
        closingPaise={-15000}
        onOpenVoucher={vi.fn()}
        onDrillMonth={vi.fn()}
        selectedIndex={0}
        onSelectIndex={vi.fn()}
      />
    );

    const table = screen.getByRole('table');
    expect(table.querySelector('thead')?.className).toContain('sticky');
    expect(table.querySelector('tfoot')?.className).toContain('sticky');

    const tbody = table.querySelector('tbody') as HTMLElement;
    fireEvent.keyDown(tbody, { key: ' ' });
    expect(screen.getByText(/1 marked/i)).toBeTruthy();
  });

  it('builds pre-filled Receipt/Payment settlement preset with AgstRef and opens it from BillsOutstandingView', async () => {
    const receiptPreset = buildBillSettlementVoucher(
      { partyId: 'p1', partyName: 'Rohan Traders', refName: 'INV-108', type: 'Dr', pendingPaise: 50000 },
      [{ id: 'l_cash', name: 'Cash', isBankOrCash: true } as any]
    );
    expect(receiptPreset.voucherType).toBe('Receipt');
    expect(receiptPreset.preset.billReferences?.[0].refType).toBe('AgstRef');
    expect(receiptPreset.preset.billReferences?.[0].refName).toBe('INV-108');

    render(<BillsOutstandingView />);
    await waitFor(() => expect(screen.getByText('Rohan Traders')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Receipt' }));
    expect(openVoucherModalSpy).toHaveBeenCalledWith(
      'Receipt',
      undefined,
      expect.objectContaining({ partyLedgerId: 'p1', referenceNo: 'INV-108' })
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pay' }));
    expect(openVoucherModalSpy).toHaveBeenCalledWith(
      'Payment',
      undefined,
      expect.objectContaining({ partyLedgerId: 'p2', referenceNo: 'PUR-055' })
    );
  });

  it('supports ArrowRight/ArrowLeft sub-tab switching on AdvancedInventoryView', () => {
    render(<AdvancedInventoryView />);
    const firstTab = screen.getByRole('button', { name: /Batch & Expiry/i });
    const secondTab = screen.getByRole('button', { name: /Inter-Godown Transfers/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(secondTab.getAttribute('aria-pressed')).toBe('true');
  });
});
