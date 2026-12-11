// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { InlineMasterModal } from '../src/components/masters/InlineMasterModal';
import { CreateLedgerForm } from '../src/components/masters/CreateLedgerForm';
import { AlterMasterModal } from '../src/components/masters/AlterMasterModal';

let mockModalType: any = 'chooser';
const mockCloseMasterModal = vi.fn();
const mockRefreshData = vi.fn().mockResolvedValue(undefined);
const mockSaveLedger = vi.fn().mockResolvedValue(undefined);
const mockGroups: any[] = [
  {
    id: 'grp_debtors',
    name: 'Sundry Debtors',
    nature: 'Asset',
    fsLineCode: 'BS.A.C.TR',
    affectsGrossProfit: false,
    isSystem: true
  },
  {
    id: 'grp_custom_north',
    name: 'North Zone Buyers',
    parentGroupId: 'grp_debtors',
    nature: 'Asset',
    fsLineCode: 'BS.A.C.TR',
    affectsGrossProfit: false,
    isSystem: false
  }
];

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Asha Traders', state: 'Karnataka', stateCode: '29' },
    groups: mockGroups,
    stockGroups: [],
    categories: [],
    units: [{ id: 'u1', symbol: 'Nos', name: 'Numbers', decimalPlaces: 0 }],
    godowns: [],
    isMasterModalOpen: true,
    masterModalType: mockModalType,
    closeMasterModal: mockCloseMasterModal,
    refreshData: mockRefreshData,
    saveLedger: mockSaveLedger
  })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  delete (window as any).lekhaDb;
});

describe('Milestone 2: Tally-style Master Chooser, Clean Separation & Group Creation', () => {
  it('opens chooser first and strictly separates Accounting Masters from Inventory Masters', () => {
    mockModalType = 'chooser';
    render(<InlineMasterModal />);

    expect(screen.getByText('Accounting Masters')).toBeTruthy();
    expect(screen.getByText('Inventory Masters')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Account Group/i }));
    expect(screen.getByText(/Accounting Master Creation/i)).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'A/c Group' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Ledger' })).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'Stock Item' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Unit' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Back to List of Masters/i }));
    fireEvent.click(screen.getByRole('button', { name: /Stock Item/i }));
    expect(screen.getByText(/Inventory Master Creation/i)).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Stock Item' })).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'Ledger' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'A/c Group' })).toBeNull();
  });

  it('allows creating a new Account Group inline from Ledger Creation (+ New Group / Alt+C)', async () => {
    const mockQuery = vi.fn().mockImplementation(async (name: string, params: any) => {
      if (name === 'group:insert') {
        mockGroups.push({
          id: params.id,
          name: params.name,
          parentGroupId: params.parent_group_id,
          nature: params.nature,
          fsLineCode: params.fs_line_code,
          affectsGrossProfit: Boolean(params.affects_gross_profit),
          isSystem: false
        });
      }
      return {};
    });
    (window as any).lekhaDb = { query: mockQuery };

    render(<CreateLedgerForm onCancel={vi.fn()} onSuccess={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /\+ New Group \(Alt\+C\)/i }));

    expect(screen.getByText(/Quick Account Group Creation/i)).toBeTruthy();
    const grpInput = screen.getByLabelText(/Group Name/i);
    fireEvent.change(grpInput, { target: { value: 'South Zone Debtors' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Group/i }));

    await waitFor(() => {
      expect(mockQuery).toHaveBeenCalledWith(
        'group:insert',
        expect.objectContaining({
          name: 'South Zone Debtors',
          parent_group_id: 'grp_debtors',
          fs_line_code: 'BS.A.C.TR'
        })
      );
    });
    await waitFor(() => expect(screen.queryByText(/Quick Account Group Creation/i)).toBeNull());
  });

  it('pre-fills and updates an existing Account Group via AlterMasterModal (group:update)', async () => {
    const mockQuery = vi.fn().mockResolvedValue({});
    const onSaved = vi.fn();
    (window as any).lekhaDb = { query: mockQuery };

    render(
      <AlterMasterModal
        isOpen={true}
        groupToEdit={mockGroups[1]}
        onClose={vi.fn()}
        onSaved={onSaved}
      />
    );

    const input = screen.getByLabelText(/Group Name/i) as HTMLInputElement;
    expect(input.value).toBe('North Zone Buyers');

    fireEvent.change(input, { target: { value: 'North Wholesale Debtors' } });
    fireEvent.click(screen.getByRole('button', { name: /Update Group/i }));

    await waitFor(() => {
      expect(mockQuery).toHaveBeenCalledWith(
        'group:update',
        expect.objectContaining({
          id: 'grp_custom_north',
          name: 'North Wholesale Debtors'
        })
      );
    });
    expect(onSaved).toHaveBeenCalled();
  });
});
