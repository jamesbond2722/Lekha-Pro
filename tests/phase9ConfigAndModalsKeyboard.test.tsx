// @vitest-environment jsdom
import React, { useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ReportConfigProvider, ReportConfigSection, useReportConfig } from '../src/context/ReportConfigContext';
import { ReportF12Modal } from '../src/components/reports/ReportF12Modal';
import { BillsOutstandingView } from '../src/components/reports/BillsOutstandingView';
import { StockSummaryView } from '../src/components/reports/StockSummaryView';
import { PeriodModal } from '../src/components/modals/PeriodModal';
import { DateModal } from '../src/components/modals/DateModal';
import { SettingsHubView } from '../src/components/settings/SettingsHubView';

const mockApp = {
  activeCompany: { id: 'c1', name: 'Kaveri Trading', financialYearStart: '2025-04-01', state: 'Karnataka' },
  activeTab: { id: 'tab_p9', metadata: {} },
  currentDate: '2026-03-31',
  periodFrom: '2025-04-01',
  periodTo: '2026-03-31',
  vouchers: [],
  godowns: [],
  stockGroups: [{ id: 'sg1', name: 'Electronics' }],
  theme: 'dark' as const,
  themes: [{ id: 'dark', name: 'Dark' }],
  setTheme: vi.fn(),
  fontSize: 'medium' as const,
  setFontSize: vi.fn(),
  fontFamily: 'system' as const,
  setFontFamily: vi.fn(),
  setIsPeriodModalOpen: vi.fn(),
  setIsDateModalOpen: vi.fn(),
  setPeriod: vi.fn(),
  setCurrentDate: vi.fn(),
  setActiveView: vi.fn(),
  closeActiveTab: vi.fn(),
  openMasterModal: vi.fn(),
  openTab: vi.fn(),
  setIsVoucherConfigOpen: vi.fn(),
  refreshData: vi.fn().mockResolvedValue(undefined),
  isPeriodModalOpen: true,
  isDateModalOpen: true,
  pluginSettings: { drCrLabelMode: 'DrCr', showNarrationSuggestions: true } as any,
  updatePluginSettings: vi.fn().mockResolvedValue(undefined)
};

