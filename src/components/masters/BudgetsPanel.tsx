import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { deleteBudgetEntry, listBudgets, saveBudget, fetchCostCentres } from '../../services/voucherExtrasService';
import { formatPaise, rupeesToPaise } from '../../utils/formatters';
import { exportToCsv } from '../../services/tallyXml';
import { Download, Plus, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import { NumericTextInput } from '../common/inputs';

export const BudgetsPanel: React.FC<{ search?: string }> = ({ search = '' }) => {
  const { activeCompany, groups = [], ledgers = [] } = useApp();
  const [budgets, setBudgets] = useState<any[]>([]);
  const [centres, setCentres] = useState<any[]>([]);
  const [scope, setScope] = useState<'ledger' | 'group' | 'cost_centre'>('ledger');
  const [refId, setRefId] = useState('');
  const [period, setPeriod] = useState('Annual');
  const [amountRupees, setAmountRupees] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  const fyStart = activeCompany?.financialYearStart || '2026-04-01';
  const startYear = parseInt(fyStart.slice(0, 4), 10) || 2026;
  const fyId = `fy_${startYear}_${String(startYear + 1).slice(-2)}`;

  const loadData = async () => {
    const [bList, ccList] = await Promise.all([listBudgets(fyId), fetchCostCentres()]);
    setBudgets(bList || []);
    setCentres(ccList || []);
  };

  useEffect(() => {
    void loadData();
  }, [fyId]);

  const targetOptions =
    scope === 'ledger'
      ? ledgers.map((l) => ({ id: l.id, name: l.name }))
      : scope === 'group'
        ? groups.map((g) => ({ id: g.id, name: g.name }))
        : centres.map((c) => ({ id: c.id, name: c.name }));

  useEffect(() => {
    if (targetOptions.length > 0 && !targetOptions.some((o) => o.id === refId)) {
      setRefId(targetOptions[0].id);
    }
  }, [scope, ledgers, groups, centres]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountPaise = rupeesToPaise(amountRupees);
    if (!refId || amountPaise <= 0) return;
    await saveBudget({ scope, refId, fyId, period: period.trim() || 'Annual', amountPaise });
    setAmountRupees('');
    setStatus('Budget saved.');
    await loadData();
  };

  const handleDelete = async (id: string) => {
    await deleteBudgetEntry(id);
    setStatus('Budget removed.');
    await loadData();
  };

  const q = search.trim().toLowerCase();
  const filtered = budgets.filter(
    (b) =>
      !q ||
      (b.targetName || '').toLowerCase().includes(q) ||
      (b.scope || '').toLowerCase().includes(q) ||
      (b.period || '').toLowerCase().includes(q)
  );

  return (
    <div className="space-y-4 text-xs">
      <form onSubmit={handleSave} className="bg-app border border-line rounded-lg p-3 flex flex-wrap items-end gap-2.5">
        <div>
          <label className="block text-[11px] text-fg-muted mb-1">Budget Scope</label>
          <select
            aria-label="Budget scope"
            value={scope}
            onChange={(e) => setScope(e.target.value as 'ledger' | 'group' | 'cost_centre')}
            className="bg-surface border border-line rounded px-2 py-1.5 font-mono text-fg"
          >
            <option value="ledger">Ledger</option>
            <option value="group">Account Group</option>
            <option value="cost_centre">Cost Centre</option>
          </select>
        </div>

        <div className="flex-1 min-w-[180px]">
          <label className="block text-[11px] text-fg-muted mb-1">Account / Cost Centre</label>
          <select
            aria-label="Budget target"
            value={refId}
            onChange={(e) => setRefId(e.target.value)}
            className="w-full bg-surface border border-line rounded px-2 py-1.5 font-mono text-fg"
          >
            {targetOptions.length === 0 ? (
              <option value="">No targets available</option>
            ) : (
              targetOptions.map((o) => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))
            )}
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-fg-muted mb-1">Period</label>
          <input
            type="text"
            aria-label="Budget period"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            placeholder="Annual or 2026-04"
            className="w-32 bg-surface border border-line rounded px-2.5 py-1.5 font-mono text-fg"
          />
        </div>

        <div>
          <label className="block text-[11px] text-fg-muted mb-1">Budget Amount (₹)</label>
          <NumericTextInput
            maxDecimals={2}
            aria-label="Budget amount"
            value={amountRupees}
            onChange={(e) => setAmountRupees(e.target.value)}
            placeholder="50000"
            className="w-36 bg-surface border border-line rounded px-2.5 py-1.5 font-mono text-fg"
          />
        </div>

        <button
          type="submit"
          disabled={!refId || rupeesToPaise(amountRupees) <= 0}
          className="px-3.5 py-1.5 rounded bg-accent text-accent-fg font-bold font-mono flex items-center gap-1 disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Set Budget</span>
        </button>
        {filtered.length > 0 && (
          <button
            type="button"
            onClick={() => {
              const headers = ['Target', 'Scope', 'Period', 'Budgeted (Rs)', 'Actual (Rs)', 'Variance (Rs)', '% Used'];
              const rows = filtered.map((b) => [
                b.targetName,
                b.scope,
                b.period,
                (b.budgetedPaise / 100).toFixed(2),
                (b.actualPaise / 100).toFixed(2),
                (b.variancePaise / 100).toFixed(2),
                `${b.utilizationPct}%`
              ]);
              exportToCsv(`BudgetVariance_${activeCompany?.name || 'LekhaPro'}_${fyId}.csv`, headers, rows);
            }}
            className="px-3 py-1.5 rounded bg-surface border border-line hover:border-accent text-fg font-mono font-bold flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5 text-accent" />
            <span>Export CSV</span>
          </button>
        )}
      </form>

      {status && <div className="text-success font-mono">{status}</div>}

      <div className="border border-line rounded-lg overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-app border-b border-line text-fg-muted font-mono uppercase">
              <th className="py-2 px-3">Target</th>
              <th className="py-2 px-3">Scope</th>
              <th className="py-2 px-3">Period</th>
              <th className="py-2 px-3 text-right">Budgeted</th>
              <th className="py-2 px-3 text-right">Actual</th>
              <th className="py-2 px-3 text-right">Variance</th>
              <th className="py-2 px-3 text-right">% Used</th>
              <th className="py-2 px-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-6 text-center text-fg-muted">
                  No budgets set for this financial year yet. Create one above to monitor Budget vs Actual variance.
                </td>
              </tr>
            ) : (
              filtered.map((b) => {
                const overBudget = b.variancePaise < 0;
                return (
                  <tr key={b.id} className="hover:bg-app">
                    <td className="py-2 px-3 font-semibold text-fg">{b.targetName}</td>
                    <td className="py-2 px-3 font-mono uppercase text-fg-muted">{b.scope.replace('_', ' ')}</td>
                    <td className="py-2 px-3 font-mono text-fg-muted">{b.period}</td>
                    <td className="py-2 px-3 text-right font-mono">{formatPaise(b.budgetedPaise)}</td>
                    <td className="py-2 px-3 text-right font-mono font-semibold">{formatPaise(b.actualPaise)}</td>
                    <td className={`py-2 px-3 text-right font-mono font-bold ${overBudget ? 'text-danger' : 'text-success'}`}>
                      <span className="inline-flex items-center gap-1">
                        {overBudget ? <TrendingDown className="w-3 h-3" /> : <TrendingUp className="w-3 h-3" />}
                        {formatPaise(Math.abs(b.variancePaise))} {overBudget ? 'Over' : 'Left'}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono">{b.utilizationPct}%</td>
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        aria-label={`Delete budget ${b.targetName}`}
                        onClick={() => void handleDelete(b.id)}
                        className="p-1 text-fg-muted hover:text-danger transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
