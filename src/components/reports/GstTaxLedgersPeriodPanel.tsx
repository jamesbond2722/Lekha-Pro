/**
 * LekhaPro: Phase 8C — CGST, SGST & IGST Ledgers Period View (Change View + Excel)
 * Auto-detects CGST, SGST, and IGST duty ledgers and renders PeriodBucketsPanel for each.
 * Rule: Strictly <= 300 lines. Semantic theme tokens only.
 */

import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PeriodBucketsPanel } from './PeriodBucketsPanel';

interface GstTaxLedgersPeriodPanelProps {
  fromDate: string;
  toDate: string;
}

export const GstTaxLedgersPeriodPanel: React.FC<GstTaxLedgersPeriodPanelProps> = ({ fromDate, toDate }) => {
  const { activeCompany, ledgers, openTab } = useApp();
  const taxLedgers = useMemo(() => {
    const match = (re: RegExp) => ledgers.filter((l) => re.test(l.name));
    return {
      CGST: match(/\bcgst\b/i),
      SGST: match(/\bsgst\b/i),
      IGST: match(/\bigst\b/i)
    };
  }, [ledgers]);

  const [taxTab, setTaxTab] = useState<'CGST' | 'SGST' | 'IGST'>('CGST');
  const candidates = taxLedgers[taxTab];
  const [selectedLedgerId, setSelectedLedgerId] = useState<string>('');
  const activeLedger = candidates.find((l) => l.id === selectedLedgerId) || candidates[0] || null;

  return (
    <div className="rounded-xl border border-line bg-surface p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
        <div className="flex items-center gap-1.5" role="tablist" aria-label="GST Tax Ledgers">
          {(['CGST', 'SGST', 'IGST'] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              role="tab"
              aria-selected={taxTab === kind}
              onClick={() => { setTaxTab(kind); setSelectedLedgerId(''); }}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                taxTab === kind ? 'bg-accent text-accent-fg' : 'bg-app border border-line text-fg-secondary hover:text-fg'
              }`}
            >
              {kind} Ledger ({taxLedgers[kind].length})
            </button>
          ))}
        </div>

        {candidates.length > 1 && (
          <select
            aria-label={`Select ${taxTab} ledger`}
            value={activeLedger?.id || ''}
            onChange={(e) => setSelectedLedgerId(e.target.value)}
            className="bg-app border border-line rounded px-2 py-1 text-xs text-fg"
          >
            {candidates.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        )}
      </div>

      {!activeLedger ? (
        <p className="text-xs text-fg-muted py-4 text-center">
          No {taxTab} duty ledger found in this company yet.
        </p>
      ) : (
        <PeriodBucketsPanel
          reportKey={`gstLedger_${taxTab}`}
          targetKind="ledger"
          title={`${activeLedger.name} — Period Summary`}
          companyName={activeCompany?.name}
          ledgerId={activeLedger.id}
          fromDate={fromDate}
          toDate={toDate}
          onDrillDown={(pt) =>
            openTab('ledgerStatement', `${activeLedger.name} (${pt.bucketLabel})`, {
              ledgerId: activeLedger.id,
              fromDate: pt.fromDate,
              toDate: pt.toDate
            })
          }
        />
      )}
    </div>
  );
};
