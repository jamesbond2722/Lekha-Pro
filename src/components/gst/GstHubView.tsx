import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Gstr1TableSection } from './Gstr1TableSection';
import { Gstr3bTableSection } from './Gstr3bTableSection';
import { GstSetupWizardModal } from './GstSetupWizardModal';
import { GstVarianceDrilldownModal } from './GstVarianceDrilldownModal';
import { GstCockpitHeader } from './GstCockpitHeader';
import { GstMismatchesSection } from './GstMismatchesSection';
import { ComplianceCalendarView } from '../compliance/ComplianceCalendarView';
import { AlterMasterModal } from '../masters/AlterMasterModal';
import { useGstHubState } from './useGstHubState';
import { useGstApplicability } from './useGstApplicability';
import { computeGstr3bDueDateIso } from './gstCockpitEngine';
import { AlertCircle, AlertTriangle, ArrowLeft, Calendar, RefreshCw, Settings, ShieldAlert } from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';
import { Ledger } from '../../types';
import { monthBounds } from './gstHubMapper';
import { formatDisplayDate } from '../../shared/periodLabels';
import type { ReconcileResult } from '../../../electron/engine/gst/gstAccountingReconcileEngine';
import { Gstr2bTabPanel, ItcReversalTabPanel, StatutoryRatesTabPanel } from './GstBatch3And4Tabs';

type GstTab = 'gstr1' | 'gstr3b' | 'gstr2bRecon' | 'itcReversal' | 'hsnStatutory' | 'mismatches' | 'dueDates';

