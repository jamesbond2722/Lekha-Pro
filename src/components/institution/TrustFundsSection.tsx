import React, { useState } from 'react';
import { institutionService, type TrustFundRow } from '../../services/institutionService';
import { formatPaise, rupeesToPaise } from '../../utils/formatters';
import { Landmark, Plus } from 'lucide-react';
import { NumericTextInput } from '../common/inputs';

interface Props {
  funds: TrustFundRow[];
  onRefresh: () => Promise<void>;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}

export const TrustFundsSection: React.FC<Props> = ({ funds, onRefresh, onStatus, onError }) => {
  const [name, setName] = useState('');
  const [fundType, setFundType] = useState<'CORPUS' | 'EARMARKED' | 'GENERAL' | 'GRANT'>('EARMARKED');
  const [openingRupees, setOpeningRupees] = useState('0');
  const [moveFundId, setMoveFundId] = useState('');
  const [moveKind, setMoveKind] = useState<'RECEIVED' | 'UTILIZED'>('UTILIZED');
  const [moveRupees, setMoveRupees] = useState('');

  const handleSaveFund = async (e: React.FormEvent) => {
    e.preventDefault();
    onError('');
    try {
      await institutionService.saveFund({
        name,
        fundType,
        openingBalancePaise: rupeesToPaise(openingRupees || '0')
      });
      setName('');
      setOpeningRupees('0');
      onStatus(`Fund "${name.trim()}" saved.`);
      await onRefresh();
    } catch (err: any) {
      onError(err?.message || 'Failed to save trust fund.');
    }
  };

  const handleMove = async (e: React.FormEvent) => {
    e.preventDefault();
    onError('');
    const amt = rupeesToPaise(moveRupees || '0');
    const targetId = moveFundId || funds[0]?.id;
    if (!targetId || amt <= 0) return;
    try {
      await institutionService.moveFund({ fundId: targetId, kind: moveKind, amountPaise: amt });
      setMoveRupees('');
      onStatus(`Fund ${moveKind === 'RECEIVED' ? 'receipt' : 'utilization'} posted.`);
      await onRefresh();
    } catch (err: any) {
      onError(err?.message || 'Failed to post fund movement.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <form onSubmit={handleSaveFund} className="bg-surface border border-line rounded p-3 flex flex-wrap items-end gap-2">
          <div className="flex-1 min-w-[140px]">
            <label className="block text-[11px] text-fg-muted mb-1">Fund / Grant Name</label>
            <input type="text" aria-label="Fund name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Building Fund, CSR Grant" className="w-full bg-app border border-line rounded p-1.5 font-mono text-fg" />
          </div>
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">Type</label>
            <select aria-label="Fund type" value={fundType} onChange={(e) => setFundType(e.target.value as any)} className="bg-app border border-line rounded p-1.5 font-mono text-fg">
              <option value="EARMARKED">Earmarked</option>
              <option value="CORPUS">Corpus</option>
              <option value="GRANT">Govt / CSR Grant</option>
              <option value="GENERAL">General</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">Opening (₹)</label>
            <NumericTextInput maxDecimals={2} aria-label="Fund opening rupees" value={openingRupees} onChange={(e) => setOpeningRupees(e.target.value)} className="w-24 bg-app border border-line rounded p-1.5 font-mono text-fg" />
          </div>
          <button type="submit" disabled={!name.trim()} className="px-3 py-1.5 rounded bg-accent text-accent-fg font-bold font-mono flex items-center gap-1 disabled:opacity-50">
            <Plus className="w-3.5 h-3.5" /><span>Create Fund</span>
          </button>
        </form>

        <form onSubmit={handleMove} className="bg-surface border border-line rounded p-3 flex flex-wrap items-end gap-2">
          <div className="flex-1 min-w-[140px]">
            <label className="block text-[11px] text-fg-muted mb-1">Target Fund</label>
            <select aria-label="Movement fund" value={moveFundId || funds[0]?.id || ''} onChange={(e) => setMoveFundId(e.target.value)} className="w-full bg-app border border-line rounded p-1.5 font-mono text-fg">
              {funds.length === 0 ? <option value="">No funds created</option> : funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">Movement</label>
            <select aria-label="Fund movement kind" value={moveKind} onChange={(e) => setMoveKind(e.target.value as any)} className="bg-app border border-line rounded p-1.5 font-mono text-fg">
              <option value="UTILIZED">Utilize / Expense (-)</option>
              <option value="RECEIVED">Grant / Addition (+)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">Amount (₹)</label>
            <NumericTextInput maxDecimals={2} aria-label="Fund movement rupees" value={moveRupees} onChange={(e) => setMoveRupees(e.target.value)} placeholder="5000" className="w-24 bg-app border border-line rounded p-1.5 font-mono text-fg" />
          </div>
          <button type="submit" disabled={funds.length === 0 || rupeesToPaise(moveRupees) <= 0} className="px-3 py-1.5 rounded bg-app border border-accent text-accent font-bold font-mono flex items-center gap-1 disabled:opacity-50">
            <Landmark className="w-3.5 h-3.5" /><span>Post Entry</span>
          </button>
        </form>
      </div>

      <div className="bg-surface border border-line rounded overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead className="bg-app text-fg-muted font-mono border-b border-line">
            <tr>
              <th className="p-2.5">Fund Name</th>
              <th className="p-2.5">Category</th>
              <th className="p-2.5 text-right">Opening Balance</th>
              <th className="p-2.5 text-right">Receipts / Grants</th>
              <th className="p-2.5 text-right">Utilized</th>
              <th className="p-2.5 text-right">Closing Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {funds.length === 0 ? (
              <tr><td colSpan={6} className="p-6 text-center text-fg-muted">No Corpus, Earmarked, or Grant funds created yet.</td></tr>
            ) : (
              funds.map((f) => (
                <tr key={f.id}>
                  <td className="p-2.5 font-semibold text-fg">{f.name}</td>
                  <td className="p-2.5 font-mono text-accent uppercase">{f.fundType}</td>
                  <td className="p-2.5 text-right font-num">{formatPaise(f.openingBalancePaise)}</td>
                  <td className="p-2.5 text-right font-num text-success">+{formatPaise(f.receivedPaise)}</td>
                  <td className="p-2.5 text-right font-num text-danger">-{formatPaise(f.utilizedPaise)}</td>
                  <td className="p-2.5 text-right font-num font-bold text-fg">{formatPaise(f.closingBalancePaise)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
