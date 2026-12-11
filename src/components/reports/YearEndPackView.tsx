import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  RefreshCw,
  ShieldCheck
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { backupService } from '../../services/backupService';
import { runDbQuery } from '../../services/dbBridge';
import { computeDayBookVsPnlSalesTieOut } from '../../shared/salesTieOutHelper';
import { SalesTieOutReconciliationCard } from './SalesTieOutReconciliationCard';
import { ReportHeadingBar } from './ReportHeadingBar';
import { triggerReportPrint } from '../../utils/printHelper';
import type { PreCheckItem } from '../../../electron/engine/yearEndPreChecks';

const PACK_CONTENTS = [
  'CA_Audit_Workbook.xlsx — 8-sheet workbook (Trial Balance, P&L, Balance Sheet, Ledgers, Bills Ageing, Stock, GST, Day Book)',
  'Trial Balance, ICAI Balance Sheet & Profit & Loss CSV schedules',
  'GSTR-1 & GSTR-3B summaries for the financial year',
  'Debtors & Creditors Bills Outstanding ageing register',
  'SHA-256 tamper-evident Audit Trail & hash-chain verification report'
];

export const YearEndPackView: React.FC = () => {
  const {
    activeCompany,
    vouchers,
    currentDate,
    periodFrom,
    periodTo,
    closeActiveTab,
    openTab,
    setIsPeriodModalOpen
  } = useApp();

  const fromDate = periodFrom || activeCompany?.financialYearStart || '2025-04-01';
  const toDate = periodTo || activeCompany?.financialYearEnd || currentDate;

  const [checks, setChecks] = useState<PreCheckItem[]>([]);
  const [backupFresh, setBackupFresh] = useState<boolean | null>(null);
  const [loadingChecks, setLoadingChecks] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [packResult, setPackResult] = useState<{
    filePath: string;
    fileCount: number;
    sizeBytes: number;
    filesIncluded: string[];
    editLogValid: boolean;
    tbBalanced: boolean;
  } | null>(null);

  const loadPreChecks = useCallback(async () => {
    setLoadingChecks(true);
    setError(null);
    try {
      const fyList = await runDbQuery<Array<{ id: string; status?: string }>>('getFinancialYears').catch(() => []);
      const activeFy = fyList.find((f) => f.status === 'open') || fyList[0];
      if (activeFy?.id) {
        const res = await runDbQuery<{ checks?: PreCheckItem[] }>('performYearEndPreCheck', { fyId: activeFy.id });
        setChecks(res?.checks || []);
      }
      const bStat = await backupService.getAutoBackupStatus('default').catch(() => null);
      setBackupFresh(Boolean(bStat?.lastBackupAt && !bStat.warningNoBackupSevenDays));
    } catch (err: any) {
      setError(err?.message || 'Could not run year-end pre-checks.');
    } finally {
      setLoadingChecks(false);
    }
  }, []);

  useEffect(() => {
    void loadPreChecks();
  }, [loadPreChecks]);

  const salesTieOut = useMemo(() => {
    let salesCredits = 0;
    for (const v of vouchers || []) {
      if (v.isCancelled) continue;
      if (fromDate && v.date < fromDate) continue;
      if (toDate && v.date > toDate) continue;
      if (v.voucherType === 'Sales') {
        for (const e of v.entries || []) {
          if (e.type === 'Cr' && /sales/i.test(e.ledgerName || '')) {
            salesCredits += Math.round(e.amountPaise || 0);
          }
        }
      }
    }
    return computeDayBookVsPnlSalesTieOut(vouchers || [], salesCredits, fromDate, toDate);
  }, [vouchers, fromDate, toDate]);

  const handleGeneratePack = async () => {
    setGenerating(true);
    setError(null);
    try {
      const res = await backupService.exportAuditorPack({
        companyName: activeCompany?.name,
        fromDate,
        toDate
      });
      if (res) setPackResult(res);
    } catch (err: any) {
      setError(err?.message || 'Year-End Pack export failed.');
    } finally {
      setGenerating(false);
    }
  };

  const blockerCount = checks.filter((c) => c.status !== 'PASS').length + (backupFresh === false ? 1 : 0);

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-3 md:p-4 gap-3 bg-app text-fg">
      <ReportHeadingBar
        title="Year-End CA Pack"
        subtitle="Pre-audit checklist & one-click CA Audit Workbook + schedules export"
        companyName={activeCompany?.name}
        gstin={activeCompany?.gstin}
        icon={<Archive className="w-5 h-5 text-accent" />}
        fromDate={fromDate}
        toDate={toDate}
        onBack={() => closeActiveTab()}
        onChangePeriod={() => setIsPeriodModalOpen(true)}
        onPrint={triggerReportPrint}
      />

      <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pb-6">
        {error && (
          <div role="alert" className="p-3 rounded-lg border border-danger bg-danger/10 text-danger text-sm">
            {error}
          </div>
        )}

        {/* Pre-Check Blockers Card */}
        <div className="lp-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-fg">Year-End Pre-Checks</h2>
              <p className="text-xs text-fg-muted">
                {blockerCount === 0
                  ? 'All automated checks passed. Ready to generate your Year-End CA Pack.'
                  : `${blockerCount} item(s) need attention before finalising your CA handover.`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadPreChecks()}
              disabled={loadingChecks}
              className="lp-btn-secondary text-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingChecks ? 'animate-spin' : ''}`} />
              <span>Re-run Checks</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-sm">
            {checks.map((c) => (
              <div key={c.code} className="p-3 rounded-lg border border-line bg-surface-alt flex items-start gap-2.5">
                {c.status === 'PASS' ? (
                  <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="font-semibold text-fg">{c.title}</div>
                  <div className="text-xs text-fg-secondary">{c.message}</div>
                </div>
              </div>
            ))}
            <div className="p-3 rounded-lg border border-line bg-surface-alt flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                {backupFresh ? (
                  <Database className="w-4 h-4 text-success shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-danger shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-semibold text-fg">Recent Verified Backup</div>
                  <div className="text-xs text-fg-secondary">
                    {backupFresh
                      ? 'Recent .lekhabak backup found on disk.'
                      : 'No recent backup found. Create one before year-end handover.'}
                  </div>
                </div>
              </div>
              {!backupFresh && (
                <button
                  type="button"
                  onClick={() => openTab('backupRestore', 'Backup & Restore')}
                  className="text-xs text-accent font-semibold hover:underline shrink-0"
                >
                  Back up
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Day Book vs P&L Sales Tie-Out */}
        <SalesTieOutReconciliationCard tieOut={salesTieOut} defaultOpen={true} />

        {/* One-Click Export Action */}
        <div className="lp-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-fg">Generate Year-End Pack (.zip)</h2>
              <p className="text-xs text-fg-muted">
                Creates one self-contained archive with the multi-sheet Excel CA Audit Workbook, CSVs, and Audit Trail proof.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleGeneratePack()}
              disabled={generating}
              className="lp-btn-primary text-sm px-4 py-2"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{generating ? 'Generating Year-End Pack…' : 'Export Year-End Pack (.zip)'}</span>
            </button>
          </div>

          <ul className="space-y-1 text-sm text-fg-secondary list-disc pl-5">
            {PACK_CONTENTS.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>

          {packResult && (
            <div className="p-3 rounded-lg border border-success bg-success/10 text-sm space-y-1.5">
              <div className="flex flex-wrap items-center gap-3 font-semibold text-success">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-4 h-4" /> Year-End Pack Saved ({packResult.fileCount} files)
                </span>
                <span>Trial Balance: {packResult.tbBalanced ? 'Balanced ✓' : 'Check Diff'}</span>
                <span>Audit Chain: {packResult.editLogValid ? 'Untampered ✓' : 'Check Chain'}</span>
              </div>
              <div className="text-xs font-mono text-fg break-all">{packResult.filePath}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
