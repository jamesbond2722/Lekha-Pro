import React from 'react';
import type { LedgerMonthlyRow } from '../../../electron/engine/reports/ledgerStatementEngine';
import { MonthlyChart } from '../common/charts/MonthlyChart';

interface Props {
  monthly: LedgerMonthlyRow[];
  onDrillMonth: (m: LedgerMonthlyRow) => void;
  visible?: boolean;
  onToggleVisible?: () => void;
}

/** Compatibility wrapper around the shared Phase P3/P4 MonthlyChart. */
export const MonthlyTrendBarChart: React.FC<Props> = ({
  monthly,
  onDrillMonth,
  visible = true
}) => {
  if (!visible || monthly.length === 0) return null;
  return (
    <MonthlyChart
      title="Monthly Trend"
      data={monthly.map((m) => ({
        monthKey: m.monthKey,
        monthLabel: m.monthLabel,
        debitPaise: m.debitPaise || 0,
        creditPaise: m.creditPaise || 0,
        closingPaise: m.closingPaise
      }))}
      onSelectMonth={(d) => {
        const found = monthly.find((m) => m.monthKey === d.monthKey);
        if (found) onDrillMonth(found);
      }}
    />
  );
};
