import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Scale } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useReportConfig } from '../../context/ReportConfigContext';
import { useShortcut } from '../../shortcuts/useShortcut';
import { formatPaise, formatScaledPaise } from '../../utils/formatters';
import { exportToCsv } from '../../services/tallyXml';
import { buildBalanceSheetExportData } from '../../shared/reportExportBuilders';
import { buildReportFilterSummary } from '../../shared/exportFilterSummary';
import { buildLedgerVersionKey, buildVoucherVersionKey } from '../../shared/voucherVersionKey';
import { useReportExpansion } from '../../hooks/useReportExpansion';
import { useReportEvents, useTabState } from '../../hooks/useTabState';
import { useTabScrollMemory } from '../../hooks/useTabScrollMemory';
import { collectIcaiExpandableKeys } from '../../shared/icaiHierarchyFlatten';
import { IcaiVerticalBalanceSheet } from './IcaiVerticalBalanceSheet';
import { TFormatBalanceSheet } from './TFormatBalanceSheet';
import { BalanceSheetBanners } from './BalanceSheetBanners';
import { UnmappedAccountsModal } from './UnmappedAccountsModal';
import { ReportHeadingBar } from './ReportHeadingBar';
import { ReportRangeFilterBar } from './ReportRangeFilterBar';
import { MultiFilterModal } from './MultiFilterModal';
import { EMPTY_REPORT_CRITERIA, filterIcaiReportLines, type ReportRangeCriteria } from '../../shared/reportFilterUtils';
import {
  countActiveMultiFilters,
  EMPTY_MULTI_FILTER,
  matchesMultiFilter,
  type MultiFilterSpec
} from '../../shared/reportMultiFilter';
import { getLekhaDb } from '../../services/storage';
import { IcaiBalanceSheetResult } from '../../../electron/engine/reports/icaiReports';
import { BsView, EMPTY_BS } from './reportViewModels';
import { useTranslation } from '../../i18n/LanguageContext';
import { openLedger } from '../../utils/openLedger';
import { triggerReportPrint } from '../../utils/printHelper';

