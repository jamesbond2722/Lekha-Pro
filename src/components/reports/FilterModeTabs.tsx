import React from 'react';
import type { FilterFieldKey, MultiFilterSpec } from '../../shared/reportMultiFilter';

export type SmartFilterTab = 'basic' | 'multi';

interface FilterModeTabsProps {
  mode: SmartFilterTab;
  onModeChange: (m: SmartFilterTab) => void;
  basicQuery: string;
  onBasicQueryChange: (q: string) => void;
  onApplyPreset: (spec: MultiFilterSpec) => void;
  fields: Array<{ key: FilterFieldKey; label: string }>;
}

export const FilterModeTabs: React.FC<FilterModeTabsProps> = ({
  mode,
  onModeChange,
  basicQuery,
  onBasicQueryChange,
  onApplyPreset,
  fields
}) => {
  const hasClosingQty = fields.some((f) => f.key === 'closingQty');
  const hasHsn = fields.some((f) => f.key === 'hsn');

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 border-b border-line pb-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onModeChange('basic')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
              mode === 'basic'
                ? 'bg-accent text-accent-fg border-accent'
                : 'bg-surface-subtle text-fg-secondary border-line hover:text-fg'
            }`}
          >
            F5: Basic Filter
          </button>
          <button
            type="button"
            onClick={() => onModeChange('multi')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
              mode === 'multi'
                ? 'bg-accent text-accent-fg border-accent'
                : 'bg-surface-subtle text-fg-secondary border-line hover:text-fg'
            }`}
          >
            F6: Multi-Filter
          </button>
        </div>
        <span className="text-[11px] font-mono text-fg-muted">F5 Basic · F6 Multi</span>
      </div>

      {mode === 'basic' && (
        <div className="space-y-2.5">
          <div>
            <label className="block text-xs font-semibold text-fg-secondary mb-1">
              Quick Filter (matches Name, Group, Voucher No., Narration, HSN)
            </label>
            <input
              type="text"
              autoFocus
              value={basicQuery}
              onChange={(e) => onBasicQueryChange(e.target.value)}
              placeholder="Type text to filter and press Enter..."
              className="w-full bg-app border border-line rounded-lg px-3 py-1.5 text-xs text-fg focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-fg-muted font-medium">Quick Presets:</span>
            {hasClosingQty && (
              <button
                type="button"
                onClick={() =>
                  onApplyPreset({
                    combinator: 'AND',
                    quickText: '',
                    hideZero: false,
                    rules: [{ id: 'p_neg', field: 'closingQty', operator: 'lt', value: '0', valueTo: '' }]
                  })
                }
                className="px-2 py-0.5 rounded-full border border-danger/40 bg-[var(--danger-soft)] text-danger font-semibold hover:opacity-90"
              >
                Negative Stock (&lt; 0)
              </button>
            )}
            {hasClosingQty && (
              <button
                type="button"
                onClick={() =>
                  onApplyPreset({
                    combinator: 'AND',
                    quickText: '',
                    hideZero: false,
                    rules: [{ id: 'p_zero', field: 'closingQty', operator: 'eq', value: '0', valueTo: '' }]
                  })
                }
                className="px-2 py-0.5 rounded-full border border-line bg-surface-subtle text-fg-secondary hover:border-accent"
              >
                Zero Stock (= 0)
              </button>
            )}
            {hasHsn && (
              <button
                type="button"
                onClick={() =>
                  onApplyPreset({
                    combinator: 'AND',
                    quickText: '',
                    hideZero: false,
                    rules: [{ id: 'p_hsn', field: 'hsn', operator: 'eq', value: '', valueTo: '' }]
                  })
                }
                className="px-2 py-0.5 rounded-full border border-warning/40 bg-warning/10 text-warning font-semibold"
              >
                Missing HSN
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                onApplyPreset({
                  combinator: 'AND',
                  quickText: '',
                  hideZero: false,
                  rules: [{ id: 'p_50k', field: 'amount', operator: 'gt', value: '50000', valueTo: '' }]
                })
              }
              className="px-2 py-0.5 rounded-full border border-line bg-surface-subtle text-fg-secondary hover:border-accent"
            >
              High Value (&gt; ₹50,000)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
