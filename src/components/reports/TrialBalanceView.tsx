import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { triggerReportPrint } from '../../utils/printHelper';
import { getTabMemory, setTabMemory } from '../../shared/tabViewMemory';
import { useReportExpansion } from '../../hooks/useReportExpansion';
import { useReportEvents } from '../../hooks/useTabState';
import { useTabScrollMemory } from '../../hooks/useTabScrollMemory';
import { useReportConfig } from '../../context/ReportConfigContext';
import { useShortcut } from '../../shortcuts/useShortcut';
import type { TrialBalanceItem, TrialBalanceReport } from '../../types/reportTypes';
import { exportToCsv } from '../../services/tallyXml';
import { buildTrialBalanceExportData } from '../../shared/reportExportBuilders';
import { buildReportFilterSummary } from '../../shared/exportFilterSummary';
import { buildVoucherVersionKey } from '../../shared/voucherVersionKey';
import { buildTrialBalanceTree, collectTrialBalanceGroupKeys } from '../../shared/trialBalanceGrouping';
import { isStockLedgerOrGroup } from '../../shared/stockDrillHelper';
import { ReportHeadingBar } from './ReportHeadingBar';
import { ReportRangeFilterBar } from './ReportRangeFilterBar';
import { MultiFilterModal } from './MultiFilterModal';
import { TrialBalanceTable } from './TrialBalanceTable';
import { TrialBalanceDiffModal } from './TrialBalanceDiffModal';
import { TrialBalanceStatusBar } from './TrialBalanceStatusBar';
import { EMPTY_REPORT_CRITERIA, filterTrialBalanceItems, type ReportRangeCriteria } from '../../shared/reportFilterUtils';
import { useTranslation } from '../../i18n/LanguageContext';
import { openLedger } from '../../utils/openLedger';
import { countActiveMultiFilters, EMPTY_MULTI_FILTER, matchesMultiFilter, type MultiFilterSpec } from '../../shared/reportMultiFilter';