export const BalanceSheetView: React.FC = () => {
  const {
    ledgers,
    vouchers,
    activeCompany,
    activeTab,
    closeActiveTab,
    currentDate,
    periodFrom,
    periodTo,
    setIsPeriodModalOpen,
    openTab
  } = useApp();
  const { config, openF12, updateSection } = useReportConfig();
  const { t, tr } = useTranslation();
  const cfg = config.balanceSheet;

  const [icaiData, setIcaiData] = useState<IcaiBalanceSheetResult | null>(null);
  const [bs, setBs] = useState<BsView>(EMPTY_BS);
  const [engineError, setEngineError] = useState<string | null>(null);
  const {
    expandedKeys: expandedLines,
    toggleKey: toggleExpandKey,
    collapseOneFromDetailed
  } = useReportExpansion(activeTab?.id, 'expandedLines', cfg.isDetailed);
  const [isUnmappedModalOpen, setIsUnmappedModalOpen] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [filterCriteria, setFilterCriteria] = useTabState<ReportRangeCriteria>(activeTab?.id, 'filterCriteria', EMPTY_REPORT_CRITERIA);
  const [multiFilter, setMultiFilter] = useTabState<MultiFilterSpec>(activeTab?.id, 'multiFilter', EMPTY_MULTI_FILTER);
  const [isMultiOpen, setIsMultiOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  useTabScrollMemory(scrollRef, activeTab?.id, Boolean(icaiData || !engineError));

  const fromDate = periodFrom || activeCompany?.financialYearStart || '';
  const toDate = periodTo || currentDate;

  useShortcut({
    scope: 'report',
    handlers: {
      toggle_report_detailed: () => updateSection('balanceSheet', { isDetailed: !cfg.isDetailed }),
      report_change_view: () => updateSection('balanceSheet', { format: cfg.format === 'icai' ? 'tformat' : 'icai' }),
      open_report_multi_filter: () => setIsMultiOpen(true)
    }
  });
  useReportEvents({
    onToggleDetailed: () => updateSection('balanceSheet', { isDetailed: !cfg.isDetailed }),
    onChangeView: () => updateSection('balanceSheet', { format: cfg.format === 'icai' ? 'tformat' : 'icai' }),
    onOpenMultiFilter: () => setIsMultiOpen(true)
  });

  useEffect(() => {
    let isMounted = true;
    const db = getLekhaDb();

    if (!db?.reports?.balanceSheet) {
      setEngineError('The database is not connected, so the Balance Sheet cannot be calculated. Restart LekhaPro and open the company again.');
      return;
    }

    db.reports
      .balanceSheet({ fromDate: fromDate || undefined, toDate })
      .then((res: any) => {
        if (!isMounted) return;
        if (!res?.success) throw new Error(res?.error || 'The database could not calculate the Balance Sheet.');
        setBs(res.data);
        setEngineError(null);
      })
      .catch((err: any) => {
        if (isMounted) setEngineError(err?.message || String(err));
      });

    if (db.reports.icaiBalanceSheet) {
      db.reports
        .icaiBalanceSheet({ fromDate: fromDate || undefined, toDate })
        .then((res: any) => {
          if (isMounted && res?.success && res.data) setIcaiData(res.data);
        })
        .catch(() => undefined);
    }

    return () => {
      isMounted = false;
    };
  }, [fromDate, toDate, buildVoucherVersionKey(vouchers), buildLedgerVersionKey(ledgers), reloadTick]);

  const hasActiveSearchFilter = Boolean(
    filterCriteria.query.trim() ||
    filterCriteria.amountOp !== 'any' ||
    countActiveMultiFilters(multiFilter) > 0
  );

  const toggleExpand = (lineCode: string) => {
    if (cfg.isDetailed && icaiData) {
      const allKeys = collectIcaiExpandableKeys(icaiData.lines, icaiData.groups).filter((k) => k !== lineCode);
      collapseOneFromDetailed(allKeys, () => updateSection('balanceSheet', { isDetailed: false }));
      return;
    }
    toggleExpandKey(lineCode);
  };

  const filteredIcaiLines = useMemo(() => {
    if (!icaiData) return [];
    const basic = filterIcaiReportLines(icaiData.lines, filterCriteria);
    return basic.filter((l) => {
      if (l.isHeader || l.isTotal) return true;
      return matchesMultiFilter(l, multiFilter, (line) => ({
        particulars: [line.label, ...(line.ledgers || []).map((x) => x.name)].join(' '),
        amountPaise: Math.abs(line.currentAmountPaise),
        isZero: line.currentAmountPaise === 0
      }));
    });
  }, [icaiData, filterCriteria, multiFilter]);

  const handleExportCsv = () => {
    const { headers, rows } = buildBalanceSheetExportData({
      icaiLines: filteredIcaiLines,
      cfg,
      expandedLines,
      tformatBs: bs
    });
    exportToCsv(`BalanceSheet_${activeCompany?.name}_as_at_${toDate}.csv`, headers, rows);
  };

  const unmappedCount = icaiData?.unmappedAccounts?.length || 0;
  const totalCurrentAssets =
    bs.assets.closingStockPaise +
    bs.assets.sundryDebtorsPaise +
    bs.assets.bankAccountsPaise +
    bs.assets.cashInHandPaise +
    (bs.assets.dutiesAndTaxesItcPaise || 0) +
    (bs.assets.otherAssetsPaise || 0);
  const totalCurrentLiab =
    bs.liabilities.sundryCreditorsPaise +
    bs.liabilities.dutiesAndTaxesPaise +
    (bs.liabilities.otherLiabilitiesPaise || 0);
  const workingCapitalPaise = totalCurrentAssets - totalCurrentLiab;

  const isBsBalanced = cfg.format === 'icai' && icaiData ? icaiData.isBalanced : bs.isBalanced;
  const activeDifferencePaise = cfg.format === 'icai' && icaiData ? icaiData.differencePaise : bs.differencePaise;

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 md:p-4 space-y-2.5 bg-app text-fg">
      <ReportHeadingBar
        title={`${t('navBalanceSheet')} • ${tr(cfg.format === 'icai' ? 'ICAI Vertical' : 'Classic View')}`}
        companyName={activeCompany?.name}
        gstin={activeCompany?.gstin}
        icon={<Scale className="w-5 h-5 text-accent" />}
        toDate={toDate}
        onBack={() => closeActiveTab()}
        onChangePeriod={() => setIsPeriodModalOpen(true)}
        isDetailed={cfg.isDetailed}
        onToggleDetailed={() => updateSection('balanceSheet', { isDetailed: !cfg.isDetailed })}
        scale={cfg.scale}
        activeFilterCount={countActiveMultiFilters(multiFilter)}
        onOpenMultiFilter={() => setIsMultiOpen(true)}
        onOpenF12={() => openF12('balanceSheet')}
        onExportCsv={handleExportCsv}
        onPrint={triggerReportPrint}
        filterSummary={buildReportFilterSummary({
          format: cfg.format,
          isDetailed: cfg.isDetailed,
          scale: cfg.scale,
          criteria: filterCriteria,
          multiFilter
        })}
        extraControls={[
          {
            label: cfg.format === 'icai' ? 'Classic View' : 'ICAI Format',
            active: cfg.format === 'tformat',
            onClick: () => updateSection('balanceSheet', { format: cfg.format === 'icai' ? 'tformat' : 'icai' }),
            title: 'Switch between ICAI Vertical and Classic View'
          }
        ]}
      />

      <BalanceSheetBanners
        engineError={engineError}
        isBsBalanced={isBsBalanced}
        differencePaise={activeDifferencePaise}
        unmappedCount={unmappedCount}
        onOpenUnmapped={() => setIsUnmappedModalOpen(true)}
      />

      {cfg.format === 'icai' && icaiData ? (
        <ReportRangeFilterBar
          criteria={filterCriteria}
          onChange={setFilterCriteria}
          placeholder={tr('Filter Balance Sheet heads or ledgers... (Ctrl+F)')}
          zeroLabel={tr('Hide ₹0 Lines')}
          showAmountFilter={true}
          rightSlot={
            isBsBalanced ? (
              <div className="inline-flex items-center gap-2 text-[11px] font-mono text-success font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  ✓ {tr('Balance Sheet is Balanced')}: ({formatPaise(icaiData?.totalEquityAndLiabilitiesPaise ?? bs.liabilities.totalLiabilitiesPaise)})
                </span>
                {cfg.showWorkingCapital && (
                  <span className="text-fg-muted hidden lg:inline">
                    • {tr('Working Capital')}: <strong className="text-accent">{formatScaledPaise(workingCapitalPaise, cfg.scale)}</strong>
                  </span>
                )}
              </div>
            ) : undefined
          }
        />
      ) : (
        isBsBalanced && (
          <div className="px-3 py-1.5 rounded-lg border border-success/50 bg-surface text-success flex flex-wrap items-center justify-between gap-2 text-xs font-mono font-semibold">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-success" />
              <span>
                ✓ {tr('Balance Sheet is Balanced')}: {tr('Liabilities')} ({formatPaise(bs.liabilities.totalLiabilitiesPaise)}) = {tr('Assets')} ({formatPaise(bs.assets.totalAssetsPaise)})
              </span>
            </div>
            {cfg.showWorkingCapital && (
              <span className="text-fg-muted">
                {tr('Working Capital')} (CA − CL): <strong className="text-accent">{formatScaledPaise(workingCapitalPaise, cfg.scale)}</strong>
              </span>
            )}
          </div>
        )
      )}

      {cfg.format === 'icai' && icaiData ? (
        <IcaiVerticalBalanceSheet
          lines={filteredIcaiLines}
          groups={icaiData.groups}
          expandedLines={expandedLines}
          forceExpandAll={cfg.isDetailed || hasActiveSearchFilter}
          toggleExpand={toggleExpand}
          onDrillDown={(name) => openLedger('', { openTab, ledgerName: name, fromDate, toDate, trail: ['Balance Sheet'] })}
          onDrillStock={() => openTab('stockSummary', 'Stock Summary')}
          onBack={() => closeActiveTab()}
          cfg={cfg}
          totalBasisPaise={icaiData.totalAssetsPaise || 0}
        />
      ) : (
        <TFormatBalanceSheet
          bs={bs}
          scale={cfg.scale}
          isDetailed={cfg.isDetailed}
          onDrillLedger={(name) => openLedger('', { openTab, ledgerName: name, fromDate, toDate, trail: ['Balance Sheet'] })}
          onDrillStock={() => openTab('stockSummary', 'Stock Summary')}
          onBack={() => closeActiveTab()}
        />
      )}

      <UnmappedAccountsModal
        isOpen={isUnmappedModalOpen}
        unmappedAccounts={icaiData?.unmappedAccounts || []}
        onClose={() => setIsUnmappedModalOpen(false)}
        onUpdated={() => setReloadTick((t) => t + 1)}
      />

      <MultiFilterModal
        isOpen={isMultiOpen}
        spec={multiFilter}
        onApply={setMultiFilter}
        onClose={() => setIsMultiOpen(false)}
        fields={[
          { key: 'particulars', label: 'Head / Ledger Name' },
          { key: 'amount', label: 'Amount (₹)' }
        ]}
      />
    </div>
  );
};
