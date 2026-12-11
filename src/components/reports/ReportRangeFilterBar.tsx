import React, { useRef, useState } from 'react';
import { Filter, RotateCcw, Search } from 'lucide-react';
import {
  EMPTY_REPORT_CRITERIA,
  type AmountOp,
  type DrCrFilter,
  type ReportRangeCriteria,
  type TextMatchMode
} from '../../shared/reportFilterUtils';
import { useShortcut } from '../../shortcuts/useShortcut';
import { useTranslation } from '../../i18n/LanguageContext';
import { NumericTextInput } from '../common/inputs';

interface Props {
  criteria: ReportRangeCriteria;
  onChange: (next: ReportRangeCriteria) => void;
  placeholder?: string;
  groups?: string[];
  showDrCr?: boolean;
  showAmountFilter?: boolean;
  zeroLabel?: string;
  rightSlot?: React.ReactNode;
}

export const ReportRangeFilterBar: React.FC<Props> = ({
  criteria,
  onChange,
  placeholder = 'Filter by name... (Ctrl+F)',
  groups,
  showDrCr = false,
  showAmountFilter = true,
  zeroLabel = 'Hide ₹0 Balances',
  rightSlot
}) => {
  const { tr, tm } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useShortcut({
    scope: 'report',
    handlers: {
      focus_report_search: () => {
        window.dispatchEvent(new CustomEvent('lekhapro_report_multi_filter'));
      }
    }
  });

  const activeCount = [
    criteria.query.trim() !== '',
    criteria.groupName !== 'ALL',
    criteria.drCr !== 'ALL',
    criteria.amountOp !== 'any',
    criteria.hideZero
  ].filter(Boolean).length;

  return (
    <div className="print:hidden shrink-0 bg-surface border border-line rounded-xl px-3 py-1.5 space-y-1.5 text-xs shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-fg-muted" />
          <input
            ref={searchRef}
            type="text"
            aria-label="Filter report entries"
            value={criteria.query}
            onChange={(e) => onChange({ ...criteria, query: e.target.value })}
            placeholder={tr(placeholder)}
            className="w-full bg-surface-subtle border border-line focus:border-accent rounded-lg pl-8 pr-2.5 py-1 text-xs text-fg focus:outline-none"
          />
        </div>

        <select
          aria-label="Text match rule"
          value={criteria.textMode}
          onChange={(e) => onChange({ ...criteria, textMode: e.target.value as TextMatchMode })}
          className="bg-surface-subtle border border-line rounded-lg px-2 py-1 text-xs text-fg"
        >
          <option value="contains">{tr('Contains')}</option>
          <option value="startsWith">{tr('Starts With')}</option>
          <option value="exact">{tr('Exact Match')}</option>
        </select>

        {groups && groups.length > 0 && (
          <select
            aria-label="Filter by group"
            value={criteria.groupName}
            onChange={(e) => onChange({ ...criteria, groupName: e.target.value })}
            className="bg-surface-subtle border border-line rounded-lg px-2 py-1 text-xs text-fg max-w-[165px]"
          >
            <option value="ALL">{tr('All Groups')}</option>
            {groups.map((g) => (
              <option key={g} value={g}>{tm(g)}</option>
            ))}
          </select>
        )}

        <label className="inline-flex items-center gap-1.5 cursor-pointer px-2 py-1 rounded-lg border border-line bg-surface-subtle text-fg">
          <input
            type="checkbox"
            checked={criteria.hideZero}
            onChange={(e) => onChange({ ...criteria, hideZero: e.target.checked })}
          />
          <span>{tr(zeroLabel)}</span>
        </label>

        {(showDrCr || showAmountFilter) && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border font-medium ${
              expanded || criteria.amountOp !== 'any' || criteria.drCr !== 'ALL'
                ? 'border-accent bg-accent-soft text-accent font-semibold'
                : 'border-line bg-surface-subtle text-fg-secondary hover:text-fg'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>{tr('Range Filter')}{activeCount > 0 ? ` (${activeCount})` : ''}</span>
          </button>
        )}

        {activeCount > 0 && (
          <button
            type="button"
            onClick={() => onChange(EMPTY_REPORT_CRITERIA)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-line text-fg-muted hover:text-fg"
            title="Clear all filters"
          >
            <RotateCcw className="w-3 h-3" /> {tr('Reset')}
          </button>
        )}

        {rightSlot && <div className="ml-auto flex items-center">{rightSlot}</div>}
      </div>

      {expanded && (
        <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-line">
          {showDrCr && (
            <div className="flex items-center gap-1">
              <span className="text-fg-muted">{tr('Side:')}:</span>
              {(['ALL', 'Dr', 'Cr'] as DrCrFilter[]).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => onChange({ ...criteria, drCr: side })}
                  className={`px-2 py-0.5 rounded border font-mono ${
                    criteria.drCr === side
                      ? 'bg-accent text-accent-fg border-accent font-bold'
                      : 'bg-app border-line text-fg-muted'
                  }`}
                >
                  {side}
                </button>
              ))}
            </div>
          )}

          {showAmountFilter && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-fg-muted">{tr('Amount (₹):')}</span>
              <select
                aria-label="Amount filter rule"
                value={criteria.amountOp}
                onChange={(e) => onChange({ ...criteria, amountOp: e.target.value as AmountOp })}
                className="bg-app border border-line rounded px-2 py-1 text-xs text-fg"
              >
                <option value="any">{tr('Any Amount')}</option>
                <option value="gt">{tr('Greater than (> )')}</option>
                <option value="lt">{tr('Less than (<)')}</option>
                <option value="eq">{tr('Equal to (=)')}</option>
                <option value="between">{tr('Between')}</option>
              </select>
              {criteria.amountOp !== 'any' && (
                <>
                  <NumericTextInput
                    maxDecimals={2}
                    aria-label="Filter minimum rupees"
                    value={criteria.minRupees}
                    onChange={(e) => onChange({ ...criteria, minRupees: e.target.value })}
                    placeholder={criteria.amountOp === 'between' ? 'Min ₹' : 'Amount ₹'}
                    className="w-24 bg-app border border-line rounded px-2 py-1 text-xs text-fg font-mono"
                  />
                  {criteria.amountOp === 'between' && (
                    <NumericTextInput
                      maxDecimals={2}
                      aria-label="Filter maximum rupees"
                      value={criteria.maxRupees}
                      onChange={(e) => onChange({ ...criteria, maxRupees: e.target.value })}
                      placeholder="Max ₹"
                      className="w-24 bg-app border border-line rounded px-2 py-1 text-xs text-fg font-mono"
                    />
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
