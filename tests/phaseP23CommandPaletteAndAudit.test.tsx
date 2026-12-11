// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { buildCommandPaletteItems } from '../src/components/common/CommandPaletteModal';
import { FullBooksAuditScorecard } from '../src/components/plugin/FullBooksAuditScorecard';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase P23: Global Ctrl+K Command Palette & Full Books Audit Scorecard', () => {
  it('builds searchable items for Actions, Reports, Ledgers (monthly-first), and Stock Items', () => {
    const openTab = vi.fn();
    const openVoucherModal = vi.fn();
    const items = buildCommandPaletteItems({
      ledgers: [{ id: 'l_bank', name: 'HDFC Bank', groupName: 'Bank Accounts' }],
      stockItems: [{ id: 's_pipe', name: 'CPVC Pipe 1"', hsnCode: '3917' }],
      openTab,
      openVoucherModal
    });

    const bank = items.find((i) => i.id === 'led_l_bank');
    expect(bank).toBeDefined();
    bank!.onRun();
    expect(openTab).toHaveBeenCalledWith(
      'ledgerStatement',
      'Ledger: HDFC Bank',
      expect.objectContaining({ ledgerId: 'l_bank', initialViewMode: 'monthly' })
    );

    const sales = items.find((i) => i.id === 'act_sales');
    sales!.onRun();
    expect(openVoucherModal).toHaveBeenCalledWith('Sales');
  });

  it('runs all starter read-only audit checks in 1 click and displays scorecard results', async () => {
    const mockRun = vi.fn().mockImplementation(async (id: string) => (id === 'starter_neg_stock_opening' ? 3 : 0));
    render(<FullBooksAuditScorecard onRunCheck={mockRun} />);

    fireEvent.click(screen.getByRole('button', { name: /Run Full Books Audit/i }));

    await waitFor(() => {
      expect(screen.getByText(/3 total finding\(s\) to review/)).toBeTruthy();
    });
    expect(mockRun).toHaveBeenCalledTimes(7);
  });
});
