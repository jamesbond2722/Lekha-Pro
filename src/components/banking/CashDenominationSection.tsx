import React, { useEffect, useState } from 'react';
import { formatPaise } from '../../utils/formatters';
import { bankingService } from '../../services/bankingService';
import type { CashCountRecord } from '../../../electron/engine/banking/types';
import { AlertTriangle, CheckCircle, Coins, RefreshCw, Save } from 'lucide-react';
import { NumericTextInput } from '../common/inputs';

interface CashLedgerOption {
  id: string;
  name: string;
}

interface CashDenominationSectionProps {
  cashLedgers: CashLedgerOption[];
  currentDate: string;
  onStatusBanner?: (msg: string) => void;
}

const DENOMINATIONS = [
  { key: 'note500', label: '₹500 Notes', paiseEach: 50000 },
  { key: 'note200', label: '₹200 Notes', paiseEach: 20000 },
  { key: 'note100', label: '₹100 Notes', paiseEach: 10000 },
  { key: 'note50', label: '₹50 Notes', paiseEach: 5000 },
  { key: 'note20', label: '₹20 Notes', paiseEach: 2000 },
  { key: 'note10', label: '₹10 Notes', paiseEach: 1000 },
  { key: 'note5', label: '₹5 Notes', paiseEach: 500 }
] as const;

const COIN_DENOMS = [
  { key: 'coin20', label: '₹20 Coins', paiseEach: 2000 },
  { key: 'coin10', label: '₹10 Coins', paiseEach: 1000 },
  { key: 'coin5', label: '₹5 Coins', paiseEach: 500 },
  { key: 'coin2', label: '₹2 Coins', paiseEach: 200 },
  { key: 'coin1', label: '₹1 Coins', paiseEach: 100 }
] as const;