export const GstHubView: React.FC = () => {
  const {
    activeCompany, currentDate, setActiveView, openTab,
    refreshData, vouchers, ledgers, saveLedger, openVoucherModal
  } = useApp();
  const { tr } = useTranslation();

  const [activeTab, setActiveTab] = useState<GstTab>('gstr1');
  const [wizardOpen, setWizardOpen] = useState(false);
  const [varianceOpen, setVarianceOpen] = useState(false);
  const [alterLedger, setAlterLedger] = useState<Ledger | null>(null);

  const fyYear = useMemo(() => {
    const dt = new Date(currentDate || '2026-04-01');
    return dt.getMonth() >= 3 ? dt.getFullYear() : dt.getFullYear() - 1;
  }, [currentDate]);

  const gstApp = useGstApplicability(activeCompany?.gstin, currentDate);
  const loading = gstApp.loading;
  const isRegistered = Boolean(activeCompany?.gstin);

  const {
    periodMonth, setPeriodMonth, errorMsg, setErrorMsg, reconcileNote,
    gstr1Data, gstr3bData, issues, reconStatus, reconRows, comparison,
    pendingDueCount, refresh, handleImport2bFile, handleRunReconcile,
    handleRepairGstLines, handleExportGstr1Json, handleExportGstr3bJson
  } = useGstHubState({ companyGstin: activeCompany?.gstin, fyYear, currentDate });

  const { fromDate, toDate, filingPeriod } = monthBounds(periodMonth);

  // Accurate period voucher counts (never limited to B2B-only or 2B-matched-only)
  const periodCounts = useMemo(() => {
    let salesBills = 0;
    let purchaseBills = 0;
    for (const v of vouchers || []) {
      if (v.isCancelled) continue;
      if (fromDate && v.date < fromDate) continue;
      if (toDate && v.date > toDate) continue;
      if (v.voucherType === 'Sales') salesBills += 1;
      else if (v.voucherType === 'Purchase') purchaseBills += 1;
    }
    return { salesBills, purchaseBills };
  }, [vouchers, fromDate, toDate]);

  const is2bImported = reconRows.length > 0 || (comparison?.inward.gstr2bImportedItcPaise || 0) > 0;

  const tieOutResult = useMemo<ReconcileResult | null>(() => {
    if (!comparison) return null;
    const { outward, inward } = comparison;
    const salesVar = outward.booksTaxablePaise - outward.gstr1TaxablePaise;
    const outGstVar = outward.booksTaxPaise - outward.gstr1TaxPaise;
    const inGstVar = inward.booksItcPaise - inward.gstr2bImportedItcPaise;
    const gstr1Vs3bTaxDiff = outward.gstr1TaxPaise - outward.gstr3bTaxPaise;
    return {
      sales: { label: 'Outward Taxable Sales', booksPaise: outward.booksTaxablePaise, gstrValuePaise: outward.gstr1TaxablePaise, variancePaise: salesVar, breached: salesVar !== 0 },
      outputGst: { label: 'Output GST Liability', booksPaise: outward.booksTaxPaise, gstrValuePaise: outward.gstr1TaxPaise, variancePaise: outGstVar, breached: outGstVar !== 0 },
      inwardRcm: { label: 'RCM Inward Supplies', booksPaise: 0, gstrValuePaise: 0, variancePaise: 0, breached: false },
      inputGst: { label: 'Input Tax Credit (ITC)', booksPaise: inward.booksItcPaise, gstrValuePaise: inward.gstr2bImportedItcPaise, variancePaise: inGstVar, breached: is2bImported && inGstVar !== 0 },
      rule88cBreach: Math.abs(gstr1Vs3bTaxDiff) > 10000,
      rule88dBreach: is2bImported && Math.abs(inGstVar) > 10000,
      gstr1Vs3bHardLockBreach: gstr1Vs3bTaxDiff !== 0,
      warnings: []
    };
  }, [comparison, is2bImported]);

  const handleOpenGstSettings = () => {
    if (openTab) openTab('configure', 'Settings', { settingsTab: 'gst' });
    else setActiveView?.('configure');
  };

  const handleOpenVoucherById = (voucherId: string) => {
    const target = vouchers.find((v) => v.id === voucherId);
    if (target && openVoucherModal) {
      openVoucherModal(target.voucherType, { ...target, _alterMode: true } as any);
    }
  };

  const totalEligibleItc =
    gstr3bData.itcAvailableCgstPaise + gstr3bData.itcAvailableSgstPaise + gstr3bData.itcAvailableIgstPaise;
  const totalOutwardTax =
    gstr3bData.outwardCgstPaise + gstr3bData.outwardSgstPaise + gstr3bData.outwardIgstPaise;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 max-w-7xl mx-auto w-full pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setActiveView('dashboard')}
            className="p-1.5 rounded bg-surface border border-line text-fg-secondary hover:text-fg transition"
            title="Back to Home (Esc)"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-fg tracking-tight">{tr('GST Returns & Reconciliation')}</h1>
            <p className="text-xs text-fg-muted">
              {activeCompany?.name || 'Company'}
              {activeCompany?.gstin ? ` · GSTIN ${activeCompany.gstin}` : ' · Unregistered'}
              {` · FY ${fyYear}-${String(fyYear + 1).slice(-2)}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
          <label className="inline-flex items-center gap-1.5 bg-surface border border-line rounded px-2.5 py-1">
            <Calendar className="w-3.5 h-3.5 text-accent" />
            <input
              type="month"
              value={periodMonth}
              onChange={(e) => setPeriodMonth(e.target.value)}
              className="bg-transparent text-fg font-semibold focus:outline-none"
              aria-label="GST Return Period"
            />
          </label>
          <button type="button" onClick={() => setActiveTab('gstr1')} className={`px-2.5 py-1 rounded border font-semibold ${activeTab === 'gstr1' ? 'bg-accent text-accent-fg border-accent' : 'bg-surface border-line text-fg'}`}>
            GSTR-1 (Sales)
          </button>
          <button type="button" onClick={() => setActiveTab('gstr3b')} className={`px-2.5 py-1 rounded border font-semibold ${activeTab === 'gstr3b' ? 'bg-accent text-accent-fg border-accent' : 'bg-surface border-line text-fg'}`}>
            GSTR-3B
          </button>
          <button type="button" onClick={() => setActiveTab('gstr2bRecon')} className={`px-2.5 py-1 rounded border font-semibold ${activeTab === 'gstr2bRecon' ? 'bg-accent text-accent-fg border-accent' : 'bg-surface border-line text-fg'}`}>
            2B Match
          </button>
          <button type="button" onClick={() => setActiveTab('itcReversal')} className={`px-2.5 py-1 rounded border font-semibold ${activeTab === 'itcReversal' ? 'bg-accent text-accent-fg border-accent' : 'bg-surface border-line text-fg'}`}>
            ITC Reversals
          </button>
          <button type="button" onClick={() => setActiveTab('hsnStatutory')} className={`px-2.5 py-1 rounded border font-semibold ${activeTab === 'hsnStatutory' ? 'bg-accent text-accent-fg border-accent' : 'bg-surface border-line text-fg'}`}>
            HSN &amp; Rates
          </button>
          <button type="button" onClick={() => setActiveTab('mismatches')} className={`px-2.5 py-1 rounded border font-semibold ${activeTab === 'mismatches' ? 'bg-accent text-accent-fg border-accent' : 'bg-surface border-line text-fg'}`}>
            Issues ({issues.length})
          </button>
          <button type="button" onClick={() => setActiveTab('dueDates')} className={`px-2.5 py-1 rounded border font-semibold ${activeTab === 'dueDates' ? 'bg-accent text-accent-fg border-accent' : 'bg-surface border-line text-fg'}`}>
            Due Dates{pendingDueCount ? ` (${pendingDueCount})` : ''}
          </button>
          <button type="button" onClick={handleOpenGstSettings} className="p-1.5 rounded bg-surface border border-line text-fg-secondary hover:text-fg" title="GST Settings">
            <Settings className="w-4 h-4" />
          </button>
          <button type="button" onClick={refresh} disabled={loading} className="p-1.5 rounded bg-surface border border-line text-fg-secondary hover:text-fg" title="Refresh">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="p-3 rounded-lg bg-danger/10 border border-danger text-danger text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Primary Step-Card Navigation (single navigation — clicking a step opens its panel) */}
      <GstCockpitHeader
        facts={{
          isRegistered,
          salesCount: Math.max(periodCounts.salesBills, gstr1Data.b2bInvoices.length),
          purchasesCount: Math.max(periodCounts.purchaseBills, reconStatus.matchedCount + reconStatus.unmatchedCount),
          imported2bCount: reconRows.length,
          matched2bCount: reconStatus.matchedCount,
          unmatched2bCount: reconStatus.unmatchedCount,
          itcAtRiskPaise: is2bImported ? reconStatus.differencePaise : totalEligibleItc,
          healthIssueCount: issues.length,
          variancePaise: comparison?.outward ? (comparison.outward.booksTaxPaise - comparison.outward.gstr1TaxPaise) : 0,
          outputTaxPaise: totalOutwardTax,
          eligibleItcPaise: totalEligibleItc,
          netCashPayablePaise: Math.max(0, totalOutwardTax - totalEligibleItc),
          dueDateDisplay: formatDisplayDate(computeGstr3bDueDateIso(periodMonth)),
          gstr1Filed: false,
          gstr3bFiled: false
        }}
        onNavigateTab={(t) => setActiveTab(t)}
      />

      {!isRegistered && (
        <div className="p-4 rounded-lg bg-surface border border-line flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2 text-fg">
            <ShieldAlert className="w-5 h-5 text-warning shrink-0" />
            <span>Add your 15-digit GSTIN to enable GSTR-1, GSTR-3B, GSTR-2B matching, and ITC reversals.</span>
          </div>
          <button type="button" onClick={() => setWizardOpen(true)} className="lp-btn-primary text-xs">
            Set up GST Profile
          </button>
        </div>
      )}

      {isRegistered && activeTab === 'gstr1' && (
        <Gstr1TableSection data={gstr1Data} onExportJson={() => void handleExportGstr1Json()} />
      )}
      {isRegistered && activeTab === 'gstr3b' && (
        <Gstr3bTableSection data={gstr3bData} onExportJson={() => void handleExportGstr3bJson()} />
      )}
      {isRegistered && activeTab === 'gstr2bRecon' && (
        <Gstr2bTabPanel periodMonth={periodMonth} gstin={activeCompany?.gstin || ''} />
      )}
      {isRegistered && activeTab === 'itcReversal' && (
        <ItcReversalTabPanel periodMonth={periodMonth} />
      )}
      {activeTab === 'hsnStatutory' && <StatutoryRatesTabPanel />}
      {isRegistered && activeTab === 'mismatches' && (
        <GstMismatchesSection
          periodMonth={periodMonth}
          filingPeriod={filingPeriod}
          gstin={activeCompany?.gstin || ''}
          currentDate={currentDate}
          tieOutResult={tieOutResult}
          is2bImported={is2bImported}
          issues={issues}
          reconStatus={reconStatus}
          reconRows={reconRows}
          comparison={comparison}
          reconcileNote={reconcileNote}
          onImport2bFile={handleImport2bFile}
          onRunReconcile={handleRunReconcile}
          onRepairGstLines={handleRepairGstLines}
          onOpenVoucher={handleOpenVoucherById}
          onOpenVarianceDrilldown={() => setVarianceOpen(true)}
          onQuickFixTaxLedger={async (ledgerId, rateBp) => {
            const target = ledgers.find((l) => l.id === ledgerId);
            if (!target) return;
            await saveLedger({ ...target, taxRatePercent: rateBp / 100, isTaxLedger: true });
            await refreshData();
            refresh();
          }}
          onEditLedger={(ledgerId) => {
            const target = ledgers.find((l) => l.id === ledgerId);
            if (target) setAlterLedger(target);
          }}
          onRefresh={refresh}
          onError={(msg) => setErrorMsg(msg)}
        />
      )}
      {activeTab === 'dueDates' && <ComplianceCalendarView embedded />}

      <GstSetupWizardModal
        isOpen={wizardOpen}
        initialProfile={gstApp.profile}
        legalName={activeCompany?.name || 'Company'}
        onClose={() => setWizardOpen(false)}
        onSaved={() => { void refreshData(); void gstApp.refresh(); refresh(); }}
      />
      <GstVarianceDrilldownModal
        isOpen={varianceOpen}
        onClose={() => setVarianceOpen(false)}
        fromDate={fromDate}
        toDate={toDate}
        onOpenVoucher={handleOpenVoucherById}
        onRepaired={() => { void refreshData(); refresh(); }}
      />
      {alterLedger && (
        <AlterMasterModal
          isOpen={true}
          ledgerToEdit={alterLedger}
          onClose={() => setAlterLedger(null)}
          onSaved={() => { setAlterLedger(null); void refreshData(); refresh(); }}
        />
      )}
    </div>
  );
};
