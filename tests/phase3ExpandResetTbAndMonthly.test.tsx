// @vitest-environment jsdom
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useReportExpansion } from '../src/hooks/useReportExpansion';
import { TrialBalanceTable } from '../src/components/reports/TrialBalanceTable';
import { TrialBalanceStatusBar } from '../src/components/reports/TrialBalanceStatusBar';
import { LedgerMonthlySummaryView } from '../src/components/reports/LedgerMonthlySummaryView';
import { DEFAULT_REPORT_F12_CONFIG } from '../src/shared/reportF12Config';
import type { TrialBalanceReport } from '../src/types/reportTypes';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const ExpansionProbe: React.FC = () => {
  const [isDetailed, setIsDetailed] = useState(false);
  const { expandedKeys, toggleKey, collapseOneFromDetailed } = useReportExpansion(
    'tab_probe',
    'expandedLines',
    isDetailed
  );

  return (
    <div>
      <div data-testid="expanded-list">{Array.from(expandedKeys).sort().join(',')}</div>
      <div data-testid="detailed-flag">{String(isDetailed)}</div>
      <button type="button" onClick={() => toggleKey('grp_a')}>Toggle A</button>
      <button type="button" onClick={() => toggleKey('grp_b')}>Toggle B</button>
      <button type="button" onClick={() => setIsDetailed((d) => !d)}>Toggle Detailed</button>
      <button
        type="button"
        onClick={() => collapseOneFromDetailed(['grp_b', 'grp_c'], () => setIsDetailed(false))}
      >
        Collapse One From Detailed
      </button>
    </div>
  );
};

describe('Phase 3: Universal Expand/Collapse Reset, Trial Balance Opening Diff & Monthly Summary', () => {
  it('resets all manually expanded keys when toggling Detailed/Summarized while preserving single-row collapse from Detailed', () => {
    render(<ExpansionProbe />);

    fireEvent.click(screen.getByRole('button', { name: 'Toggle A' }));
    fireEvent.click(screen.getByRole('button', { name: 'Toggle B' }));
    expect(screen.getByTestId('expanded-list').textContent).toBe('grp_a,grp_b');

    // Switch to Detailed -> resets manual expansions
    fireEvent.click(screen.getByRole('button', { name: 'Toggle Detailed' }));
    expect(screen.getByTestId('detailed-flag').textContent).toBe('true');
    expect(screen.getByTestId('expanded-list').textContent).toBe('');

    // Collapsing one row from Detailed keeps the remaining expanded keys
    fireEvent.click(screen.getByRole('button', { name: 'Collapse One From Detailed' }));
    expect(screen.getByTestId('detailed-flag').textContent).toBe('false');
    expect(screen.getByTestId('expanded-list').textContent).toBe('grp_b,grp_c');

    // Toggling Detailed again clears everything cleanly
    fireEvent.click(screen.getByRole('button', { name: 'Toggle Detailed' }));
    expect(screen.getByTestId('expanded-list').textContent).toBe('');
  });

  it('shows Difference in opening balances row and balances Grand Totals when only opening balances differ', () => {
    const report: TrialBalanceReport = {
      items: [
        {
          ledgerId: 'l1',
          ledgerName: 'Cash',
          groupId: 'g1',
          groupName: 'Cash-in-Hand',
          openingPaise: 100000,
          openingType: 'Dr',
          debitPaise: 50000,
          creditPaise: 0,
          closingDrPaise: 150000,
          closingCrPaise: 0
        },
        {
          ledgerId: 'l2',
          ledgerName: 'Capital A/c',
          groupId: 'g2',
          groupName: 'Capital Account',
          openingPaise: 673216,
          openingType: 'Cr',
          debitPaise: 0,
          creditPaise: 50000,
          closingDrPaise: 0,
          closingCrPaise: 723216
        }
      ],
      totalOpeningDrPaise: 100000,
      totalOpeningCrPaise: 673216,
      totalDebitPaise: 50000,
      totalCreditPaise: 50000,
      totalClosingDrPaise: 150000,
      totalClosingCrPaise: 723216,
      isBalanced: false,
      diagnostics: {
        openingDiffPaise: -573216,
        closingDiffPaise: -573216,
        unbalancedVoucherCount: 0,
        voucherSamples: [],
        suspenseCount: 0,
        suspenseBalancePaise: 0,
        stockItemsOpeningValuePaise: 0,
        stockInHandLedgerOpeningPaise: 0
      }
    };

    render(
      <div>
        <TrialBalanceStatusBar
          report={report}
          filteredCount={2}
          onOpenDiagnose={vi.fn()}
          onSwitchPeriod={vi.fn()}
        />
        <TrialBalanceTable
          items={report.items}
          cfg={{ ...DEFAULT_REPORT_F12_CONFIG.trialBalance, viewMode: 'ledger' }}
          expandedGroups={new Set()}
          onToggleGroup={vi.fn()}
          onDrillLedger={vi.fn()}
          onBack={vi.fn()}
          totals={report}
        />
      </div>
    );

    expect(screen.getAllByText(/Difference in opening balances/i).length).toBe(2);
    expect(screen.queryByText(/Trial Balance is Unbalanced/i)).toBeNull();
    expect(screen.getAllByText(/7,232\.16/).length).toBeGreaterThanOrEqual(2);
  });

  it('keeps red Trial Balance is Unbalanced alert when vouchers themselves are unbalanced', () => {
    const corruptReport: TrialBalanceReport = {
      items: [],
      totalOpeningDrPaise: 0,
      totalOpeningCrPaise: 0,
      totalDebitPaise: 10000,
      totalCreditPaise: 5000,
      totalClosingDrPaise: 10000,
      totalClosingCrPaise: 5000,
      isBalanced: false
    };

    render(
      <TrialBalanceStatusBar
        report={corruptReport}
        filteredCount={0}
        onOpenDiagnose={vi.fn()}
        onSwitchPeriod={vi.fn()}
      />
    );
    expect(screen.getByText(/Trial Balance is Unbalanced/i)).toBeTruthy();
  });

  it('renders all 12 months cleanly in LedgerMonthlySummaryView with Opening Balance, Grand Total, and chart', () => {
    const months = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'].map((m, i) => ({
      monthKey: `2025-${String(i + 1).padStart(2, '0')}`,
      monthLabel: `${m} ${i < 9 ? 2025 : 2026}`,
      debitPaise: 100000 + i * 5000,
      creditPaise: 50000,
      closingPaise: 50000 * (i + 1)
    }));

    render(
      <LedgerMonthlySummaryView
        monthly={months}
        openingPaise={0}
        closingPaise={600000}
        onDrillMonth={vi.fn()}
      />
    );

    expect(screen.getByText('Opening Balance')).toBeTruthy();
    expect(screen.getByText(/Apr 2025/)).toBeTruthy();
    expect(screen.getByText(/Mar 2026/)).toBeTruthy();
    expect(screen.getByText(/Grand Total/i)).toBeTruthy();
    expect(screen.getByLabelText('Monthly Activity Column Chart')).toBeTruthy();
  });
});