export const CashDenominationSection: React.FC<CashDenominationSectionProps> = ({
  cashLedgers,
  currentDate,
  onStatusBanner
}) => {
  const [selectedCashId, setSelectedCashId] = useState(cashLedgers[0]?.id || '');
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [coinsRupees, setCoinsRupees] = useState('');
  const [verifiedBy, setVerifiedBy] = useState('');
  const [narration, setNarration] = useState('');
  const [limitPaiseInput, setLimitPaiseInput] = useState('200000');
  const [limitInfo, setLimitInfo] = useState<{
    exceeds: boolean;
    currentBalancePaise: number;
    limitPaise: number;
    excessPaise: number;
  } | null>(null);
  const [history, setHistory] = useState<CashCountRecord[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!selectedCashId && cashLedgers.length > 0) setSelectedCashId(cashLedgers[0].id);
  }, [cashLedgers, selectedCashId]);

  const loadCashStatus = async () => {
    if (!selectedCashId) return;
    const thresholdPaise = Math.max(0, Math.round((parseFloat(limitPaiseInput) || 200000) * 100));
    try {
      const [limitRes, histRes] = await Promise.all([
        bankingService.checkCashLimit(selectedCashId, thresholdPaise).catch(() => null),
        bankingService.getCashCountHistory(selectedCashId).catch(() => [])
      ]);
      if (limitRes) setLimitInfo(limitRes);
      if (Array.isArray(histRes)) setHistory(histRes);
    } catch { /* ignore */ }
  };

  useEffect(() => {
    void loadCashStatus();
  }, [selectedCashId]);

  const notesPaise = DENOMINATIONS.reduce(
    (sum, d) => sum + Math.max(0, Math.floor(counts[d.key] || 0)) * d.paiseEach,
    0
  );
  const coinCountsPaise = COIN_DENOMS.reduce(
    (sum, c) => sum + Math.max(0, Math.floor(counts[c.key] || 0)) * c.paiseEach,
    0
  );
  const coinsPaise = coinCountsPaise + Math.max(0, Math.round((parseFloat(coinsRupees) || 0) * 100));
  const totalPhysicalPaise = notesPaise + coinsPaise;
  const booksBalancePaise = limitInfo?.currentBalancePaise ?? 0;
  const variancePaise = totalPhysicalPaise - booksBalancePaise;

  const handleSaveCount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCashId) return;
    setSaving(true);
    try {
      await bankingService.recordCashCount({
        cashLedgerId: selectedCashId,
        date: currentDate,
        denominations: {
          note2000: 0,
          note500: counts.note500 || 0,
          note200: counts.note200 || 0,
          note100: counts.note100 || 0,
          note50: counts.note50 || 0,
          note20: counts.note20 || 0,
          note10: counts.note10 || 0,
          note5: counts.note5 || 0,
          coins: coinsPaise
        },
        verifiedBy: verifiedBy.trim() || undefined,
        narration: narration.trim() || undefined
      });
      setCounts({});
      setCoinsRupees('');
      setNarration('');
      onStatusBanner?.(`Saved physical cash count (${formatPaise(totalPhysicalPaise)}).`);
      await loadCashStatus();
    } finally {
      setSaving(false);
    }
  };

  if (cashLedgers.length === 0) {
    return (
      <div className="bg-surface border border-line rounded p-6 text-center text-xs text-fg-muted">
        No Cash-in-Hand ledger found. Create a ledger under Cash-in-Hand to track drawer denominations.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface p-3 rounded border border-line text-xs">
        <div className="flex items-center gap-2">
          <Coins className="w-4 h-4 text-accent" />
          <span className="font-bold text-accent uppercase font-mono">Cash Drawer &amp; Limit Monitor</span>
          <select
            aria-label="Select Cash Ledger"
            value={selectedCashId}
            onChange={(e) => setSelectedCashId(e.target.value)}
            className="bg-app border border-line text-fg font-mono px-2.5 py-1 rounded"
          >
            {cashLedgers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-fg-muted">Cash Limit Alert (₹):</label>
          <NumericTextInput
            maxDecimals={2}
            value={limitPaiseInput}
            onChange={(e) => setLimitPaiseInput(e.target.value)}
            className="w-28 bg-app border border-line px-2 py-1 rounded font-mono text-fg"
          />
          <button type="button" onClick={() => void loadCashStatus()}
            className="px-2.5 py-1 bg-app border border-line hover:border-accent rounded font-mono flex items-center gap-1">
            <RefreshCw className="w-3 h-3" />
            <span>Check Limit</span>
          </button>
        </div>
      </div>

      {limitInfo && (
        <div className={`p-3 rounded border text-xs flex flex-wrap items-center justify-between gap-2 ${
          limitInfo.exceeds ? 'bg-app border-danger text-danger' : 'bg-app border-success text-success'
        }`}>
          <div className="flex items-center gap-2 font-semibold">
            {limitInfo.exceeds ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
            <span>
              {limitInfo.exceeds
                ? `Cash-in-hand (${formatPaise(limitInfo.currentBalancePaise)}) exceeds configured limit (${formatPaise(limitInfo.limitPaise)}) by ${formatPaise(limitInfo.excessPaise)}!`
                : `Cash-in-hand (${formatPaise(limitInfo.currentBalancePaise)}) is within configured limit (${formatPaise(limitInfo.limitPaise)}).`}
            </span>
          </div>
          <span className="font-mono text-[11px]">Books Balance as of {currentDate}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form onSubmit={handleSaveCount} className="bg-surface border border-line rounded p-4 space-y-3 text-xs">
          <h4 className="font-bold text-accent uppercase font-mono">Physical Cash Denomination Count ({currentDate})</h4>
          <div className="grid grid-cols-2 gap-2">
            {[...DENOMINATIONS, ...COIN_DENOMS].map((d) => {
              const qty = counts[d.key] || 0;
              return (
                <div key={d.key} className="flex items-center justify-between bg-app border border-line rounded px-2.5 py-1.5 gap-2">
                  <span className="font-mono text-fg">{d.label}</span>
                  <div className="flex items-center gap-2">
                    <NumericTextInput
                      allowDecimal={false}
                      aria-label={d.label}
                      placeholder="0"
                      value={qty || ''}
                      onChange={(e) => setCounts((prev) => ({ ...prev, [d.key]: Math.max(0, parseInt(e.target.value || '0', 10) || 0) }))}
                      className="w-16 bg-surface border border-line px-1.5 py-0.5 rounded text-right font-mono text-fg"
                    />
                    <span className="w-20 text-right font-mono text-fg-muted">{formatPaise(qty * d.paiseEach)}</span>
                  </div>
                </div>
              );
            })}
            <div className="flex items-center justify-between bg-app border border-line rounded px-2.5 py-1.5 gap-2">
              <span className="font-mono text-fg">Other Loose Coins (₹)</span>
              <NumericTextInput
                maxDecimals={2}
                aria-label="Loose Coins"
                placeholder="0.00"
                value={coinsRupees}
                onChange={(e) => setCoinsRupees(e.target.value)}
                className="w-28 bg-surface border border-line px-2 py-0.5 rounded text-right font-mono text-fg"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 bg-app border border-line rounded p-2.5 font-mono">
            <div><div className="text-fg-muted">Physical Total</div><div className="font-bold text-fg text-sm">{formatPaise(totalPhysicalPaise)}</div></div>
            <div><div className="text-fg-muted">Books Balance</div><div className="font-bold text-accent text-sm">{formatPaise(booksBalancePaise)}</div></div>
            <div>
              <div className="text-fg-muted">Variance</div>
              <div className={`font-bold text-sm ${variancePaise === 0 ? 'text-success' : 'text-danger'}`}>
                {variancePaise === 0 ? 'Matched' : `${variancePaise > 0 ? '+' : ''}${formatPaise(variancePaise)}`}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input type="text" placeholder="Verified by (Cashier / Manager)" value={verifiedBy} onChange={(e) => setVerifiedBy(e.target.value)}
              className="bg-app border border-line px-2.5 py-1.5 rounded text-fg" />
            <input type="text" placeholder="Remarks / Note" value={narration} onChange={(e) => setNarration(e.target.value)}
              className="bg-app border border-line px-2.5 py-1.5 rounded text-fg" />
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={saving || totalPhysicalPaise <= 0}
              className="px-4 py-1.5 bg-accent text-accent-fg font-bold rounded flex items-center gap-1.5 disabled:opacity-50">
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Cash Count'}</span>
            </button>
          </div>
        </form>

        <div className="bg-surface border border-line rounded overflow-hidden">
          <div className="px-4 py-2.5 border-b border-line text-xs font-bold text-accent uppercase font-mono">
            Recent Physical Cash Counts ({history.length})
          </div>
          <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-app text-fg-muted font-mono border-b border-line">
                <tr>
                  <th className="p-2 border-r border-line">Date</th>
                  <th className="p-2 border-r border-line text-right">Physical</th>
                  <th className="p-2 border-r border-line text-right">Books</th>
                  <th className="p-2 border-r border-line text-right">Diff</th>
                  <th className="p-2">Verified By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {history.length === 0 ? (
                  <tr><td colSpan={5} className="p-6 text-center text-fg-muted">No cash counts recorded yet.</td></tr>
                ) : (
                  history.map((h) => (
                    <tr key={h.id}>
                      <td className="p-2 border-r border-line font-mono">{h.date}</td>
                      <td className="p-2 border-r border-line text-right font-mono">{formatPaise(h.total_physical_paise)}</td>
                      <td className="p-2 border-r border-line text-right font-mono">{formatPaise(h.system_balance_paise)}</td>
                      <td className={`p-2 border-r border-line text-right font-mono font-bold ${h.discrepancy_paise === 0 ? 'text-success' : 'text-danger'}`}>
                        {formatPaise(h.discrepancy_paise)}
                      </td>
                      <td className="p-2 text-fg-muted">{h.verified_by || h.narration || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
