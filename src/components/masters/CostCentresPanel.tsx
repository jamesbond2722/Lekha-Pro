import React, { useEffect, useState } from 'react';
import {
  createCostCategory,
  createCostCentre,
  fetchCostCategories,
  fetchCostCentres,
  fetchCostCentreSummary
} from '../../services/voucherExtrasService';
import { formatPaise } from '../../utils/formatters';
import { Layers, Plus, Target } from 'lucide-react';
import { BudgetsPanel } from './BudgetsPanel';

export const CostCentresPanel: React.FC<{ search: string }> = ({ search }) => {
  const [subTab, setSubTab] = useState<'centres' | 'budgets'>('centres');
  const [categories, setCategories] = useState<any[]>([]);
  const [centres, setCentres] = useState<any[]>([]);
  const [summaryMap, setSummaryMap] = useState<Map<string, number>>(new Map());
  const [catName, setCatName] = useState('');
  const [centreName, setCentreName] = useState('');
  const [centreKind, setCentreKind] = useState<'cost' | 'project' | 'branch' | 'department' | 'vehicle'>('cost');
  const [selectedCatId, setSelectedCatId] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  const loadAll = async () => {
    const [cats, ccs, sum] = await Promise.all([
      fetchCostCategories(),
      fetchCostCentres(),
      fetchCostCentreSummary()
    ]);
    setCategories(cats || []);
    setCentres(ccs || []);
    if (!selectedCatId && cats?.length > 0) setSelectedCatId(cats[0].id);
    const map = new Map<string, number>();
    for (const s of sum || []) map.set(s.id, s.total_amount_paise || 0);
    setSummaryMap(map);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    const created = await createCostCategory(catName.trim());
    setCatName('');
    if (created?.id) setSelectedCatId(created.id);
    setStatus('Cost category saved.');
    await loadAll();
  };

  const handleCreateCentre = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!centreName.trim()) return;
    await createCostCentre(centreName.trim(), centreKind, selectedCatId || undefined);
    setCentreName('');
    setStatus('Cost centre saved.');
    await loadAll();
  };

  const q = search.trim().toLowerCase();
  const filtered = centres.filter(
    (c) =>
      !q ||
      c.name.toLowerCase().includes(q) ||
      (c.category_name || '').toLowerCase().includes(q) ||
      (c.kind || '').toLowerCase().includes(q)
  );

  return (
    <div className="p-4 space-y-4 text-xs">
      <div className="flex items-center gap-2 border-b border-line pb-2">
        <button
          type="button"
          onClick={() => setSubTab('centres')}
          className={`px-3 py-1 rounded font-mono font-bold flex items-center gap-1.5 ${
            subTab === 'centres' ? 'bg-accent text-accent-fg' : 'bg-app text-fg-muted hover:text-fg'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Cost Centres &amp; Categories</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('budgets')}
          className={`px-3 py-1 rounded font-mono font-bold flex items-center gap-1.5 ${
            subTab === 'budgets' ? 'bg-accent text-accent-fg' : 'bg-app text-fg-muted hover:text-fg'
          }`}
        >
          <Target className="w-3.5 h-3.5" />
          <span>Budgets &amp; Variance</span>
        </button>
      </div>

      {subTab === 'budgets' ? (
        <BudgetsPanel search={search} />
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form onSubmit={handleCreateCategory} className="bg-app border border-line rounded-lg p-3 flex items-center gap-2">
          <Layers className="w-4 h-4 text-accent shrink-0" />
          <input
            type="text"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="New Cost Category (e.g. Branches, Projects)..."
            className="flex-1 bg-surface border border-line rounded px-2.5 py-1.5 text-fg font-mono"
          />
          <button
            type="submit"
            disabled={!catName.trim()}
            className="px-3 py-1.5 rounded bg-surface border border-line text-fg font-bold font-mono flex items-center gap-1 disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Category</span>
          </button>
        </form>

        <form onSubmit={handleCreateCentre} className="bg-app border border-line rounded-lg p-3 flex flex-wrap items-center gap-2">
          <select
            aria-label="Cost category"
            value={selectedCatId}
            onChange={(e) => setSelectedCatId(e.target.value)}
            className="bg-surface border border-line rounded px-2 py-1.5 font-mono text-fg"
          >
            <option value="">Primary Cost Category</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Cost centre kind"
            value={centreKind}
            onChange={(e) => setCentreKind(e.target.value as any)}
            className="bg-surface border border-line rounded px-2 py-1.5 font-mono text-fg"
          >
            <option value="cost">Cost Centre</option>
            <option value="project">Project</option>
            <option value="branch">Branch</option>
            <option value="department">Department</option>
            <option value="vehicle">Vehicle</option>
          </select>
          <input
            type="text"
            value={centreName}
            onChange={(e) => setCentreName(e.target.value)}
            placeholder="Cost Centre name..."
            className="flex-1 min-w-[140px] bg-surface border border-line rounded px-2.5 py-1.5 text-fg font-mono"
          />
          <button
            type="submit"
            disabled={!centreName.trim()}
            className="px-3 py-1.5 rounded bg-accent text-accent-fg font-bold font-mono flex items-center gap-1 disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Cost Centre</span>
          </button>
        </form>
      </div>

      {status && <div className="text-success font-mono">{status}</div>}

      <div className="border border-line rounded-lg overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-app border-b border-line text-fg-muted font-mono uppercase">
              <th className="py-2 px-3">Cost Centre Name</th>
              <th className="py-2 px-3">Category</th>
              <th className="py-2 px-3">Kind</th>
              <th className="py-2 px-3 text-right">Allocated Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-6 text-center text-fg-muted">
                  No cost centres defined yet. Create one above to track branch, project, or department totals.
                </td>
              </tr>
            ) : (
              filtered.map((c) => (
                <tr key={c.id} className="hover:bg-app">
                  <td className="py-2 px-3 font-semibold text-fg">{c.name}</td>
                  <td className="py-2 px-3 font-mono text-fg-muted">{c.category_name}</td>
                  <td className="py-2 px-3 font-mono uppercase text-accent">{c.kind}</td>
                  <td className="py-2 px-3 text-right font-mono font-bold text-fg">
                    {formatPaise(summaryMap.get(c.id) || 0)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
        </>
      )}
    </div>
  );
};
