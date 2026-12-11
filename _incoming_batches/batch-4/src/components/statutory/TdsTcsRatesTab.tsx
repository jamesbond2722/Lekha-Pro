/**
 * TdsTcsRatesTab.tsx
 * ---------------------------------------------------------------------------
 * TDS / TCS rate overrides table with inline editing. Loads from
 * `tds_tcs_user_overrides` via the `loadTdsTcsOverrides` IPC; saves via
 * `saveTdsTcsOverride`. Rates are integer bp; thresholds integer paise.
 *
 * Semantic tokens only; non-data buttons tabIndex={-1}.
 * ---------------------------------------------------------------------------
 */
import React, { useCallback, useEffect, useState } from 'react';

export interface TdsTcsRow {
  section_code: string;
  kind: 'TDS' | 'TCS';
  rate_bp_company: number | null;
  rate_bp_no_pan: number | null;
  threshold_single_paise: number | null;
  threshold_annual_paise: number | null;
  notes: string | null;
}

export interface TdsTcsRatesTabProps {
  api: {
    loadTdsTcsOverrides: (kind: 'TDS' | 'TCS') => Promise<TdsTcsRow[]>;
    saveTdsTcsOverride: (
      kind: 'TDS' | 'TCS',
      section: string,
      patch: Partial<TdsTcsRow>,
    ) => Promise<void>;
  };
  formatRate: (bp: number) => string;
  formatPaise?: (paise: number) => string;
}

export const TdsTcsRatesTab: React.FC<TdsTcsRatesTabProps> = ({
  api, formatRate, formatPaise,
}) => {
  const [kind, setKind] = useState<'TDS' | 'TCS'>('TDS');
  const [rows, setRows] = useState<TdsTcsRow[]>([]);
  const [edits, setEdits] = useState<Record<string, Partial<TdsTcsRow>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      setRows(await api.loadTdsTcsOverrides(kind));
      setEdits({});
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [api, kind]);

  useEffect(() => { void reload(); }, [reload]);

  const setEdit = (section: string, patch: Partial<TdsTcsRow>) => {
    setEdits((prev) => ({ ...prev, [section]: { ...prev[section], ...patch } }));
  };

  const saveAll = async () => {
    setBusy(true);
    try {
      for (const [section, patch] of Object.entries(edits)) {
        if (Object.keys(patch).length > 0) await api.saveTdsTcsOverride(kind, section, patch);
      }
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const renderNum = (section: string, key: keyof TdsTcsRow, current: number | null, rate = true) => {
    const edited = edits[section]?.[key];
    const value = edited !== undefined ? (edited as number | null) : current;
    return (
      <input
        type="number"
        step={rate ? '0.01' : '1'}
        value={value === null || value === undefined ? '' : rate ? (value as number) / 100 : value}
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === '') { setEdit(section, { [key]: null } as Partial<TdsTcsRow>); return; }
          const n = Number(raw);
          if (!Number.isFinite(n)) return;
          const stored = rate ? Math.round(n * 100) : Math.round(n);
          setEdit(section, { [key]: stored } as Partial<TdsTcsRow>);
        }}
        className="w-24 px-1 py-0.5 text-xs text-fg bg-surface border border-line rounded text-right tabular-nums"
      />
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {(['TDS', 'TCS'] as const).map((k) => (
            <button
              key={k}
              type="button"
              tabIndex={-1}
              onClick={() => setKind(k)}
              className={
                kind === k
                  ? 'px-2 py-1 text-xs text-fg bg-surface-muted border border-line rounded'
                  : 'px-2 py-1 text-xs text-fg-muted bg-surface border border-line rounded hover:bg-surface-muted'
              }
            >
              {k}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {error && (
            <span className="text-[11px] text-danger bg-danger/10 px-2 py-0.5 rounded">{error}</span>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={reload}
            disabled={busy}
            className="px-2 py-1 text-xs text-fg-muted hover:text-accent disabled:opacity-50"
          >
            Refresh
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={saveAll}
            disabled={busy || Object.keys(edits).length === 0}
            className="px-2 py-1 text-xs text-accent bg-accent/10 rounded hover:bg-accent/20 disabled:opacity-50"
          >
            Save {Object.keys(edits).length > 0 ? `${Object.keys(edits).length} change${Object.keys(edits).length === 1 ? '' : 's'}` : ''}
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="p-3 text-fg-muted text-sm bg-surface-muted rounded">
          No {kind} overrides recorded yet. Import a statutory pack or add inline overrides below.
        </div>
      ) : (
        <div className="overflow-auto border border-line rounded bg-surface max-h-[65vh]">
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10 bg-surface">
              <tr className="text-fg-muted text-xs border-b border-line">
                <th className="px-2 py-1 text-left">Section</th>
                <th className="px-2 py-1 text-right">Rate (company)</th>
                <th className="px-2 py-1 text-right">Rate (no PAN)</th>
                <th className="px-2 py-1 text-right">Threshold (single)</th>
                <th className="px-2 py-1 text-right">Threshold (annual)</th>
                <th className="px-2 py-1 text-right">Current</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.section_code} className="border-b border-line">
                  <td className="px-2 py-1 text-fg">{r.section_code}</td>
                  <td className="px-2 py-1 text-right">{renderNum(r.section_code, 'rate_bp_company', r.rate_bp_company)}</td>
                  <td className="px-2 py-1 text-right">{renderNum(r.section_code, 'rate_bp_no_pan', r.rate_bp_no_pan)}</td>
                  <td className="px-2 py-1 text-right">{renderNum(r.section_code, 'threshold_single_paise', r.threshold_single_paise, false)}</td>
                  <td className="px-2 py-1 text-right">{renderNum(r.section_code, 'threshold_annual_paise', r.threshold_annual_paise, false)}</td>
                  <td className="px-2 py-1 text-right text-fg-muted text-[11px] tabular-nums">
                    {r.rate_bp_company !== null ? formatRate(r.rate_bp_company) : 'â€”'}
                    {formatPaise && r.threshold_single_paise
                      ? ` / ${formatPaise(r.threshold_single_paise)}`
                      : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="text-[11px] text-fg-muted">
        Rates are stored as integer basis-points (1800 = 18%). Overrides apply
        to all new vouchers. Existing vouchers are never retroactively changed.
      </div>
    </div>
  );
};
