import React, { useState } from 'react';
import { Building2, Percent, Plus, ArrowUpRight } from 'lucide-react';
import { gstService } from '../../services/gstService';
import { useApp } from '../../context/AppContext';
import type { CompanyGstRegistration, GstRateRecord } from '../../../electron/engine/gst/types';
import { INDIAN_STATES } from '../../types';

interface Props {
  registrations: CompanyGstRegistration[];
  rates: GstRateRecord[];
  defaultDate: string;
  defaultLegalName: string;
  onRefresh: () => void;
  onError: (msg: string) => void;
}

export const GstMastersSection: React.FC<Props> = ({
  registrations,
  rates,
  defaultDate,
  defaultLegalName,
  onRefresh,
  onError
}) => {
  const { openTab } = useApp();
  const [gstin, setGstin] = useState('');
  const [tradeName, setTradeName] = useState('');
  const [stateCode, setStateCode] = useState('27');
  const [isDefault, setIsDefault] = useState(false);
  const [composition, setComposition] = useState(false);

  const [hsn, setHsn] = useState('');
  const [desc, setDesc] = useState('');
  const [ratePercent, setRatePercent] = useState('18');
  const [effectiveFrom, setEffectiveFrom] = useState(defaultDate);

  const handleAddBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gstin.trim()) return;
    try {
      await gstService.saveCompanyRegistration({
        gstin: gstin.trim().toUpperCase(),
        legalName: defaultLegalName || 'My Business',
        tradeName: tradeName.trim() || undefined,
        stateCode: gstin.trim().slice(0, 2) || stateCode,
        isDefault,
        compositionScheme: composition,
        eWayApplicable: true
      });
      setGstin('');
      setTradeName('');
      onRefresh();
    } catch (err: any) {
      onError(err?.message || 'Could not save branch GSTIN.');
    }
  };

  const handleAddRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hsn.trim()) return;
    try {
      await gstService.saveGstRate({
        hsnOrSac: hsn.trim(),
        description: desc.trim() || undefined,
        rateBp: Math.round((Number(ratePercent) || 0) * 100),
        effectiveFrom: effectiveFrom || defaultDate
      });
      setHsn('');
      setDesc('');
      onRefresh();
    } catch (err: any) {
      onError(err?.message || 'Could not save GST rate slab.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
      {/* Multi-GSTIN Branches */}
      <div className="bg-surface border border-line rounded p-4 space-y-3">
        <div className="flex items-center gap-2 border-b border-line pb-2">
          <Building2 className="w-4 h-4 text-accent" />
          <h3 className="font-bold font-mono uppercase text-fg">Company GSTIN Branches ({registrations.length})</h3>
        </div>

        <form onSubmit={handleAddBranch} className="grid grid-cols-2 gap-2 bg-app p-2.5 rounded border border-line">
          <input
            type="text"
            maxLength={15}
            required
            placeholder="Branch GSTIN (15 chars) *"
            value={gstin}
            onChange={(e) => {
              const v = e.target.value.toUpperCase();
              setGstin(v);
              const prefix = v.slice(0, 2);
              if (/^\d{2}$/.test(prefix) && INDIAN_STATES.some((s) => s.code === prefix)) {
                setStateCode(prefix);
              }
            }}
            className="bg-surface border border-line rounded px-2 py-1 font-mono text-fg"
          />
          <input
            type="text"
            placeholder="Branch / Trade Name"
            value={tradeName}
            onChange={(e) => setTradeName(e.target.value)}
            className="bg-surface border border-line rounded px-2 py-1 text-fg"
          />
          <select
            aria-label="Branch State"
            value={stateCode}
            onChange={(e) => setStateCode(e.target.value)}
            className="bg-surface border border-line rounded px-2 py-1 text-fg"
          >
            {INDIAN_STATES.map((s) => (
              <option key={s.code} value={s.code}>{s.code} - {s.name}</option>
            ))}
          </select>
          <div className="flex items-center gap-3 px-1">
            <label className="flex items-center gap-1 cursor-pointer">
              <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} />
              <span>Default</span>
            </label>
            <label className="flex items-center gap-1 cursor-pointer">
              <input type="checkbox" checked={composition} onChange={(e) => setComposition(e.target.checked)} />
              <span>Composition</span>
            </label>
          </div>
          <button type="submit" className="col-span-2 py-1.5 rounded bg-accent text-accent-fg font-bold inline-flex justify-center items-center gap-1">
            <Plus className="w-3.5 h-3.5" />
            <span>Add / Update Branch GSTIN</span>
          </button>
        </form>

        <div className="divide-y divide-line border border-line rounded bg-app">
          {registrations.length === 0 ? (
            <div className="p-3 text-fg-muted">No extra state branches saved yet. Using Company Profile GSTIN.</div>
          ) : (
            registrations.map((r) => (
              <div key={r.id} className="p-2.5 flex justify-between items-center">
                <div>
                  <div className="font-mono font-bold text-accent">{r.gstin}</div>
                  <div className="text-fg-muted">{r.trade_name || r.legal_name} (State {r.state_code})</div>
                </div>
                <div className="flex gap-1.5 font-mono text-[11px]">
                  {r.is_default === 1 && <span className="px-2 py-0.5 rounded border border-success text-success">Default</span>}
                  {r.composition_scheme === 1 && <span className="px-2 py-0.5 rounded border border-warning text-warning">Composition</span>}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* HSN / SAC Rate History */}
      <div className="bg-surface border border-line rounded p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-line pb-2">
          <div className="flex items-center gap-2">
            <Percent className="w-4 h-4 text-accent" />
            <h3 className="font-bold font-mono uppercase text-fg">HSN / SAC Effective Rate Slabs ({rates.length})</h3>
          </div>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => openTab('gstHub', 'GST Returns & HSN Hub')}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-accent-soft text-accent font-semibold hover:underline"
          >
            Central HSN Hub <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>

        <form onSubmit={handleAddRate} className="grid grid-cols-2 gap-2 bg-app p-2.5 rounded border border-line">
          <input
            type="text"
            required
            placeholder="HSN / SAC Code *"
            value={hsn}
            onChange={(e) => setHsn(e.target.value)}
            className="bg-surface border border-line rounded px-2 py-1 font-mono text-fg"
          />
          <select
            aria-label="HSN GST rate percent"
            value={ratePercent}
            onChange={(e) => setRatePercent(e.target.value)}
            className="bg-surface border border-line rounded px-2 py-1 font-mono text-fg"
          >
            {[0, 3, 5, 12, 18, 28].map((r) => (
              <option key={r} value={String(r)}>{r}% GST</option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Item / Service Description"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            className="bg-surface border border-line rounded px-2 py-1 text-fg"
          />
          <input
            type="date"
            aria-label="Rate effective from"
            value={effectiveFrom}
            onChange={(e) => setEffectiveFrom(e.target.value)}
            className="bg-surface border border-line rounded px-2 py-1 font-mono text-fg"
          />
          <button type="submit" className="col-span-2 py-1.5 rounded bg-accent text-accent-fg font-bold inline-flex justify-center items-center gap-1">
            <Plus className="w-3.5 h-3.5" />
            <span>Save HSN Rate Slab</span>
          </button>
        </form>

        <div className="divide-y divide-line border border-line rounded bg-app max-h-56 overflow-y-auto">
          {rates.length === 0 ? (
            <div className="p-3 text-fg-muted">No custom HSN rate overrides recorded yet.</div>
          ) : (
            rates.map((rt) => (
              <div key={rt.id} className="p-2.5 flex justify-between items-center">
                <div>
                  <span className="font-mono font-bold text-accent">{rt.hsn_or_sac}</span>
                  {rt.description && <span className="text-fg-muted ml-2">{rt.description}</span>}
                </div>
                <div className="font-mono">
                  <strong className="text-fg">{(rt.rate_bp / 100).toFixed(0)}%</strong>
                  <span className="text-fg-muted ml-2">w.e.f {rt.effective_from}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