export const TrialBalanceView: React.FC = () => {
  const {
    activeCompany,
    activeTab,
    closeActiveTab,
    currentDate,
    openTab,
    periodFrom,
    periodTo,
    vouchers,
    setPeriod,
    setIsPeriodModalOpen
  } = useApp();
  const { config, openF12, updateSection } = useReportConfig();
  const { t, tr, tm } = useTranslation();
  const cfg = config.trialBalance;

  const fromDate = periodFrom || activeCompany?.financialYearStart || '';
  const toDate = periodTo || currentDate;

  const empty: TrialBalanceReport = { items: [] as TrialBalanceItem[], totalOpeningDrPaise: 0, totalOpeningCrPaise: 0, totalDebitPaise: 0, totalCreditPaise: 0, totalClosingDrPaise: 0, totalClosingCrPaise: 0, isBalanced: true };

  const [data, setData] = useState<typeof empty | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [filterCriteria, setFilterCriteria] = useState<ReportRangeCriteria>(() =>
    getTabMemory(activeTab?.id, 'filterCriteria', EMPTY_REPORT_CRITERIA)
  );
  const [multiFilter, setMultiFilter] = useState<MultiFilterSpec>(() =>
    getTabMemory(activeTab?.id, 'multiFilter', EMPTY_MULTI_FILTER)
  );
  const [isMultiOpen, setIsMultiOpen] = useState(false);
  const [isDiffOpen, setIsDiffOpen] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const {
    expandedKeys: expandedGroups,
    toggleKey: toggleGroupKey,
    collapseOneFromDetailed
  } = useReportExpansion(activeTab?.id, 'expandedGroups', cfg.isDetailed);
  const [selectedIdx, setSelectedIdx] = useState<number>(() => getTabMemory(activeTab?.id, 'selectedIdx', 0));
  const scrollRef = useRef<HTMLDivElement>(null);
  useTabScrollMemory(scrollRef, activeTab?.id, !loading && Boolean(data));

  useShortcut({
    scope: 'report',
    handlers: {
      toggle_report_detailed: () => updateSection('trialBalance', { isDetailed: !cfg.isDetailed }),
      open_report_multi_filter: () => setIsMultiOpen(true)
    }
  });
  useReportEvents({
    onToggleDetailed: () => updateSection('trialBalance', { isDetailed: !cfg.isDetailed }),
    onChangeView: () => updateSection('trialBalance', { viewMode: cfg.viewMode === 'group' ? 'ledger' : 'group' }),
    onGroupMode: () => updateSection('trialBalance', { viewMode: 'group' }),
    onLedgerMode: () => updateSection('trialBalance', { viewMode: 'ledger' }),
    onOpenMultiFilter: () => setIsMultiOpen(true)
  });

  useEffect(() => {
    let cancelled = false;
    const db = (window as any).lekhaDb;

    if (!db?.reports?.trialBalance) {
      setError('The database is not connected, so the Trial Balance cannot be calculated. Restart LekhaPro and open the company again.');
      setLoading(false);
      return;
    }

    setLoading(true);
    db.reports
      .trialBalance({ fromDate: fromDate || undefined, toDate, includeZero: cfg.showZeroBalances })
      .then((res: any) => {
        if (cancelled) return;
        if (!res?.success) throw new Error(res?.error || 'The database could not calculate the Trial Balance.');
        setData(res.data);
        setError(null);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || String(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fromDate, toDate, cfg.showZeroBalances, reloadNonce, buildVoucherVersionKey(vouchers)]);

  const report = data || empty;
  const distinctGroups = useMemo(
    () => Array.from(new Set(report.items.map((i) => i.groupName))).sort(),
    [report.items]
  );

  const filteredItems = useMemo(() => {
    const basicFiltered = filterTrialBalanceItems(report.items, filterCriteria, (n) => [tm(n)]);
    return basicFiltered.filter((item) =>
      matchesMultiFilter(item, multiFilter, (i) => ({
        particulars: i.ledgerName,
        group: i.groupName,
        drCr: i.closingDrPaise > 0 ? 'Dr' : i.closingCrPaise > 0 ? 'Cr' : '',
        amountPaise: Math.max(i.closingDrPaise, i.closingCrPaise, i.debitPaise, i.creditPaise),
        isZero: i.closingDrPaise === 0 && i.closingCrPaise === 0 && i.debitPaise === 0 && i.creditPaise === 0
      }))
    );
  }, [report.items, filterCriteria, multiFilter, tm]);

  const handleDrillDown = (item: TrialBalanceItem) => {
    if (isStockLedgerOrGroup(item.ledgerName, item.groupName)) {
      openTab('stockSummary', 'Stock Summary');
      return;
    }
    openLedger(item.ledgerId, {
      openTab,
      ledgerName: item.ledgerName,
      fromDate,
      toDate,
      trail: ['Trial Balance', item.groupName]
    });
  };

  const hasActiveSearchFilter = Boolean(
    filterCriteria.query.trim() ||
    filterCriteria.groupName !== 'ALL' ||
    filterCriteria.drCr !== 'ALL' ||
    filterCriteria.amountOp !== 'any' ||
    countActiveMultiFilters(multiFilter) > 0
  );

  const toggleGroup = (grpKey: string) => {
    if (cfg.isDetailed) {
      const treeRoots = buildTrialBalanceTree(filteredItems, report.groups || [], cfg.sortBy);
      const allKeys = collectTrialBalanceGroupKeys(treeRoots).filter((k) => k !== grpKey);
      collapseOneFromDetailed(allKeys, () => updateSection('trialBalance', { isDetailed: false }));
      return;
    }
    toggleGroupKey(grpKey);
  };

  const handleExportCsv = () => {
    const { headers, rows } = buildTrialBalanceExportData({
      items: filteredItems,
      groups: report.groups,
      cfg,
      expandedGroups,
      showOpeningDiffRow: !hasActiveSearchFilter,
      totals: report
    });
    exportToCsv(`TrialBalance_${activeCompany?.name}_${fromDate}_to_${toDate}.csv`, headers, rows);
  };

  const vSum = report.diagnostics?.voucherDateSummary;
  const hasAlertBanner = !report.isBalanced || Boolean(
    vSum && vSum.totalVouchers > 0 && vSum.inPeriodVouchers === 0 && vSum.minDate && vSum.maxDate
  );

  return (
    <div ref={scrollRef} className="flex-1 min-h-0 flex flex-col overflow-hidden p-3 md:p-4 gap-2.5 bg-app text-fg print:overflow-visible">
      <ReportHeadingBar
        title={`${t('navTrialBalance')} (${tr(cfg.viewMode === 'group' ? 'Group-wise' : 'Ledger-wise')})`}
        companyName={activeCompany?.name}
        gstin={activeCompany?.gstin}
        icon={<FileSpreadsheet className="w-5 h-5 text-accent" />}
        fromDate={fromDate}
        toDate={toDate}
        onBack={() => closeActiveTab()}
        onChangePeriod={() => setIsPeriodModalOpen(true)}
        isDetailed={cfg.isDetailed}
        onToggleDetailed={() => updateSection('trialBalance', { isDetailed: !cfg.isDetailed })}
        scale={cfg.scale}
        activeFilterCount={countActiveMultiFilters(multiFilter)}
        onOpenMultiFilter={() => setIsMultiOpen(true)}
        onOpenF12={() => openF12('trialBalance')}
        onExportCsv={handleExportCsv}
        onPrint={triggerReportPrint}
        filterSummary={buildReportFilterSummary({ viewMode: cfg.viewMode, isDetailed: cfg.isDetailed, scale: cfg.scale, criteria: filterCriteria, multiFilter, extra: [!cfg.showZeroBalances ? 'Hide ₹0: Yes' : ''] })}
        extraControls={[
          {
            label: cfg.viewMode === 'group' ? 'Ledger-wise' : 'Group-wise',
            active: cfg.viewMode === 'ledger',
            onClick: () => updateSection('trialBalance', { viewMode: cfg.viewMode === 'group' ? 'ledger' : 'group' }),
            title: 'Toggle Group-wise Summary vs Flat Ledger-wise'
          },
          {
            label: 'Bills & Ageing',
            onClick: () => openTab('billsOutstanding', 'Bills Outstanding')
          }
        ]}
      />

      {error && (
        <div role="alert" className="p-2.5 rounded-lg border border-danger bg-surface text-danger text-xs font-semibold">
          {error}
        </div>
      )}
      {loading && !error && (
        <div className="px-1 text-xs text-fg-muted font-mono">{tr('Calculating the Trial Balance from the database...')}</div>
      )}

      {hasAlertBanner && (
        <TrialBalanceStatusBar
          report={report}
          filteredCount={filteredItems.length}
          onOpenDiagnose={() => setIsDiffOpen(true)}
          onSwitchPeriod={(minD, maxD) => setPeriod?.(minD, maxD)}
        />
      )}

      <ReportRangeFilterBar
        criteria={filterCriteria}
        onChange={(next) => {
          setFilterCriteria(next);
          setTabMemory(activeTab?.id, 'filterCriteria', next);
        }}
        placeholder={tr('Filter ledger or group... (Ctrl+F)')}
        groups={distinctGroups}
        showDrCr={true}
        showAmountFilter={true}
        rightSlot={
          !hasAlertBanner ? (
            <TrialBalanceStatusBar
              compact={true}
              report={report}
              filteredCount={filteredItems.length}
              onOpenDiagnose={() => setIsDiffOpen(true)}
              onSwitchPeriod={(minD, maxD) => setPeriod?.(minD, maxD)}
            />
          ) : undefined
        }
      />

      <TrialBalanceTable
        items={filteredItems}
        groups={report.groups}
        cfg={cfg}
        expandedGroups={expandedGroups}
        forceExpandAll={cfg.isDetailed || hasActiveSearchFilter}
        selectedIndex={selectedIdx}
        onSelectIndex={(idx) => { setSelectedIdx(idx); setTabMemory(activeTab?.id, 'selectedIdx', idx); }}
        onToggleGroup={toggleGroup}
        onDrillLedger={handleDrillDown}
        onBack={() => closeActiveTab()}
        showOpeningDiffRow={!hasActiveSearchFilter}
        totals={report}
      />

      <MultiFilterModal
        isOpen={isMultiOpen}
        spec={multiFilter}
        onApply={(next) => { setMultiFilter(next); setTabMemory(activeTab?.id, 'multiFilter', next); }}
        onClose={() => setIsMultiOpen(false)}
      />

      {report.diagnostics && (
        <TrialBalanceDiffModal
          isOpen={isDiffOpen}
          diagnostics={report.diagnostics}
          onClose={() => setIsDiffOpen(false)}
          onSwitchPeriod={(minD, maxD) => setPeriod?.(minD, maxD)}
          onRepairStockOpening={() => {
            const db = (window as any).lekhaDb;
            if (!db?.query) return;
            void db.query('reports:repairStockOpening', {}).then(() => setReloadNonce((n) => n + 1));
          }}
        />
      )}
    </div>
  );
};