vi.mock('../src/context/AppContext', () => ({ useApp: () => mockApp }));
vi.mock('../src/i18n/LanguageContext', () => ({
  useTranslation: () => ({ t: (k: string) => k, tr: (s: string) => s, tm: (s: string) => s, language: 'en', setLanguage: vi.fn() })
}));
vi.mock('../src/services/voucherExtrasService', () => ({
  fetchBillsOutstandingReport: vi.fn().mockResolvedValue([
    { id: 'b1', partyId: 'p2', partyName: 'Zed Traders', refName: 'INV-02', date: '2026-03-10', dueDate: '2026-04-10', type: 'Dr', originalPaise: 50000, clearedPaise: 0, pendingPaise: 50000, overdueDays: 0 },
    { id: 'b2', partyId: 'p1', partyName: 'Alpha Stores', refName: 'INV-01', date: '2026-01-01', dueDate: '2026-01-15', type: 'Dr', originalPaise: 120000, clearedPaise: 0, pendingPaise: 120000, overdueDays: 45 }
  ])
}));
vi.mock('../src/services/storage', () => ({
  getLekhaDb: () => ({
    reports: {
      stockSummary: vi.fn().mockResolvedValue({
        success: true,
        data: [
          {
            id: 'i1', name: 'Copper Wire', hsnCode: '7408', unitSymbol: 'Kg', stockGroupId: 'sg1', stockGroupName: 'Electronics',
            openingQtyMilli: 0, openingRatePaise: 0, openingValuePaise: 0,
            inwardQtyMilli: 10000, inwardValuePaise: 500000,
            outwardQtyMilli: 0, outwardValuePaise: 0,
            closingQtyMilli: 10000, closingRatePaise: 50000, closingValuePaise: 500000
          }
        ]
      })
    }
  })
}));
vi.mock('../src/services/dbBridge', () => ({
  getDbBridge: () => ({ getAppSettings: vi.fn().mockResolvedValue({ success: true, data: {} }), setAppSetting: vi.fn().mockResolvedValue({ success: true }) })
}));
vi.mock('../src/components/features/FeaturesView', () => ({ FeaturesView: () => <div>Features Mock</div> }));
vi.mock('../src/components/settings/VoucherConfigSettingsSection', () => ({ VoucherConfigSettingsSection: () => <div>Voucher Settings Mock</div> }));
vi.mock('../src/components/settings/TallyMigrationSettingsSection', () => ({ TallyMigrationSettingsSection: () => <div>Tally Migration Mock</div> }));
vi.mock('../src/components/settings/BackupSettingsSection', () => ({ BackupSettingsSection: () => <div>Backup Mock</div> }));
vi.mock('../src/components/reports/OutstandingReminderModal', () => ({ OutstandingReminderModal: () => null }));
vi.mock('../src/components/reports/StockItemVouchersModal', () => ({ StockItemVouchersModal: () => null }));
vi.mock('../src/components/reports/MultiFilterModal', () => ({ MultiFilterModal: () => null }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const OpenF12Harness: React.FC<{ section: ReportConfigSection; patch?: Record<string, any>; showModal?: boolean; children?: React.ReactNode }> = ({
  section,
  patch,
  showModal = true,
  children
}) => {
  const { openF12, updateSection } = useReportConfig();
  useEffect(() => {
    if (patch) updateSection(section, patch);
    if (showModal) openF12(section);
  }, [section, openF12, updateSection, patch, showModal]);
  return <>{children}{showModal && <ReportF12Modal />}</>;
};

describe('Phase 9: F12, Modals & Settings Keyboard Navigation', () => {
  it('navigates ReportF12Modal down to Reset and Done buttons, cycles OptionRow, and steps back on Backspace', async () => {
    render(
      <ReportConfigProvider>
        <OpenF12Harness section="trialBalance" />
      </ReportConfigProvider>
    );

    const heading = await screen.findByText(/Trial Balance Configuration \(F12\)/i);
    expect(heading).toBeTruthy();
    const flatBtn = screen.getByRole('button', { name: 'Ledger-wise Flat' });
    const groupRow = flatBtn.closest('[data-config-option="true"]') as HTMLElement;
    expect(groupRow).toBeTruthy();

    groupRow.focus();
    fireEvent.keyDown(groupRow, { key: 'ArrowRight' });
    expect(flatBtn.getAttribute('aria-pressed')).toBe('true');

    // Step forward through all options and toggles until Done (Esc / Ctrl+Enter) is focused
    const doneBtn = screen.getByRole('button', { name: /Done \(Esc \/ Ctrl\+Enter\)/i });
    for (let i = 0; i < 15; i += 1) {
      if (document.activeElement === doneBtn) break;
      fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'ArrowDown' });
    }
    expect(document.activeElement).toBe(doneBtn);

    // Backspace steps back to previous footer actions (Global Voucher Settings / Reset)
    fireEvent.keyDown(doneBtn, { key: 'Backspace' });
    const prevAction = document.activeElement as HTMLElement;
    expect(prevAction.getAttribute('data-config-action')).toBe('true');
    expect(prevAction).not.toBe(doneBtn);

    // ArrowDown back to Done and press Enter to close
    fireEvent.keyDown(prevAction, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(doneBtn);
    fireEvent.keyDown(doneBtn, { key: 'Enter' });
    await waitFor(() => expect(screen.queryByText(/Trial Balance Configuration \(F12\)/i)).toBeNull());
  });

  it('wires BillsOutstandingView F12 showOverdueOnly & sortBy filters', async () => {
    render(
      <ReportConfigProvider>
        <OpenF12Harness section="billsOutstanding" showModal={false} patch={{ showOverdueOnly: true, sortBy: 'party_asc' }}>
          <BillsOutstandingView />
        </OpenF12Harness>
      </ReportConfigProvider>
    );

    await waitFor(() => expect(screen.getByText('Alpha Stores')).toBeTruthy());
    expect(screen.queryByText('Zed Traders')).toBeNull();
  });

  it('wires StockSummaryView F12 showHsn=false and showAvgRate=false to hide columns', async () => {
    render(
      <ReportConfigProvider>
        <OpenF12Harness section="stockSummary" showModal={false} patch={{ showHsn: false, showAvgRate: false, isDetailed: true }}>
          <StockSummaryView />
        </OpenF12Harness>
      </ReportConfigProvider>
    );

    await waitFor(() => expect(screen.getByText('Copper Wire')).toBeTruthy());
    expect(screen.queryByText('HSN')).toBeNull();
    expect(screen.queryByText('Avg Rate')).toBeNull();
  });

  it('supports ArrowDown/ArrowUp/Backspace/Enter in PeriodModal & DateModal', () => {
    const { rerender } = render(<PeriodModal />);
    const fromInput = screen.getByLabelText('Period From Date');
    const toInput = screen.getByLabelText('Period To Date') as HTMLInputElement;
    fromInput.focus();
    fireEvent.keyDown(fromInput, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(toInput);

    // Empty value + Backspace returns focus to From Date
    fireEvent.change(toInput, { target: { value: '' } });
    fireEvent.keyDown(toInput, { key: 'Backspace' });
    expect(document.activeElement).toBe(fromInput);

    rerender(<DateModal />);
    const workingInput = screen.getByLabelText(/Working Date/i);
    workingInput.focus();
    fireEvent.keyDown(workingInput, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /Cancel/i }));
  });

  it('navigates SettingsHubView sections with ArrowRight and closes tab on Back button', () => {
    render(<SettingsHubView />);
    const voucherTab = screen.getByRole('button', { name: /Voucher & Printing \(F12\)/i });
    voucherTab.focus();
    fireEvent.keyDown(voucherTab, { key: 'ArrowRight' });
    expect(screen.getByText('Features Mock')).toBeTruthy();

    fireEvent.click(screen.getByTitle('Back (Esc)'));
    expect(mockApp.closeActiveTab).toHaveBeenCalled();
  });
});
