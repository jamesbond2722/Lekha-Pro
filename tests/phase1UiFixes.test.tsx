// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PasswordInput } from '../src/components/common/PasswordInput';
import { KeyboardList } from '../src/components/common/KeyboardList';
import { SearchableSelect } from '../src/components/common/SearchableSelect';
import { VoucherLedgerGrid } from '../src/components/vouchers/VoucherLedgerGrid';
import { InlineMasterModal } from '../src/components/masters/InlineMasterModal';
import { buildGoToOptions } from '../src/components/modals/goToOptions';
import { CompanyModal } from '../src/components/modals/CompanyModal';

const mockSwitchCompany = vi.fn().mockResolvedValue(true);

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: {
      id: 'c1',
      name: 'Shohib Enterprises',
      gstin: '',
      state: 'Karnataka',
      stateCode: '29',
      financialYearStart: '2026-04-01',
      financialYearEnd: '2027-03-31',
      entityType: 'PROPRIETORSHIP',
      filePath: 'C:\\demo\\shohib.lekha'
    },
    data: {
      companies: [
        {
          id: 'c1',
          name: 'Shohib Enterprises',
          gstin: '',
          state: 'Karnataka',
          filePath: 'C:\\demo\\shohib.lekha'
        },
        {
          id: 'c2',
          name: 'Second Books',
          gstin: '',
          state: 'Maharashtra',
          filePath: 'C:\\demo\\second.lekha'
        }
      ]
    },
    recentCompanies: [],
    isCompanyModalOpen: true,
    setIsCompanyModalOpen: vi.fn(),
    switchCompany: mockSwitchCompany,
    closeCompany: vi.fn(),
    saveCompany: vi.fn(),
    refreshData: vi.fn(),
    groups: [],
    ledgers: [
      { id: 'l1', name: 'Cash', groupId: 'g1', groupName: 'Cash-in-Hand', openingBalancePaise: 0, openingBalanceType: 'Dr', companyId: 'c1' },
      { id: 'l2', name: 'Bank Account', groupId: 'g2', groupName: 'Bank Accounts', openingBalancePaise: 0, openingBalanceType: 'Dr', companyId: 'c1' }
    ],
    saveLedger: vi.fn(),
    saveStockItem: vi.fn(),
    saveGroup: vi.fn(),
    saveStockGroup: vi.fn(),
    saveCategory: vi.fn(),
    saveUnit: vi.fn(),
    saveGodown: vi.fn(),
    stockGroups: [],
    categories: [],
    units: [],
    godowns: [],
    isMasterModalOpen: true,
    closeMasterModal: vi.fn(),
    masterModalType: 'ledger'
  })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase 1 UI & keyboard fixes', () => {
  it('toggles password visibility with the eye button', () => {
    render(<PasswordInput placeholder="Enter password" />);
    const input = screen.getByPlaceholderText('Enter password') as HTMLInputElement;
    expect(input.type).toBe('password');

    const toggle = screen.getByRole('button', { name: 'Show password' });
    fireEvent.click(toggle);
    expect(input.type).toBe('text');

    const hideBtn = screen.getByRole('button', { name: 'Hide password' });
    fireEvent.click(hideBtn);
    expect(input.type).toBe('password');
  });

  it('uses readable theme text color (not white) on VoucherLedgerGrid amounts', () => {
    const mockForm: any = {
      ledgers: [
        { id: 'l1', name: 'Cash', groupId: 'g1', groupName: 'Cash-in-Hand' },
        { id: 'l2', name: 'Bank Account', groupId: 'g2', groupName: 'Bank Accounts' }
      ],
      activeType: 'Contra',
      openMasterModal: vi.fn(),
      entries: [
        { id: 'e1', ledgerId: 'l2', ledgerName: 'Bank Account', type: 'Dr', amountPaise: 100000 },
        { id: 'e2', ledgerId: 'l1', ledgerName: 'Cash', type: 'Cr', amountPaise: 100000 }
      ],
      setEntries: vi.fn(),
      handleSave: vi.fn()
    };

    const { container } = render(<VoucherLedgerGrid form={mockForm} />);
    const amountInputs = container.querySelectorAll('input[inputmode="decimal"]');
    expect(amountInputs).toHaveLength(4);
    for (const input of Array.from(amountInputs)) {
      expect(input.className).toContain('text-fg');
      expect(input.className).not.toContain('text-white');
    }
  });

  it('portals SearchableSelect dropdown into document.body so tables cannot clip it', () => {
    render(
      <div style={{ overflow: 'hidden', height: 30 }}>
        <SearchableSelect
          value=""
          options={[
            { id: 'l1', label: 'Cash' },
            { id: 'l2', label: 'HDFC Bank' }
          ]}
          onChange={vi.fn()}
          placeholder="Search ledger..."
        />
      </div>
    );
    const input = screen.getByPlaceholderText('Search ledger...');
    fireEvent.focus(input);
    const bankOption = screen.getByText('HDFC Bank');
    expect(bankOption.closest('[style*="position: fixed"]')).not.toBeNull();
  });

  it('prevents background KeyboardList from moving when an open role="menu" is present', () => {
    const onSelectIndex = vi.fn();
    render(
      <div>
        <div role="menu">
          <button type="button">Tools Item</button>
        </div>
        <KeyboardList
          items={['One', 'Two', 'Three']}
          selectedIndex={0}
          onSelectIndex={onSelectIndex}
          getKey={(item) => item}
          renderItem={(item) => <div>{item}</div>}
        />
      </div>
    );

    fireEvent.keyDown(document.body, { key: 'ArrowDown' });
    expect(onSelectIndex).not.toHaveBeenCalled();
  });

  it('keeps InlineMasterModal Accounting tabs isolated from Stock and switches via ArrowRight and ArrowLeft', () => {
    render(<InlineMasterModal />);
    const tablist = screen.getByRole('tablist', { name: 'Master type' });
    const groupTab = screen.getByRole('tab', { name: 'A/c Group' });
    expect(groupTab.getAttribute('aria-selected')).toBe('false');
    expect(screen.queryByRole('tab', { name: 'Stock Item' })).toBeNull();

    fireEvent.keyDown(tablist, { key: 'ArrowLeft' });
    expect(groupTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tablist, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Ledger' }).getAttribute('aria-selected')).toBe('true');
  });

  it('hides Partners Capital Note from Go To for Proprietorship and allows it for Partnership', () => {
    const prop = buildGoToOptions({
      setActiveView: vi.fn(),
      openVoucherModal: vi.fn(),
      closeModal: vi.fn(),
      ledgers: [],
      stockItems: [],
      entityType: 'PROPRIETORSHIP'
    });
    expect(prop.baseOptions.some((o) => o.id === 'rep_partners_capital')).toBe(false);

    const part = buildGoToOptions({
      setActiveView: vi.fn(),
      openVoucherModal: vi.fn(),
      closeModal: vi.fn(),
      ledgers: [],
      stockItems: [],
      entityType: 'PARTNERSHIP'
    });
    expect(part.baseOptions.some((o) => o.id === 'rep_partners_capital')).toBe(true);
  });

  it('navigates F3 CompanyModal list with ArrowDown and opens on Enter', () => {
    render(<CompanyModal />);
    const search = screen.getByPlaceholderText(/Type a name or GSTIN/i);
    fireEvent.keyDown(search, { key: 'ArrowDown' });
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(mockSwitchCompany).toHaveBeenCalledWith('C:\\demo\\second.lekha');
  });
});
