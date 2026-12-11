// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MastersHeader } from '../src/components/masters/MastersHeader';
import { MastersLedgersTable } from '../src/components/masters/MastersTables';
import { ReportHeadingBar } from '../src/components/reports/ReportHeadingBar';

afterEach(() => {
  cleanup();
});

describe('UI/UX Phase 4: Pleasant Lists, Masters & Reports', () => {
  it('fixes tab hover contrast and uses primary CTA for New Ledger in MastersHeader', () => {
    render(
      <MastersHeader
        activeTab="stockTree"
        setActiveTab={vi.fn()}
        search=""
        setSearch={vi.fn()}
        companyName="Narmada Agencies"
        ledgersCount={12}
        groupsCount={28}
        stockItemsCount={4}
        unitsCount={3}
        categoriesCount={2}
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

    const newLedgerBtn = screen.getByRole('button', { name: /New Ledger \(Alt\+C\)/i });
    expect(newLedgerBtn.className).toContain('bg-accent');
    expect(newLedgerBtn.className).toContain('text-accent-fg');

    const ledgersTab = screen.getByRole('button', { name: /Ledgers \(12\)/i });
    expect(ledgersTab.className).not.toContain('hover:text-accent-fg');
    expect(ledgersTab.className).toContain('hover:text-fg');
  });

  it('shows quick Statement action on ledger rows in MastersLedgersTable and rounded ReportHeadingBar', () => {
    const onViewRegister = vi.fn();
    render(
      <MastersLedgersTable
        ledgers={[
          {
            id: 'l1',
            name: 'Patel Traders',
            groupId: 'grp_debtors',
            groupName: 'Sundry Debtors',
            openingBalancePaise: 150000,
            openingBalanceType: 'Dr',
            gstin: '27ABCDE1234F1Z5',
            state: 'Maharashtra',
            stateCode: '27'
          } as any
        ]}
        onEsc={vi.fn()}
        onViewRegister={onViewRegister}
      />
    );

    const stmtBtn = screen.getByTitle('Ledger Vouchers & Monthly Summary');
    fireEvent.click(stmtBtn);
    expect(onViewRegister).toHaveBeenCalledTimes(1);

    const { container } = render(
      <ReportHeadingBar
        title="Balance Sheet"
        companyName="Narmada Agencies"
        toDate="2027-03-31"
        onBack={vi.fn()}
        onChangePeriod={vi.fn()}
      />
    );
    expect((container.firstElementChild as HTMLElement).className).toContain('rounded-xl');
  });
});
