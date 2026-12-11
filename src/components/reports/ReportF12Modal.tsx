import React, { useRef } from 'react';
import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useReportConfig, type ReportConfigSection } from '../../context/ReportConfigContext';
import { SCALE_UNIT_LABELS, type ReportScaleFactor } from '../../utils/formatters';
import { useConfigKeyNavigation } from '../../hooks/useConfigKeyNavigation';
import { useTranslation } from '../../i18n/LanguageContext';
import { ReportF12ExtraSections } from './ReportF12ExtraSections';
import { OptionRow } from './ReportF12OptionRow';
import { ModalShell } from '../common/ModalShell';

const SECTION_TITLES: Record<ReportConfigSection, string> = {
  trialBalance: 'Trial Balance Configuration (F12)',
  balanceSheet: 'Balance Sheet Configuration (F12)',
  pnl: 'Profit & Loss Configuration (F12)',
  ledgerStatement: 'Ledger Display Configuration (F12)',
  daybook: 'Day Book Configuration (F12)',
  stockSummary: 'Stock Summary Configuration (F12)',
  billsOutstanding: 'Bills Outstanding Configuration (F12)'
};

const ToggleRow: React.FC<{
  label: string;
  hint?: string;
  checked: boolean;
  onToggle: () => void;
}> = ({ label, hint, checked, onToggle }) => {
  const { tr } = useTranslation();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-line bg-app hover:border-accent focus:border-accent focus:bg-accent-soft/20 focus:outline-none focus:ring-2 focus:ring-accent text-left transition"
    >
      <div>
        <div className="text-xs font-semibold text-fg">{tr(label)}</div>
        {hint && <div className="text-[11px] text-fg-muted">{tr(hint)}</div>}
      </div>
      <span
        className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded border ${
          checked ? 'bg-accent text-accent-fg border-accent' : 'bg-surface text-fg-muted border-line'
        }`}
      >
        {tr(checked ? 'Yes' : 'No')}
      </span>
    </button>
  );
};

const ScaleSelect: React.FC<{ value: ReportScaleFactor; onChange: (v: ReportScaleFactor) => void }> = ({
  value,
  onChange
}) => (
  <OptionRow
    label="Scale Factor for Values"
    hint="Display figures in Actuals, Hundreds, Thousands, Lakhs, or Crores (←/→ or click)"
    value={value}
    options={(Object.keys(SCALE_UNIT_LABELS) as ReportScaleFactor[]).map((k) => ({
      value: k,
      label:
        k === 'actual'
          ? 'Actual'
          : k === 'hundreds'
            ? 'Hundreds'
            : k === 'thousands'
              ? 'Thousands'
              : k === 'lakhs'
                ? 'Lakhs'
                : 'Crores'
    }))}
    onChange={onChange}
  />
);

export const ReportF12Modal: React.FC = () => {
  const { setActiveView } = useApp();
  const { config, activeF12Section, closeF12, updateSection, resetSection } = useReportConfig();
  const { tr } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);

  const { handleKeyDown } = useConfigKeyNavigation({
    containerRef: listRef,
    enabled: Boolean(activeF12Section),
    onConfirm: closeF12,
    autoFocusFirst: true
  });

  if (!activeF12Section) return null;

  const tb = config.trialBalance;
  const bs = config.balanceSheet;
  const pnl = config.pnl;
  const led = config.ledgerStatement;
  const dbk = config.daybook;

  return (
    <ModalShell
      isOpen={Boolean(activeF12Section)}
      onDismiss={closeF12}
      onConfirm={closeF12}
      ariaLabel={tr(SECTION_TITLES[activeF12Section])}
      maxWidthClass="max-w-lg"
      panelClassName="border-2 border-accent"
      bodyClassName="flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      <div ref={listRef} onKeyDown={handleKeyDown} className="flex-1 min-h-0 flex flex-col overflow-hidden text-fg">
        <div className="bg-app px-4 py-3 border-b border-line flex items-center justify-between gap-2 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-accent" />
              <h2 className="text-sm font-bold font-mono uppercase tracking-wider">
                {tr(SECTION_TITLES[activeF12Section])}
              </h2>
            </div>
            <p className="text-[11px] text-fg-muted mt-0.5">{tr('↑↓ move (including Done) · Home/End first/last · ←→ switch option · Y/N toggle · Enter next · Backspace back')}</p>
          </div>
          <button type="button" tabIndex={-1} onClick={closeF12} className="text-fg-muted hover:text-fg p-1 shrink-0" title="Close (Esc)">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2 max-h-[70vh] overflow-y-auto">
          {activeF12Section === 'trialBalance' && (
            <>
              <OptionRow
                label="Presentation Format"
                hint="Switch with ←/→ or mouse click"
                value={tb.viewMode}
                options={[
                  { value: 'group', label: 'Group-wise Summary' },
                  { value: 'ledger', label: 'Ledger-wise Flat' }
                ]}
                onChange={(viewMode) => updateSection('trialBalance', { viewMode })}
              />
              <ToggleRow label="Detailed Format (Expand All Ledgers)" checked={tb.isDetailed} onToggle={() => updateSection('trialBalance', { isDetailed: !tb.isDetailed })} />
              <ToggleRow label="Show Opening Balances" hint="Display Opening Dr / Cr balances before period start" checked={tb.showOpening} onToggle={() => updateSection('trialBalance', { showOpening: !tb.showOpening })} />
              <ToggleRow label="Show Transactions (Debit & Credit)" checked={tb.showTransactions} onToggle={() => updateSection('trialBalance', { showTransactions: !tb.showTransactions })} />
              <ToggleRow label="Show Nett Transactions Only" hint="Net Debit vs Credit movement instead of gross totals" checked={tb.nettTransactionsOnly} onToggle={() => updateSection('trialBalance', { nettTransactionsOnly: !tb.nettTransactionsOnly })} />
              <ToggleRow label="Show Closing Balances" checked={tb.showClosing} onToggle={() => updateSection('trialBalance', { showClosing: !tb.showClosing })} />
              <ToggleRow label="Include Zero Balance Ledgers" checked={tb.showZeroBalances} onToggle={() => updateSection('trialBalance', { showZeroBalances: !tb.showZeroBalances })} />
              <ScaleSelect value={tb.scale} onChange={(scale) => updateSection('trialBalance', { scale })} />
            </>
          )}

          {activeF12Section === 'balanceSheet' && (
            <>
              <OptionRow
                label="Statement Format"
                value={bs.format}
                options={[
                  { value: 'icai', label: 'Vertical (ICAI)' },
                  { value: 'tformat', label: 'Classic View (Two-Sided)' }
                ]}
                onChange={(format) => updateSection('balanceSheet', { format })}
              />
              <ToggleRow label="Detailed Format (Expand Ledger Breakdown)" checked={bs.isDetailed} onToggle={() => updateSection('balanceSheet', { isDetailed: !bs.isDetailed })} />
              <ToggleRow label="Show Percentages (% of Total)" checked={bs.showPercentages} onToggle={() => updateSection('balanceSheet', { showPercentages: !bs.showPercentages })} />
              <ToggleRow label="Show Previous Period Column" checked={bs.showPreviousPeriod} onToggle={() => updateSection('balanceSheet', { showPreviousPeriod: !bs.showPreviousPeriod })} />
              <ToggleRow label="Show Working Capital Strip (CA - CL)" checked={bs.showWorkingCapital} onToggle={() => updateSection('balanceSheet', { showWorkingCapital: !bs.showWorkingCapital })} />
              <ToggleRow label="Show Zero Value Heads" checked={bs.showZeroLines} onToggle={() => updateSection('balanceSheet', { showZeroLines: !bs.showZeroLines })} />
              <ScaleSelect value={bs.scale} onChange={(scale) => updateSection('balanceSheet', { scale })} />
            </>
          )}

          {activeF12Section === 'pnl' && (
            <>
              <OptionRow
                label="Statement Format"
                value={pnl.format}
                options={[
                  { value: 'icai', label: 'Vertical (ICAI P&L)' },
                  { value: 'tformat', label: 'Classic View (Two-Sided)' }
                ]}
                onChange={(format) => updateSection('pnl', { format })}
              />
              <ToggleRow label="Detailed Format (Show Ledger Breakdown)" checked={pnl.isDetailed} onToggle={() => updateSection('pnl', { isDetailed: !pnl.isDetailed })} />
              <ToggleRow label="Show Percentages (% of Revenue)" checked={pnl.showPercentages} onToggle={() => updateSection('pnl', { showPercentages: !pnl.showPercentages })} />
              <ToggleRow label="Show Previous Period Column" checked={pnl.showPreviousPeriod ?? true} onToggle={() => updateSection('pnl', { showPreviousPeriod: !(pnl.showPreviousPeriod ?? true) })} />
              <ToggleRow label="Show Opening & Closing Stock Breakup" checked={pnl.showStockBreakup} onToggle={() => updateSection('pnl', { showStockBreakup: !pnl.showStockBreakup })} />
              <ToggleRow label="Show Zero Value Heads" checked={pnl.showZeroLines} onToggle={() => updateSection('pnl', { showZeroLines: !pnl.showZeroLines })} />
              <ScaleSelect value={pnl.scale} onChange={(scale) => updateSection('pnl', { scale })} />
            </>
          )}

          {activeF12Section === 'ledgerStatement' && (
            <>
              <OptionRow
                label="Ledger View Mode"
                value={led.viewMode}
                options={[
                  { value: 'vouchers', label: 'Vouchers' },
                  { value: 'monthly', label: 'Monthly Summary' }
                ]}
                onChange={(viewMode) => updateSection('ledgerStatement', { viewMode })}
              />
              <ToggleRow label="Detailed Format (Show Full Entries & Narration)" checked={led.isDetailed} onToggle={() => updateSection('ledgerStatement', { isDetailed: !led.isDetailed })} />
              <ToggleRow label="Show Running Balance (Dr / Cr)" checked={led.showRunningBalance} onToggle={() => updateSection('ledgerStatement', { showRunningBalance: !led.showRunningBalance })} />
              <ToggleRow label="Show Voucher Narration" checked={led.showNarration} onToggle={() => updateSection('ledgerStatement', { showNarration: !led.showNarration })} />
              <ToggleRow label="Show Voucher Number Column" checked={led.showVoucherNo} onToggle={() => updateSection('ledgerStatement', { showVoucherNo: !led.showVoucherNo })} />
              <OptionRow
                label="Sorting Method"
                value={led.sortOrder}
                options={[
                  { value: 'date_asc', label: 'Oldest' },
                  { value: 'date_desc', label: 'Newest' },
                  { value: 'amount_desc', label: 'Highest ₹' },
                  { value: 'vch_asc', label: 'Vch No' }
                ]}
                onChange={(sortOrder) => updateSection('ledgerStatement', { sortOrder })}
              />
            </>
          )}

          {activeF12Section === 'daybook' && (
            <>
              <ToggleRow label="Detailed Format (Show All Dr/Cr Entries)" checked={dbk.isDetailed} onToggle={() => updateSection('daybook', { isDetailed: !dbk.isDetailed })} />
              <ToggleRow label="Show Narration Column" checked={dbk.showNarration} onToggle={() => updateSection('daybook', { showNarration: !dbk.showNarration })} />
              <ToggleRow label="Include Cancelled Vouchers" checked={dbk.showCancelled} onToggle={() => updateSection('daybook', { showCancelled: !dbk.showCancelled })} />
              <OptionRow
                label="Sorting Method"
                value={dbk.sortOrder}
                options={[
                  { value: 'date_asc', label: 'Oldest' },
                  { value: 'date_desc', label: 'Newest' },
                  { value: 'amount_desc', label: 'Highest ₹' }
                ]}
                onChange={(sortOrder) => updateSection('daybook', { sortOrder })}
              />
            </>
          )}

          <ReportF12ExtraSections
            section={activeF12Section}
            config={config}
            updateSection={updateSection}
            ToggleRow={ToggleRow}
          />
        </div>

        <div className="bg-app px-4 py-2.5 border-t border-line flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-config-action="true"
              onClick={() => resetSection(activeF12Section)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-line bg-surface hover:border-accent focus:outline-none focus:ring-2 focus:ring-accent text-fg-muted hover:text-fg"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{tr('Reset')}</span>
            </button>
            <button
              type="button"
              data-config-action="true"
              onClick={() => { closeF12(); setActiveView('configure'); }}
              className="text-accent hover:underline font-mono px-1.5 py-1 rounded focus:outline-none focus:ring-2 focus:ring-accent"
            >
              {tr('Global Voucher Settings…')}
            </button>
          </div>
          <button
            type="button"
            data-config-action="true"
            onClick={closeF12}
            className="px-4 py-1.5 rounded bg-accent text-accent-fg font-bold focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-1"
          >
            {tr('Done (Esc / Ctrl+Enter)')}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
