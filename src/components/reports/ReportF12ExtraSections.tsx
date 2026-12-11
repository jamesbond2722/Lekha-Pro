import React from 'react';
import type { AllReportF12Config } from '../../shared/reportF12Config';
import type { ReportConfigSection } from '../../context/ReportConfigContext';
import { OptionRow } from './ReportF12OptionRow';

interface Props {
  section: ReportConfigSection;
  config: AllReportF12Config;
  updateSection: <K extends ReportConfigSection>(section: K, patch: Partial<AllReportF12Config[K]>) => void;
  ToggleRow: React.FC<{ label: string; hint?: string; checked: boolean; onToggle: () => void }>;
}

export const ReportF12ExtraSections: React.FC<Props> = ({ section, config, updateSection, ToggleRow }) => {
  if (section === 'stockSummary') {
    const stk = config.stockSummary;
    return (
      <>
        <OptionRow
          label="Grouping View"
          hint="Use ←/→ or click to switch"
          value={stk.viewMode}
          options={[
            { value: 'group', label: 'Group-wise (F4)' },
            { value: 'item', label: 'Item-wise (F5)' }
          ]}
          onChange={(viewMode) => updateSection('stockSummary', { viewMode })}
        />
        <ToggleRow label="Detailed Format (Expand All Stock Groups)" checked={stk.isDetailed} onToggle={() => updateSection('stockSummary', { isDetailed: !stk.isDetailed })} />
        <ToggleRow label="Show Zero-Stock Items" checked={stk.showZeroItems} onToggle={() => updateSection('stockSummary', { showZeroItems: !stk.showZeroItems })} />
        <ToggleRow label="Show HSN / SAC Column" checked={stk.showHsn} onToggle={() => updateSection('stockSummary', { showHsn: !stk.showHsn })} />
        <ToggleRow label="Show Opening Stock Column" checked={stk.showOpening} onToggle={() => updateSection('stockSummary', { showOpening: !stk.showOpening })} />
        <ToggleRow label="Show Goods Inwards Column" checked={stk.showInwards} onToggle={() => updateSection('stockSummary', { showInwards: !stk.showInwards })} />
        <ToggleRow label="Show Goods Outwards Column" checked={stk.showOutwards} onToggle={() => updateSection('stockSummary', { showOutwards: !stk.showOutwards })} />
        <ToggleRow label="Show Closing Balance Column" checked={stk.showClosing} onToggle={() => updateSection('stockSummary', { showClosing: !stk.showClosing })} />
        <ToggleRow label="Show Average Rate Column" checked={stk.showAvgRate} onToggle={() => updateSection('stockSummary', { showAvgRate: !stk.showAvgRate })} />
        <ToggleRow label="Show Valuation Method Column" checked={stk.showValuationMethod} onToggle={() => updateSection('stockSummary', { showValuationMethod: !stk.showValuationMethod })} />
      </>
    );
  }

  if (section === 'billsOutstanding') {
    const bills = config.billsOutstanding;
    return (
      <>
        <ToggleRow label="Show Overdue Bills Only" checked={bills.showOverdueOnly} onToggle={() => updateSection('billsOutstanding', { showOverdueOnly: !bills.showOverdueOnly })} />
        <ToggleRow label="Include Cleared / Settled Bills" checked={bills.showCleared} onToggle={() => updateSection('billsOutstanding', { showCleared: !bills.showCleared })} />
        <OptionRow
          label="Sorting Method"
          hint="Use ←/→ or click to switch"
          value={bills.sortBy}
          options={[
            { value: 'due_asc', label: 'Overdue / Due Date' },
            { value: 'amount_desc', label: 'Highest Amount' },
            { value: 'party_asc', label: 'Party A-Z' }
          ]}
          onChange={(sortBy) => updateSection('billsOutstanding', { sortBy })}
        />
      </>
    );
  }

  return null;
};
