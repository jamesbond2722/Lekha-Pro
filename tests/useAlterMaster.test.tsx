// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useAlterMaster } from '../src/components/masters/useAlterMaster';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    ledgers: [{ id: 'l1', name: 'Test Customer', groupId: 'grp_sundry_debtors' }],
    stockItems: [{ id: 's1', name: 'Widget A', hsnCode: '8481', unitSymbol: 'PCS' }],
    refreshData: vi.fn(async () => {})
  })
}));

vi.mock('../src/components/masters/AlterMasterModal', () => ({
  AlterMasterModal: ({ ledgerToEdit, stockItemToEdit, onClose }: any) => (
    <div role="dialog" data-testid="alter-modal">
      <span>{ledgerToEdit?.id || stockItemToEdit?.id}</span>
      <button type="button" onClick={onClose}>Close Alter</button>
    </div>
  )
}));

afterEach(() => {
  cleanup();
});

const Harness: React.FC = () => {
  const { alterLedger, modal } = useAlterMaster();
  return (
    <div>
      <button type="button" data-testid="trigger-btn" onClick={() => alterLedger('l1')}>Open</button>
      {modal}
    </div>
  );
};

describe('Round 4 Task 1: useAlterMaster', () => {
  it('opens AlterMasterModal for the ledger and restores focus on close', async () => {
    render(<Harness />);
    const btn = screen.getByTestId('trigger-btn');
    btn.focus();
    fireEvent.click(btn);

    expect(screen.getByTestId('alter-modal').textContent).toContain('l1');
    const closeBtn = screen.getByText('Close Alter');
    closeBtn.focus();
    fireEvent.click(closeBtn);

    await waitFor(() => {
      expect(document.activeElement).toBe(btn);
    });
  });
});
