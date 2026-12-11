// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AlterMasterModal } from '../src/components/masters/AlterMasterModal';
import { MastersHeader } from '../src/components/masters/MastersHeader';
import { VoucherFooter } from '../src/components/vouchers/VoucherFooter';
import { DayBookView } from '../src/components/reports/DayBookView';
import { BackupRestoreView } from '../src/components/utilities/BackupRestoreView';
import { backupService } from '../src/services/backupService';

const mockOpenTab = vi.fn();
const mockRefreshData = vi.fn();

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Demo Books', financialYearStart: '2026-04-01' },
    activeTab: { id: 'tab_day', title: 'Day Book', view: 'daybook', metadata: { filterTerm: 'Sharma' } },
    vouchers: [
      {
        id: 'v1', voucherNumber: 'INV/001', voucherType: 'Sales', date: '2026-06-05',
        partyName: 'Sharma Store', subtotalPaise: 10000, totalAmountPaise: 10000,
        entries: [{ ledgerId: 'l1', ledgerName: 'Sharma Store', type: 'Dr', amountPaise: 10000 }]
      },
      {
        id: 'v2', voucherNumber: 'INV/002', voucherType: 'Sales', date: '2026-06-05',
        partyName: 'Patel Mart', subtotalPaise: 20000, totalAmountPaise: 20000,
        entries: [{ ledgerId: 'l2', ledgerName: 'Patel Mart', type: 'Dr', amountPaise: 20000 }]
      }
    ],
    periodFrom: '2026-04-01',
    periodTo: '2027-03-31',
    currentDate: '2026-06-05',
    setActiveView: vi.fn(),
    openVoucherModal: vi.fn(),
    deleteVoucher: vi.fn(),
    setPrintVoucher: vi.fn(),
    setPrintMode: vi.fn(),
    openTab: mockOpenTab,
    refreshData: mockRefreshData,
    groups: [],
    saveLedger: vi.fn()
  })
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('Phase D2, D3, D4 & E3 verification', () => {
  it('D2: closes AlterMasterModal on Escape and switches MastersHeader tabs by ArrowRight', () => {
    const onClose = vi.fn();
    render(
      <AlterMasterModal
        isOpen={true}
        categoryToEdit={{ id: 'cat1', name: 'Electronics' }}
        onClose={onClose}
        onSaved={vi.fn()}
      />
    );
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    cleanup();

    const setActiveTab = vi.fn();
    render(
      <MastersHeader
        activeTab="stockTree"
        setActiveTab={setActiveTab}
        search=""
        setSearch={vi.fn()}
        ledgersCount={1}
        groupsCount={1}
        stockItemsCount={1}
        unitsCount={1}
        categoriesCount={1}
        godownsCount={1}
        onBack={vi.fn()}
        onNewLedger={vi.fn()}
        onNewStockGroup={vi.fn()}
        onNewStockItem={vi.fn()}
        onNewCategory={vi.fn()}
        onNewUnit={vi.fn()}
        onNewGodown={vi.fn()}
      />
    );
    const tablist = screen.getByRole('tablist');
    fireEvent.keyDown(tablist, { key: 'ArrowRight' });
    expect(setActiveTab).toHaveBeenCalledWith('stock');
  });

  it('D3: VoucherFooter focuses Save Voucher on Narration Enter and saves on Ctrl+A', () => {
    const handleSave = vi.fn();
    const form: any = {
      narration: 'Cash sale settled',
      setNarration: vi.fn(),
      handleSave,
      onClose: vi.fn(),
      validation: { isBalanced: true, totalDrPaise: 10000, totalCrPaise: 10000, diffPaise: 0 }
    };
    render(<VoucherFooter form={form} />);

    const narrationBox = screen.getByPlaceholderText(/Being payment made/i);
    fireEvent.keyDown(narrationBox, { key: 'Enter' });
    const saveBtn = document.getElementById('voucher-save-btn') as HTMLButtonElement;
    expect(document.activeElement).toBe(saveBtn);

    fireEvent.keyDown(saveBtn, { key: 'Backspace' });
    expect(document.activeElement).toBe(narrationBox);

    fireEvent.keyDown(narrationBox, { key: 'a', ctrlKey: true });
    expect(handleSave).toHaveBeenCalledTimes(1);
  });

  it('D4: DayBookView applies drill-down filterTerm metadata from Trial Balance or Balance Sheet', () => {
    render(<DayBookView />);
    expect(screen.getByText('INV/001')).toBeTruthy();
    expect(screen.queryByText('INV/002')).toBeNull();
  });

  it('E3: BackupRestoreView surfaces real backend errors instead of faking success', async () => {
    vi.spyOn(backupService, 'listBackups').mockResolvedValue([]);
    vi.spyOn(backupService, 'createBackup').mockRejectedValue(new Error('Disk full'));

    render(<BackupRestoreView />);
    fireEvent.click(screen.getByRole('button', { name: /Backup Now/i }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Disk full');
  });
});
