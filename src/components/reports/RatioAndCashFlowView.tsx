import React, { useEffect, useState } from 'react';
import { Activity, ArrowDownLeft, ArrowUpRight, TrendingUp } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatPaise } from '../../utils/formatters';
import { exportToCsv } from '../../services/tallyXml';
import { ReportHeadingBar } from './ReportHeadingBar';
import type { RatioAndCashFlowReport } from '../../../electron/engine/reports/ratioAndCashFlowEngine';
import { useTranslation } from '../../i18n/LanguageContext';
import { KeyboardList } from '../common/KeyboardList';
import { buildVoucherVersionKey } from '../../shared/voucherVersionKey';

export const RatioAndCashFlowView: React.FC = () => {
  const { tr } = useTranslation();
  const {
    activeCompany,
    closeActiveTab,
    openTab,
    currentDate,
    periodFrom,
    periodTo,
    setIsPeriodModalOpen,
    vouchers
  } = useApp();

  const fromDate = periodFrom || activeCompany?.financialYearStart || '';
  const toDate = periodTo || currentDate;

  const [report, setReport] = useState<RatioAndCashFlowReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activePane, setActivePane] = useState<'ratios' | 'cashflow'>('ratios');
  const [ratioIdx, setRatioIdx] = useState(0);
  const [cashflowIdx, setCashflowIdx] = useState(0);

  useEffect(() => {
    let active = true;
    const db = (window as any).lekhaDb;
    if (!db?.reports?.ratioAndCashFlow) {
      setError('Ratio Analysis & Cash Flow backend query is unavailable.');
      setLoading(false);
      return;
    }
    setLoading(true);
    db.reports
      .ratioAndCashFlow({ fromDate: fromDate || undefined, toDate })
      .then((res: any) => {
        if (!active) return;
        if (!res?.success) throw new Error(res?.error || 'Could not compute Ratio & Cash Flow.');
        setReport(res.data);
        setError(null);
      })
      .catch((err: any) => {
        if (active) setError(err?.message || String(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [fromDate, toDate, buildVoucherVersionKey(vouchers)]);

  const handleExportCsv = () => {
    if (!report) return;
    const headers = ['Section', 'Metric / Month', 'Value / Inflow', 'Outflow', 'Net Flow'];
    const rows = [
      ...report.ratios.map((r) => ['Ratio', r.label, r.displayValue, r.formula, '']),
      ...report.monthlyCashFlow.map((m) => [
        'Cash Flow',
        m.monthLabel,
        (m.inflowPaise / 100).toFixed(2),
        (m.outflowPaise / 100).toFixed(2),
        (m.netFlowPaise / 100).toFixed(2)
      ])
    ];
    exportToCsv(`RatioAndCashFlow_${activeCompany?.name || 'LekhaPro'}_${toDate}.csv`, headers, rows);
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-5 space-y-4 bg-app text-fg">
      <ReportHeadingBar
        title={tr('Ratio Analysis & Cash Flow')}
        subtitle={tr('Liquidity, profitability ratios & monthly cash/bank movement • Click any metric to inspect statement')}
        companyName={activeCompany?.name}
        gstin={activeCompany?.gstin}
        icon={<Activity className="w-5 h-5 text-accent" />}
        fromDate={fromDate}
        toDate={toDate}
        onBack={() => closeActiveTab()}
        onChangePeriod={() => setIsPeriodModalOpen(true)}
        onExportCsv={handleExportCsv}
        onPrint={() => window.print()}
      />

      {error && <div role="alert" className="p-3 rounded border border-danger bg-surface text-danger text-xs">{error}</div>}
      {loading && <div className="text-xs font-mono text-fg-muted">{tr('Calculating ratios & cash flow…')}</div>}

      {report && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => openTab('balanceSheet', 'Balance Sheet')}
            className="text-left bg-surface border border-line hover:border-accent rounded-lg p-3.5 transition"
          >
            <div className="text-xs font-mono uppercase text-fg-muted">{tr('Working Capital')}</div>
            <div className="text-lg font-bold font-mono text-accent mt-1">{formatPaise(report.workingCapitalPaise)}</div>
            <div className="text-[11px] text-fg-muted mt-0.5">{tr('CA − CL (click to inspect)')}</div>
          </button>

          <button
            type="button"
            onClick={() => openTab('universalReport', 'Cash Book', { reportId: 'cash_book' })}
            className="text-left bg-surface border border-line hover:border-accent rounded-lg p-3.5 transition"
          >
            <div className="text-xs font-mono uppercase text-fg-muted">{tr('Cash & Bank Balance')}</div>
            <div className="text-lg font-bold font-mono text-success mt-1">{formatPaise(report.cashAndBankPaise)}</div>
            <div className="text-[11px] text-fg-muted mt-0.5">{tr('Liquid cash + bank funds')}</div>
          </button>

          <button
            type="button"
            onClick={() => openTab('universalReport', 'Receivables Ageing', { reportId: 'receivables_ageing' })}
            className="text-left bg-surface border border-line hover:border-accent rounded-lg p-3.5 transition"
          >
            <div className="text-xs font-mono uppercase text-fg-muted">{tr('Receivables / Payables')}</div>
            <div className="text-sm font-bold font-mono text-fg mt-1">
              Dr: {formatPaise(report.sundryDebtorsPaise)}
            </div>
            <div className="text-xs font-mono text-fg-muted mt-0.5">
              Cr: {formatPaise(report.sundryCreditorsPaise)}
            </div>
          </button>

          <div className="bg-surface border border-line rounded-lg p-3.5">
            <div className="text-xs font-mono uppercase text-fg-muted flex items-center justify-between">
              <span>{tr('Net Cash Flow')}</span>
              <TrendingUp className="w-3.5 h-3.5 text-accent" />
            </div>
            <div className={`text-lg font-bold font-mono mt-1 ${report.netCashFlowPaise >= 0 ? 'text-success' : 'text-danger'}`}>
              {formatPaise(report.netCashFlowPaise)}
            </div>
            <div className="text-[11px] text-fg-muted font-mono mt-0.5">
              In: {formatPaise(report.totalInflowPaise)}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Ratios Table */}
        <div className="bg-surface border border-line rounded-lg overflow-hidden">
          <div className="bg-app px-4 py-2.5 border-b border-line text-xs font-bold uppercase font-mono text-accent flex items-center justify-between">
            <span>Principal Accounting Ratios</span>
            <span className="text-[10px] font-normal text-fg-muted">↑ ↓ • Enter Open • → Cash Flow</span>
          </div>
          <table className="w-full text-xs text-left border-collapse">
            <KeyboardList
              as="tbody"
              className="divide-y divide-line"
              items={report?.ratios || []}
              active={activePane === 'ratios'}
              selectedIndex={ratioIdx}
              onSelectIndex={(idx) => {
                setActivePane('ratios');
                setRatioIdx(idx);
              }}
              getKey={(r) => r.id}
              getText={(r) => r.label}
              onEnter={(r) =>
                openTab(
                  r.targetView,
                  r.targetView === 'pnl'
                    ? 'Profit & Loss'
                    : r.targetView === 'balanceSheet'
                    ? 'Balance Sheet'
                    : 'Trial Balance'
                )
              }
              onArrowRight={() => (report?.monthlyCashFlow?.length || 0) > 0 && setActivePane('cashflow')}
              onEsc={() => closeActiveTab()}
              emptyMessage={loading ? tr('Calculating ratios & cash flow…') : 'No ratios calculated yet.'}
              renderItem={(r, _idx, isSelected) => {
                const active = isSelected && activePane === 'ratios';
                return (
                  <tr
                    key={r.id}
                    onClick={() =>
                      openTab(
                        r.targetView,
                        r.targetView === 'pnl'
                          ? 'Profit & Loss'
                          : r.targetView === 'balanceSheet'
                          ? 'Balance Sheet'
                          : 'Trial Balance'
                      )
                    }
                    className={`cursor-pointer transition ${
                      active ? 'bg-accent-soft ring-1 ring-inset ring-accent' : 'hover:bg-app/60'
                    }`}
                  >
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-fg flex items-center gap-1.5">
                        {active && <span className="text-accent font-bold">▶</span>}
                        <span>{r.label}</span>
                      </div>
                      <div className="text-[11px] text-fg-muted font-mono">{r.formula}</div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-accent text-sm whitespace-nowrap">
                      {r.displayValue}
                    </td>
                  </tr>
                );
              }}
            />
          </table>
        </div>

        {/* Monthly Cash Flow */}
        <div className="bg-surface border border-line rounded-lg overflow-hidden">
          <div className="bg-app px-4 py-2.5 border-b border-line text-xs font-bold uppercase font-mono text-accent flex items-center justify-between">
            <span>Cash &amp; Bank Flow Summary (Monthly)</span>
            <span className="text-[10px] font-normal text-fg-muted">← Ratios</span>
          </div>
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-app/60 border-b border-line text-fg-muted font-mono uppercase">
                <th className="py-2 px-3">Month</th>
                <th className="py-2 px-3 text-right">Inflow</th>
                <th className="py-2 px-3 text-right">Outflow</th>
                <th className="py-2 px-3 text-right">Net Flow</th>
              </tr>
            </thead>
            <KeyboardList
              as="tbody"
              className="divide-y divide-line"
              items={report?.monthlyCashFlow || []}
              active={activePane === 'cashflow'}
              selectedIndex={cashflowIdx}
              onSelectIndex={(idx) => {
                setActivePane('cashflow');
                setCashflowIdx(idx);
              }}
              getKey={(m) => m.monthKey}
              getText={(m) => m.monthLabel}
              onArrowLeft={() => (report?.ratios?.length || 0) > 0 && setActivePane('ratios')}
              onEsc={() => closeActiveTab()}
              emptyMessage={loading ? tr('Calculating ratios & cash flow…') : 'No cash or bank transactions in this period yet.'}
              renderItem={(m, _idx, isSelected) => {
                const active = isSelected && activePane === 'cashflow';
                return (
                  <tr
                    key={m.monthKey}
                    className={`transition ${
                      active ? 'bg-accent-soft ring-1 ring-inset ring-accent font-semibold' : 'hover:bg-app/50'
                    }`}
                  >
                    <td className="py-2 px-3 font-medium text-fg">
                      {active && <span className="text-accent font-bold mr-1">▶</span>}
                      {m.monthLabel}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-success">
                      <span className="inline-flex items-center gap-0.5"><ArrowDownLeft className="w-3 h-3" />{formatPaise(m.inflowPaise, false)}</span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-danger">
                      <span className="inline-flex items-center gap-0.5"><ArrowUpRight className="w-3 h-3" />{formatPaise(m.outflowPaise, false)}</span>
                    </td>
                    <td className={`py-2 px-3 text-right font-mono font-bold ${m.netFlowPaise >= 0 ? 'text-accent' : 'text-danger'}`}>
                      {formatPaise(m.netFlowPaise)}
                    </td>
                  </tr>
                );
              }}
            />
          </table>
        </div>
      </div>
    </div>
  );
};
