import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileWarning, PackageMinus, ReceiptText, Scale } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getLekhaDb } from '../../services/storage';
import { formatPaise } from '../../utils/formatters';
import { ReportHeadingBar } from './ReportHeadingBar';
import { openLedger } from '../../utils/openLedger';
import type { ExceptionReportsResult } from '../../../electron/engine/reports/exceptionReportsEngine';

type ExceptionTab = 'negativeStock' | 'negativeLedgers' | 'overdueBills' | 'cancelledVouchers' | 'missingCompliance';

export const ExceptionReportsView: React.FC = () => {
  const { activeCompany, currentDate, closeActiveTab, openTab, openVoucherModal, setIsPeriodModalOpen } = useApp();
  const [tab, setTab] = useState<ExceptionTab>('negativeStock');
  const [data, setData] = useState<ExceptionReportsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const db = getLekhaDb();
    if (!db?.reports?.exceptionReports) {
      setError('Exception reports require desktop SQLite database access.');
      setLoading(false);
      return;
    }
    setLoading(true);
    db.reports
      .exceptionReports({ asOfDate: currentDate })
      .then((res: any) => {
        if (!active) return;
        if (res?.success && res.data) {
          setData(res.data);
          setError(null);
        } else {
          setError(res?.error || 'Could not load Exception Reports.');
        }
      })
      .catch((err: any) => {
        if (active) setError(err?.message || String(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [currentDate, activeCompany?.id]);

  const counts = {
    negativeStock: data?.negativeStock.length || 0,
    negativeLedgers: data?.negativeLedgers.length || 0,
    overdueBills: data?.overdueBills.length || 0,
    cancelledVouchers: data?.cancelledVouchers.length || 0,
    missingCompliance: data?.missingCompliance.length || 0
  };

  const tabs: Array<{ id: ExceptionTab; label: string; icon: React.ReactNode; count: number }> = [
    { id: 'negativeStock', label: 'Negative Stock', icon: <PackageMinus className="w-3.5 h-3.5" />, count: counts.negativeStock },
    { id: 'negativeLedgers', label: 'Negative Ledgers', icon: <Scale className="w-3.5 h-3.5" />, count: counts.negativeLedgers },
    { id: 'overdueBills', label: 'Overdue Bills', icon: <ReceiptText className="w-3.5 h-3.5" />, count: counts.overdueBills },
    { id: 'cancelledVouchers', label: 'Cancelled Vouchers', icon: <FileWarning className="w-3.5 h-3.5" />, count: counts.cancelledVouchers },
    { id: 'missingCompliance', label: 'Missing HSN / Unmapped', icon: <AlertTriangle className="w-3.5 h-3.5" />, count: counts.missingCompliance }
  ];

  return (
    <div className="flex-1 overflow-y-auto p-3 md:p-4 space-y-3 bg-app text-fg">
      <ReportHeadingBar
        title="Exception Reports"
        companyName={activeCompany?.name}
        gstin={activeCompany?.gstin}
        icon={<AlertTriangle className="w-5 h-5 text-warning" />}
        toDate={currentDate}
        onBack={() => closeActiveTab()}
        onChangePeriod={() => setIsPeriodModalOpen(true)}
      />

      <div className="flex flex-wrap gap-1.5 bg-surface p-1.5 rounded-xl border border-line">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition ${
              tab === t.id
                ? 'bg-accent text-accent-fg shadow-sm'
                : 'text-fg-secondary hover:text-fg hover:bg-surface-subtle'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
              tab === t.id ? 'bg-white/20 text-accent-fg' : t.count > 0 ? 'bg-warning/15 text-warning' : 'bg-app text-fg-muted'
            }`}>
              {t.count}
            </span>
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-xl border border-danger bg-surface text-danger text-xs font-semibold">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-6 text-center text-xs text-fg-muted">Scanning company books for exceptions...</div>
      ) : (
        <div className="bg-surface border border-line rounded-xl overflow-hidden shadow-sm">
          {counts[tab] === 0 ? (
            <div className="p-8 text-center flex flex-col items-center gap-2 text-success text-xs font-semibold">
              <CheckCircle2 className="w-6 h-6" />
              <span>No exceptions found in this category.</span>
            </div>
          ) : (
            <table className="w-full text-xs text-left border-collapse tabular-nums">
              <thead className="bg-surface-subtle border-b border-line text-fg-secondary">
                <tr>
                  <th className="py-2 px-3">Particulars</th>
                  <th className="py-2 px-3">Detail / Group</th>
                  <th className="py-2 px-3 text-right">Value / Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {tab === 'negativeStock' && data?.negativeStock.map((s) => (
                  <tr key={s.id} onClick={() => openTab('stockSummary', 'Stock Summary')} className="hover:bg-surface-subtle cursor-pointer">
                    <td className="py-2 px-3 font-semibold text-fg">{s.name}</td>
                    <td className="py-2 px-3 font-mono text-fg-muted">HSN: {s.hsnCode || '—'}</td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-danger">
                      {(s.closingQtyMilli / 1000).toFixed(2)} {s.unitSymbol}
                    </td>
                  </tr>
                ))}
                {tab === 'negativeLedgers' && data?.negativeLedgers.map((l) => (
                  <tr key={l.id} onClick={() => openLedger(l.id, { openTab, ledgerName: l.name, trail: ['Exception Reports'] })} className="hover:bg-surface-subtle cursor-pointer">
                    <td className="py-2 px-3 font-semibold text-fg">{l.name}</td>
                    <td className="py-2 px-3 text-fg-muted">{l.groupName} (Expected {l.expectedSide})</td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-danger">
                      {formatPaise(Math.abs(l.closingSignedPaise))} {l.closingSignedPaise >= 0 ? 'Dr' : 'Cr'}
                    </td>
                  </tr>
                ))}
                {tab === 'overdueBills' && data?.overdueBills.map((b, i) => (
                  <tr key={`${b.billName}_${i}`} onClick={() => openTab('billsOutstanding', 'Bills Outstanding')} className="hover:bg-surface-subtle cursor-pointer">
                    <td className="py-2 px-3 font-semibold text-fg">{b.ledgerName} · {b.billName}</td>
                    <td className="py-2 px-3 text-warning">Due {b.dueDate} ({b.overdueDays}d overdue)</td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-fg">{formatPaise(b.pendingPaise)}</td>
                  </tr>
                ))}
                {tab === 'cancelledVouchers' && data?.cancelledVouchers.map((v) => (
                  <tr key={v.id} onClick={() => openVoucherModal(v.voucherType as any)} className="hover:bg-surface-subtle cursor-pointer">
                    <td className="py-2 px-3 font-semibold text-fg">{v.voucherType} #{v.voucherNumber}</td>
                    <td className="py-2 px-3 text-fg-muted">{v.date} · {v.narration || 'Cancelled'}</td>
                    <td className="py-2 px-3 text-right font-mono text-fg-muted">{formatPaise(v.totalPaise)}</td>
                  </tr>
                ))}
                {tab === 'missingCompliance' && data?.missingCompliance.map((c, i) => (
                  <tr key={`${c.entityId}_${i}`} onClick={() => openTab('masters', 'Masters')} className="hover:bg-surface-subtle cursor-pointer">
                    <td className="py-2 px-3 font-semibold text-fg">{c.name}</td>
                    <td className="py-2 px-3 text-warning">{c.detail}</td>
                    <td className="py-2 px-3 text-right font-mono text-fg-muted">{c.kind}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
};
