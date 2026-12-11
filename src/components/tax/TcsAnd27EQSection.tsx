import React, { useEffect, useState } from 'react';
import { Calculator, FileText, Plus } from 'lucide-react';
import { taxService } from '../../services/taxService';
import { formatPaise, rupeesToPaise } from '../../utils/formatters';
import type { Ledger } from '../../types';
import type { TcsRuleRecord } from '../../../electron/engine/tax/types';
import type { TcsCalculationResult } from '../../../electron/engine/tax/tcsEngine';
import { NumericTextInput } from '../common/inputs';

interface Props {
  ledgers: Ledger[];
  defaultDate: string;
  onError: (msg: string) => void;
}

export const TcsAnd27EQSection: React.FC<Props> = ({ ledgers, defaultDate, onError }) => {
  const [rules, setRules] = useState<TcsRuleRecord[]>([]);
  const [partyId, setPartyId] = useState(ledgers[0]?.id || '');
  const [sectionCode, setSectionCode] = useState('206C_1H');
  const [saleRupees, setSaleRupees] = useState('6000000');
  const [calcRes, setCalcRes] = useState<TcsCalculationResult | null>(null);

  const [quarter, setQuarter] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4' | 'ALL'>('Q1');
  const [form27eq, setForm27eq] = useState<{ records: any[]; totalCollectedPaise: number }>({
    records: [],
    totalCollectedPaise: 0
  });

  const [newCode, setNewCode] = useState('');
  const [newGoods, setNewGoods] = useState('');
  const [newRatePct, setNewRatePct] = useState('1');

  const loadData = async () => {
    try {
      const [rList, q27] = await Promise.all([
        taxService.getAllTcsRules(),
        taxService.getForm27EQ(quarter === 'ALL' ? '' : quarter)
      ]);
      setRules(rList || []);
      if (rList?.length && !rList.some((r) => r.section_code === sectionCode)) {
        setSectionCode(rList[0].section_code);
      }
      setForm27eq(q27 || { records: [], totalCollectedPaise: 0 });
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    void loadData();
  }, [quarter]);

  const handleCalculateTcs = async () => {
    if (!partyId) return;
    try {
      const res = await taxService.calculateTcs({
        partyId,
        sectionCode,
        saleAmountPaise: rupeesToPaise(saleRupees || '0'),
        date: defaultDate
      });
      setCalcRes(res);
    } catch (err: any) {
      onError(err?.message || 'TCS calculation failed.');
    }
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim() || !newGoods.trim()) return;
    try {
      await taxService.saveTcsRule({
        sectionCode: newCode.trim().toUpperCase(),
        natureOfGoods: newGoods.trim(),
        rateBp: Math.round((Number(newRatePct) || 0) * 100),
        effectiveFrom: defaultDate
      });
      setNewCode('');
      setNewGoods('');
      await loadData();
    } catch (err: any) {
      onError(err?.message || 'Failed to save TCS rule.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {/* TCS Calculator */}
      <div className="bg-surface border border-line rounded p-4 space-y-3 shadow">
        <div className="flex items-center gap-2 border-b border-line pb-2">
          <Calculator className="w-4 h-4 text-accent" />
          <h3 className="font-bold font-mono uppercase text-fg">TCS Calculator (Section 206C(1H), Scrap &amp; Timber)</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <select
            aria-label="TCS Customer Ledger"
            value={partyId}
            onChange={(e) => setPartyId(e.target.value)}
            className="bg-app border border-line rounded px-2 py-1.5 text-fg"
          >
            {ledgers.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
          <select
            aria-label="TCS Section Rule"
            value={sectionCode}
            onChange={(e) => setSectionCode(e.target.value)}
            className="bg-app border border-line rounded px-2 py-1.5 font-mono text-fg"
          >
            {rules.map((r) => (
              <option key={r.id} value={r.section_code}>
                {r.section_code} ({r.nature_of_goods} — {(r.rate_bp / 100).toFixed(2)}%)
              </option>
            ))}
          </select>
          <NumericTextInput
            maxDecimals={2}
            aria-label="Sale value rupees"
            value={saleRupees}
            onChange={(e) => setSaleRupees(e.target.value)}
            placeholder="Gross Sale (₹)"
            className="bg-app border border-line rounded px-2 py-1.5 font-mono text-fg"
          />
          <button
            type="button"
            onClick={() => void handleCalculateTcs()}
            className="px-3 py-1.5 rounded bg-accent text-accent-fg font-bold"
          >
            Calculate TCS
          </button>
        </div>

        {calcRes && (
          <div className="p-3 rounded bg-app border border-line flex flex-wrap justify-between gap-2 font-mono">
            <span>{calcRes.reason}</span>
            <span className="text-accent font-bold">
              Taxable Excess: {formatPaise(calcRes.taxableBasePaise)} → TCS: {formatPaise(calcRes.tcsPaise)}
            </span>
          </div>
        )}
      </div>

      {/* TCS Rules + Form 27EQ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-surface border border-line rounded p-4 space-y-3">
          <h4 className="font-bold font-mono uppercase text-fg border-b border-line pb-1.5">TCS Rules Master</h4>
          <form onSubmit={handleAddRule} className="grid grid-cols-3 gap-2">
            <input type="text" required placeholder="Code (e.g. 206C_MIN)" value={newCode} onChange={(e) => setNewCode(e.target.value)} className="bg-app border border-line rounded px-2 py-1 font-mono" />
            <input type="text" required placeholder="Goods / Nature" value={newGoods} onChange={(e) => setNewGoods(e.target.value)} className="bg-app border border-line rounded px-2 py-1" />
            <div className="flex gap-1">
              <NumericTextInput maxDecimals={2} placeholder="%" value={newRatePct} onChange={(e) => setNewRatePct(e.target.value)} className="w-16 bg-app border border-line rounded px-2 py-1 font-mono" />
              <button type="submit" className="px-2 py-1 rounded bg-app border border-accent text-accent font-bold inline-flex items-center">
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
          <div className="divide-y divide-line border border-line rounded bg-app">
            {rules.map((r) => (
              <div key={r.id} className="p-2 flex justify-between font-mono">
                <span><strong className="text-accent">{r.section_code}</strong> • {r.nature_of_goods}</span>
                <span>{(r.rate_bp / 100).toFixed(2)}% (Threshold {formatPaise(r.threshold_paise)})</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-surface border border-line rounded p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-line pb-1.5">
            <div className="flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-accent" />
              <h4 className="font-bold font-mono uppercase text-fg">Form 27EQ Quarterly Collection</h4>
            </div>
            <select aria-label="Form 27EQ Quarter" value={quarter} onChange={(e) => setQuarter(e.target.value as any)} className="bg-app border border-line rounded px-2 py-0.5 font-mono">
              <option value="Q1">Q1</option>
              <option value="Q2">Q2</option>
              <option value="Q3">Q3</option>
              <option value="Q4">Q4</option>
              <option value="ALL">All</option>
            </select>
          </div>
          <div className="text-fg-muted font-mono">
            Total Collected in {quarter}: <strong className="text-accent">{formatPaise(form27eq.totalCollectedPaise)}</strong> ({form27eq.records.length} vouchers)
          </div>
          <div className="divide-y divide-line border border-line rounded bg-app max-h-40 overflow-y-auto">
            {form27eq.records.length === 0 ? (
              <div className="p-3 text-fg-muted text-center">No TCS collected in this quarter.</div>
            ) : (
              form27eq.records.map((r: any, idx: number) => (
                <div key={idx} className="p-2 flex justify-between font-mono">
                  <span>{r.voucher_number} • {r.party_name}</span>
                  <strong className="text-success">{formatPaise(r.tcs_amount_paise)}</strong>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
