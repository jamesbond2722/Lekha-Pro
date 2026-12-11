import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, ExternalLink } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { getDbBridge } from '../../services/dbBridge';
import { formatPaise, formatQty } from '../../utils/formatters';
import { useApp } from '../../context/AppContext';
import type { ImportVerificationResult } from '../../../electron/engine/importVerificationEngine';

interface Props {
  onContinue: () => void;
  onDismiss: () => void;
}

export const ImportVerificationCard: React.FC<Props> = ({ onContinue, onDismiss }) => {
  const { openTab } = useApp();
  const [res, setRes] = useState<ImportVerificationResult | null>(null);

  useEffect(() => {
    void getDbBridge()?.verifyImportedBooks?.().then((r) => {
      if (r?.success && r.data) setRes(r.data);
    });
  }, []);

  if (!res) return null;

  const lines = [
    {
      label: 'Opening Balances (Total Dr − Cr)',
      ok: res.openingDiffPaise === 0 && res.negativeOpeningLedgerCount === 0,
      detail:
        res.openingDiffPaise === 0 && res.negativeOpeningLedgerCount === 0
          ? 'Balanced'
          : `Diff: ${formatPaise(Math.abs(res.openingDiffPaise))}${res.negativeOpeningLedgerCount > 0 ? ` (${res.negativeOpeningLedgerCount} negative opening ledgers)` : ''}`,
      onOpen: () => { onDismiss(); openTab('masters', 'Masters'); }
    },
    {
      label: 'Trial Balance Closing (Dr − Cr)',
      ok: res.tbClosingDiffPaise === 0,
      detail: res.tbClosingDiffPaise === 0 ? 'Balanced' : `Diff: ${formatPaise(Math.abs(res.tbClosingDiffPaise))}`,
      onOpen: () => { onDismiss(); openTab('trialBalance', 'Trial Balance'); }
    },
    {
      label: 'Opening Stock Value vs Ledger',
      ok: res.stockValueMatched,
      detail: res.stockValueMatched
        ? 'Matched'
        : `Items: ${formatPaise(res.itemOpeningValuePaise)} vs Ledger: ${formatPaise(res.ledgerStockInHandPaise)}`,
      onOpen: () => { onDismiss(); openTab('stockSummary', 'Stock Summary'); }
    },
    {
      label: 'Negative Closing Stock Items',
      ok: res.negativeStockCount === 0,
      detail:
        res.negativeStockCount === 0
          ? 'None'
          : `${res.negativeStockCount} items negative (e.g. ${res.worstNegativeItems.map((i) => `${i.name}: ${formatQty(i.closingQtyMilli)} ${i.unitSymbol}`).join(', ')})`,
      onOpen: () => { onDismiss(); openTab('stockSummary', 'Stock Summary'); }
    },
    {
      label: 'Suspense Ledgers',
      ok: res.suspenseLedgerCount === 0,
      detail: res.suspenseLedgerCount === 0 ? 'None' : `${res.suspenseLedgerCount} suspense ledger(s) found`,
      onOpen: () => { onDismiss(); openTab('masters', 'Masters'); }
    }
  ];

  return (
    <ModalShell
      isOpen={true}
      onDismiss={onDismiss}
      onConfirm={onContinue}
      ariaLabel="Verify Imported Books"
      maxWidthClass="max-w-2xl"
      panelClassName="border-2 border-accent"
    >
      <div className="p-5 space-y-4 text-xs">
        <div>
          <h3 className="text-sm font-bold text-fg">Verify Imported Books</h3>
          <p className="text-[11px] text-fg-muted">Quick health check of your imported balances, stock and suspense accounts.</p>
        </div>
        <div className="divide-y divide-line border border-line rounded-xl overflow-hidden">
          {lines.map((line) => (
            <div key={line.label} className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-surface">
              <div className="flex items-center gap-2 min-w-0">
                {line.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-warning shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="font-semibold text-fg">{line.label}</div>
                  <div className={`text-[11px] ${line.ok ? 'text-success' : 'text-warning'}`}>{line.detail}</div>
                </div>
              </div>
              {!line.ok && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={line.onOpen}
                  className="px-2.5 py-1 rounded border border-line bg-surface-subtle hover:border-accent text-fg font-medium inline-flex items-center gap-1 shrink-0"
                >
                  <span>Open</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            tabIndex={-1}
            onClick={onContinue}
            className="px-4 py-2 rounded-lg bg-accent text-accent-fg font-bold inline-flex items-center gap-1.5"
          >
            <span>Continue to Onboarding</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
