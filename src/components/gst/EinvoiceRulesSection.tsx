import React, { useState } from 'react';
import { Check, Edit3, Scale, ShieldCheck } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';
import { runDbQuery } from '../../services/dbBridge';
import type { ThresholdRow } from '../../../electron/engine/gst/applicabilityFacts';
import type { EinvoiceExemptCategory } from '../../shared/gstApplicability';

interface EinvoiceRulesSectionProps {
  thresholds: ThresholdRow[];
  exemptCategory?: EinvoiceExemptCategory;
  eInvoiceOverride?: boolean | null;
  onRefresh: () => void;
  onError: (msg: string) => void;
}

const EINVOICE_KEYS = new Set([
  'EINVOICE_TURNOVER_PAISE',
  'EINVOICE_REPORTING_WINDOW_DAYS',
  'EINVOICE_REPORTING_WINDOW_TURNOVER_PAISE',
  'EINVOICE_CANCEL_WINDOW_HOURS',
  'HSN_6_DIGIT_TURNOVER_PAISE'
]);

export const EinvoiceRulesSection: React.FC<EinvoiceRulesSectionProps> = ({
  thresholds,
  exemptCategory = 'none',
  eInvoiceOverride = null,
  onRefresh,
  onError
}) => {
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const [draftFrom, setDraftFrom] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [saving, setSaving] = useState(false);

  const rows = thresholds.filter((r) => EINVOICE_KEYS.has(r.key));

  const startEdit = (r: ThresholdRow) => {
    setEditingKey(r.key);
    setDraftValue(r.valueKind === 'paise' ? String(r.valuePaiseOrInt / 100) : String(r.valuePaiseOrInt));
    setDraftFrom(r.effectiveFrom);
    setDraftNote(r.note);
  };

  const handleSaveRule = async (r: ThresholdRow) => {
    const num = Number(draftValue);
    if (!Number.isFinite(num) || num < 0) {
      onError('Enter a valid non-negative number.');
      return;
    }
    setSaving(true);
    try {
      const valuePaiseOrInt = r.valueKind === 'paise' ? Math.round(num * 100) : Math.round(num);
      await runDbQuery('gst:saveThreshold', {
        key: r.key,
        valuePaiseOrInt,
        effectiveFrom: draftFrom || r.effectiveFrom,
        note: draftNote.trim() || r.note
      });
      setEditingKey(null);
      onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-surface border border-line rounded-xl p-4 space-y-3 shadow-sm text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
        <div className="flex items-center gap-2">
          <Scale className="w-4 h-4 text-accent" />
          <div>
            <h3 className="font-bold text-fg text-sm">e-Invoice Statutory Rules Table (Form GST INV-01 v1.1)</h3>
            <p className="text-xs text-fg-muted">
              Every threshold and window is read from SQLite (never hard-coded) and logged to Audit Log on edit.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-2 py-0.5 rounded bg-app border border-line text-fg-secondary">
            Exempt Class: <strong className="text-fg">{exemptCategory}</strong>
          </span>
          <span className="px-2 py-0.5 rounded bg-app border border-line text-fg-secondary">
            Override: <strong className="text-fg">{eInvoiceOverride === null ? 'Auto' : eInvoiceOverride ? 'Force ON' : 'Force OFF'}</strong>
          </span>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="p-3 rounded bg-app border border-line text-fg-muted flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-accent shrink-0" />
          <span>Default statutory rules active (₹5 Cr threshold · Notification 10/2023-CT · 30-day window for ≥₹10 Cr).</span>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-subtle border-b border-line text-fg-secondary">
              <tr>
                <th className="py-1.5 px-2.5">Rule Key</th>
                <th className="py-1.5 px-2.5 text-right">Value</th>
                <th className="py-1.5 px-2.5">Effective From</th>
                <th className="py-1.5 px-2.5">Source / Note</th>
                <th className="py-1.5 px-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => {
                const isEd = editingKey === r.key;
                const displayVal =
                  r.valueKind === 'paise'
                    ? formatPaise(r.valuePaiseOrInt)
                    : `${r.valuePaiseOrInt} ${r.valueKind}`;
                return (
                  <tr key={r.key} className="hover:bg-row-hover">
                    <td className="py-2 px-2.5 font-mono text-fg font-semibold">{r.key}</td>
                    <td className="py-2 px-2.5 text-right lp-num">
                      {isEd ? (
                        <input
                          type="number"
                          value={draftValue}
                          onChange={(e) => setDraftValue(e.target.value)}
                          className="w-32 rounded border border-line bg-app px-2 py-1 text-right"
                        />
                      ) : (
                        <span className="font-semibold text-fg">{displayVal}</span>
                      )}
                    </td>
                    <td className="py-2 px-2.5 font-mono">
                      {isEd ? (
                        <input
                          type="date"
                          value={draftFrom}
                          onChange={(e) => setDraftFrom(e.target.value)}
                          className="rounded border border-line bg-app px-2 py-1"
                        />
                      ) : (
                        r.effectiveFrom
                      )}
                    </td>
                    <td className="py-2 px-2.5 text-fg-secondary">
                      {isEd ? (
                        <input
                          type="text"
                          value={draftNote}
                          onChange={(e) => setDraftNote(e.target.value)}
                          className="w-full rounded border border-line bg-app px-2 py-1"
                        />
                      ) : (
                        <span>
                          {r.note}
                          {r.sourceRef ? <strong className="ml-1 text-accent">[{r.sourceRef}]</strong> : null}
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2.5 text-right">
                      {isEd ? (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleSaveRule(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-accent text-accent-fg font-semibold"
                        >
                          <Check className="w-3.5 h-3.5" /> Save
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEdit(r)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-line bg-surface hover:border-accent text-fg"
                        >
                          <Edit3 className="w-3 h-3" /> Edit
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
