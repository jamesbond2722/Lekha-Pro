import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Inbox, Wrench } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { proposalService } from '../../services/proposalService';
import { formatPaise, formatQty } from '../../utils/formatters';
import { ReportHeadingBar } from '../reports/ReportHeadingBar';

type CheckCategory = 'negativeStock' | 'duplicateLedgers' | 'cashAnomalies';

export const ReconciliationWorkbenchView: React.FC = () => {
  const { activeCompany, currentDate, ledgers, stockItems, closeActiveTab, openTab } = useApp();
  const [selectedCat, setSelectedCat] = useState<CheckCategory>('negativeStock');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const negativeStockItems = useMemo(
    () => (stockItems || []).filter((i: any) => (i.openingQtyMilli ?? 0) < 0 || (i.closingQtyMilli ?? 0) < 0),
    [stockItems]
  );

  const duplicateLedgerPairs = useMemo(() => {
    const byNorm = new Map<string, any[]>();
    for (const l of ledgers || []) {
      const key = l.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      const list = byNorm.get(key) || [];
      list.push(l);
      byNorm.set(key, list);
    }
    return [...byNorm.values()].filter((g) => g.length > 1);
  }, [ledgers]);

  const cashAnomalies = useMemo(
    () => (ledgers || []).filter((l: any) => /cash/i.test(l.name) && Math.abs(l.openingBalancePaise || 0) >= 2_000_000),
    [ledgers]
  );

  const proposeStockOpeningFix = async (item: any) => {
    const res = await proposalService.create([
      {
        sourceType: 'workbench',
        sourceId: 'reconciliation_workbench',
        rowKey: `neg_stock_${item.id}`,
        period: currentDate.slice(0, 7),
        proposalType: 'stockOpeningSet',
        reason: `Item "${item.name}" has negative opening stock (${formatQty(item.openingQtyMilli || 0, 2)})`,
        payload: {
          itemId: item.id,
          itemName: item.name,
          newOpeningQtyMilli: 0,
          newOpeningValuePaise: Math.max(0, Math.round(item.openingValuePaise || 0))
        }
      }
    ]);
    setStatusMsg(
      res.createdCount > 0
        ? `Sent proposal for "${item.name}" to Proposed Entries Inbox.`
        : `Proposal for "${item.name}" already exists in Proposed Entries Inbox.`
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-3 md:p-4 gap-3 bg-app text-fg">
      <ReportHeadingBar
        title="Reconciliation Workbench"
        subtitle="Detect data anomalies and send safe draft fixes to Proposed Entries"
        companyName={activeCompany?.name}
        gstin={activeCompany?.gstin}
        icon={<Wrench className="w-5 h-5 text-accent" />}
        toDate={currentDate}
        onBack={() => closeActiveTab()}
        onChangePeriod={() => undefined}
        extraControls={[
          { label: 'Open Proposed Entries', onClick: () => openTab('proposedEntries', 'Proposed Entries') }
        ]}
      />

      {statusMsg && (
        <div className="p-3 rounded-lg bg-success/10 border border-success text-success text-sm flex items-center justify-between">
          <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4" />{statusMsg}</span>
          <button type="button" onClick={() => openTab('proposedEntries', 'Proposed Entries')} className="underline font-semibold text-xs inline-flex items-center gap-1">
            <Inbox className="w-3.5 h-3.5" /> Review Inbox
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-4 gap-3 overflow-hidden">
        <div className="lp-card p-2.5 space-y-1.5 text-sm">
          <button
            type="button"
            onClick={() => setSelectedCat('negativeStock')}
            className={`w-full px-3 py-2 rounded text-left flex justify-between ${selectedCat === 'negativeStock' ? 'bg-accent text-accent-fg font-semibold' : 'hover:bg-row-hover text-fg'}`}
          >
            <span>Negative Stock</span>
            <span className="font-mono">{negativeStockItems.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedCat('duplicateLedgers')}
            className={`w-full px-3 py-2 rounded text-left flex justify-between ${selectedCat === 'duplicateLedgers' ? 'bg-accent text-accent-fg font-semibold' : 'hover:bg-row-hover text-fg'}`}
          >
            <span>Duplicate Ledgers</span>
            <span className="font-mono">{duplicateLedgerPairs.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedCat('cashAnomalies')}
            className={`w-full px-3 py-2 rounded text-left flex justify-between ${selectedCat === 'cashAnomalies' ? 'bg-accent text-accent-fg font-semibold' : 'hover:bg-row-hover text-fg'}`}
          >
            <span>Cash Balance Review</span>
            <span className="font-mono">{cashAnomalies.length}</span>
          </button>
        </div>

        <div className="md:col-span-3 lp-card p-4 overflow-y-auto space-y-2.5 text-sm">
          {selectedCat === 'negativeStock' && (
            negativeStockItems.length === 0 ? (
              <div className="text-fg-muted flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-success" /> No negative stock items detected.</div>
            ) : (
              negativeStockItems.map((item: any) => (
                <div key={item.id} className="p-3 rounded border border-line bg-surface-alt flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-fg">{item.name}</div>
                    <div className="text-xs text-fg-muted">Opening Qty: {formatQty(item.openingQtyMilli || 0, 2)}</div>
                  </div>
                  <button type="button" onClick={() => void proposeStockOpeningFix(item)} className="lp-btn-primary text-xs">
                    Propose Opening Fix
                  </button>
                </div>
              ))
            )
          )}

          {selectedCat === 'duplicateLedgers' && (
            duplicateLedgerPairs.length === 0 ? (
              <div className="text-fg-muted flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-success" /> No duplicate ledger names detected.</div>
            ) : (
              duplicateLedgerPairs.map((grp, i) => (
                <div key={i} className="p-3 rounded border border-line bg-surface-alt space-y-1">
                  <div className="font-semibold text-warning flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" /> Possible duplicates (suggestion only):
                  </div>
                  <div className="text-xs text-fg">{grp.map((l) => l.name).join(' · ')}</div>
                </div>
              ))
            )
          )}

          {selectedCat === 'cashAnomalies' && (
            cashAnomalies.length === 0 ? (
              <div className="text-fg-muted flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-success" /> No unusual cash balances flagged.</div>
            ) : (
              cashAnomalies.map((l: any) => (
                <div key={l.id} className="p-3 rounded border border-line bg-surface-alt flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-fg">{l.name}</div>
                    <div className="text-xs text-fg-muted">High cash balance — verify whether bank deposit (Contra) entries are pending.</div>
                  </div>
                  <span className="font-mono font-semibold text-warning">{formatPaise(Math.abs(l.openingBalancePaise || 0))}</span>
                </div>
              ))
            )
          )}
        </div>
      </div>
    </div>
  );
};
