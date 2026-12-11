/**
 * LekhaPro: Phase 8B — Reusable "Change View" Control (Ctrl+H)
 * Provides Period Views (Daily..Yearly), Voucher Type filter (All Items + types),
 * and Related Reports navigation. Keyboard & mouse accessible.
 * Rule: Strictly <= 300 lines. Semantic theme tokens only.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Check, Layers, X } from 'lucide-react';
import type { PeriodGranularity } from '../../../electron/engine/reports/periodBucketDates';
import { matchesShortcut, SHORTCUT_DEFINITIONS } from '../../shortcuts/shortcutMap';

export interface RelatedReportLink {
  id: string;
  label: string;
  description?: string;
  onOpen: () => void;
}

export const PERIOD_VIEW_OPTIONS: Array<{ value: PeriodGranularity; label: string }> = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'fortnightly', label: 'Fortnightly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'half_yearly', label: 'Half-Yearly' },
  { value: 'yearly', label: 'Yearly' }
];

export const VOUCHER_TYPE_FILTER_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'All Items' },
  { value: 'Sales', label: 'Sales' },
  { value: 'Purchase', label: 'Purchase' },
  { value: 'Receipt', label: 'Receipt' },
  { value: 'Payment', label: 'Payment' },
  { value: 'Contra', label: 'Contra' },
  { value: 'Journal', label: 'Journal' },
  { value: 'Credit Note', label: 'Credit Note' },
  { value: 'Debit Note', label: 'Debit Note' },
  { value: 'Delivery Note', label: 'Delivery Note' },
  { value: 'Receipt Note', label: 'Receipt Note' },
  { value: 'Stock Journal', label: 'Stock Journal' }
];

interface ChangeViewControlProps {
  granularity: PeriodGranularity;
  voucherType: string;
  onChangeGranularity: (g: PeriodGranularity) => void;
  onChangeVoucherType: (vt: string) => void;
  relatedReports?: RelatedReportLink[];
  showVoucherTypeFilter?: boolean;
}

export const ChangeViewControl: React.FC<ChangeViewControlProps> = ({
  granularity,
  voucherType,
  onChangeGranularity,
  onChangeVoucherType,
  relatedReports = [],
  showVoucherTypeFilter = true
}) => {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const def = SHORTCUT_DEFINITIONS.find((s) => s.id === 'report_change_view');
    const onKey = (e: KeyboardEvent) => {
      if (def && matchesShortcut(e, def)) {
        e.preventDefault();
        e.stopPropagation();
        setOpen((v) => !v);
      } else if (open && e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  const activeLabel = PERIOD_VIEW_OPTIONS.find((p) => p.value === granularity)?.label || 'Monthly';

  return (
    <div className="relative inline-block">
      <button
        type="button"
        data-testid="change-view-btn"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-line hover:border-accent text-xs font-semibold text-fg"
      >
        <Layers className="w-3.5 h-3.5 text-accent" />
        <span>Change View: {activeLabel}</span>
        {voucherType && <span className="px-1.5 py-0.5 rounded bg-accent-soft text-accent">{voucherType}</span>}
        <kbd className="ml-1 px-1 py-0.5 rounded bg-app border border-line text-[10px] font-mono text-fg-muted">Ctrl+H</kbd>
      </button>

      {open && (
        <div
          className="fixed inset-x-0 inset-y-0 z-50 bg-overlay/40 flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Change View"
            onClick={(e) => e.stopPropagation()}
            className="bg-surface border border-line rounded-xl shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden text-xs"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-line bg-surface-subtle">
              <div className="flex items-center gap-2 font-bold text-fg text-sm">
                <Layers className="w-4 h-4 text-accent" />
                <span>Change View</span>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close Change View" className="p-1 rounded hover:bg-app text-fg-secondary">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4 overflow-auto">
              <div>
                <div className="font-bold text-fg-secondary uppercase tracking-wide mb-2">Period Views</div>
                <ul className="space-y-1">
                  {PERIOD_VIEW_OPTIONS.map((opt) => {
                    const selected = opt.value === granularity;
                    return (
                      <li key={opt.value}>
                        <button
                          type="button"
                          onClick={() => { onChangeGranularity(opt.value); setOpen(false); }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition ${
                            selected ? 'bg-accent text-accent-fg font-semibold' : 'hover:bg-app text-fg'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {selected && <Check className="w-3.5 h-3.5" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {showVoucherTypeFilter && (
                <div>
                  <div className="font-bold text-fg-secondary uppercase tracking-wide mb-2">Voucher Type</div>
                  <ul className="space-y-1 max-h-64 overflow-auto">
                    {VOUCHER_TYPE_FILTER_OPTIONS.map((opt) => {
                      const selected = opt.value === voucherType;
                      return (
                        <li key={opt.value || 'all'}>
                          <button
                            type="button"
                            onClick={() => { onChangeVoucherType(opt.value); setOpen(false); }}
                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition ${
                              selected ? 'bg-accent text-accent-fg font-semibold' : 'hover:bg-app text-fg'
                            }`}
                          >
                            <span>{opt.label}</span>
                            {selected && <Check className="w-3.5 h-3.5" />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div>
                <div className="font-bold text-fg-secondary uppercase tracking-wide mb-2">Related Reports</div>
                {relatedReports.length === 0 ? (
                  <p className="text-fg-muted">No related reports for this screen.</p>
                ) : (
                  <ul className="space-y-1">
                    {relatedReports.map((rel) => (
                      <li key={rel.id}>
                        <button
                          type="button"
                          onClick={() => { setOpen(false); rel.onOpen(); }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-app text-fg border border-transparent hover:border-line"
                        >
                          <div className="font-semibold text-accent">{rel.label}</div>
                          {rel.description && <div className="text-fg-muted">{rel.description}</div>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
