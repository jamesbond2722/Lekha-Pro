import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, TrendingDown, TrendingUp } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useReportConfig } from '../../context/ReportConfigContext';
import { useShortcut } from '../../shortcuts/useShortcut';
import { formatScaledPaise } from '../../utils/formatters';
import { exportToCsv } from '../../services/tallyXml';
import { buildPnlExportData } from '../../shared/reportExportBuilders';
import { buildReportFilterSummary } from '../../shared/exportFilterSummary';
import { buildLedgerVersionKey, buildVoucherVersionKey } from '../../shared/voucherVersionKey';
import { useReportExpansion } from '../../hooks/useReportExpansion';
import { useReportEvents, useTabState } from '../../hooks/useTabState';
import { useTabScrollMemory } from '../../hooks/useTabScrollMemory';
import { collectIcaiExpandableKeys } from '../../shared/icaiHierarchyFlatten';
import { IcaiVerticalProfitAndLoss } from './IcaiVerticalProfitAndLoss';
import { TFormatProfitAndLoss } from './TFormatProfitAndLoss';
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
import { IcaiProfitAndLossResult } from '../../../electron/engine/reports/icaiReports';
import { PnlView, EMPTY_PNL } from './reportViewModels';
import { useTranslation } from '../../i18n/LanguageContext';
import { openLedger } from '../../utils/openLedger';
import { computeDayBookVsPnlSalesTieOut } from '../../shared/salesTieOutHelper';
import { SalesTieOutReconciliationCard } from './SalesTieOutReconciliationCard';
import { triggerReportPrint } from '../../utils/printHelper';

export const ProfitAndLossView: React.FC = () => {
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
  const cfg = config.pnl;

  const [icaiData, setIcaiData] = useState<IcaiProfitAndLossResult | null>(null);
  const [pnl, setPnl] = useState<PnlView>(EMPTY_PNL);
  const [engineError, setEngineError] = useState<string | null>(null);
  const {
    expandedKeys: expandedLines,
    toggleKey: toggleExpandKey,
    collapseOneFromDetailed
  } = useReportExpansion(activeTab?.id, 'expandedLines', cfg.isDetailed);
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
      toggle_report_detailed: () => updateSection('pnl', { isDetailed: !cfg.isDetailed }),
      report_change_view: () => updateSection('pnl', { format: cfg.format === 'icai' ? 'tformat' : 'icai' }),
      open_report_multi_filter: () => setIsMultiOpen(true)
    }
  });
  useReportEvents({
    onToggleDetailed: () => updateSection('pnl', { isDetailed: !cfg.isDetailed }),
    onChangeView: () => updateSection('pnl', { format: cfg.format === 'icai' ? 'tformat' : 'icai' }),
    onOpenMultiFilter: () => setIsMultiOpen(true)
  });

  useEffect(() => {
    let isMounted = true;
    const db = getLekhaDb();

    if (!db?.reports?.pnl) {
      setEngineError('The database is not connected, so the Profit and Loss cannot be calculated. Restart LekhaPro and open the company again.');
      return;
    }

    db.reports
      .pnl({ fromDate: fromDate || undefined, toDate })
      .then((res: any) => {
        if (!isMounted) return;
        if (!res?.success) throw new Error(res?.error || 'The database could not calculate the Profit and Loss.');
        setPnl(res.data);
        setEngineError(null);
      })
      .catch((err: any) => {
        if (isMounted) setEngineError(err?.message || String(err));
      });

    if (db.reports.icaiPnl) {
      db.reports
        .icaiPnl({ fromDate: fromDate || undefined, toDate })
        .then((res: any) => {
          if (isMounted && res?.success && res.data) setIcaiData(res.data);
        })
        .catch(() => undefined);
    }

    return () => {
      isMounted = false;
    };
  }, [fromDate, toDate, buildVoucherVersionKey(vouchers), buildLedgerVersionKey(ledgers)]);

  const hasActiveSearchFilter = Boolean(
    filterCriteria.query.trim() ||
    filterCriteria.amountOp !== 'any' ||
    countActiveMultiFilters(multiFilter) > 0
  );

  const toggleExpand = (lineCode: string) => {
    if (cfg.isDetailed && icaiData) {
      const allKeys = collectIcaiExpandableKeys(icaiData.lines, icaiData.groups).filter((k) => k !== lineCode);
      collapseOneFromDetailed(allKeys, () => updateSection('pnl', { isDetailed: false }));
      return;
    }
    toggleExpandKey(lineCode);
  };

  const handleDrillPnl = (_line: any, ledgerName?: string) => {
    if (ledgerName === 'Opening Stock' || ledgerName === 'Less: Closing Stock') {
      openTab('stockSummary', 'Stock Summary');
      return;
    }
    if (ledgerName) {
      openLedger('', { openTab, ledgerName, fromDate, toDate, trail: ['Profit & Loss'] });
      return;
    }
    openTab('trialBalance', 'Trial Balance');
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
    const { headers, rows } = buildPnlExportData({
      icaiLines: filteredIcaiLines,
      cfg,
      pnl,
      expandedLines
    });
    exportToCsv(`ProfitAndLoss_${activeCompany?.name}_${fromDate}_to_${toDate}.csv`, headers, rows);
  };

  const salesTieOut = useMemo(() => {
    const pnlSales = pnl?.salesTotalPaise || 0;
    return computeDayBookVsPnlSalesTieOut(vouchers || [], pnlSales, fromDate, toDate);
  }, [vouchers, pnl?.salesTotalPaise, fromDate, toDate]);

  const netProfit = icaiData?.netProfitPaise ?? pnl.netProfitPaise;

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 md:p-4 space-y-2.5 bg-app text-fg">
      <ReportHeadingBar
        title={`${t('navProfitAndLoss')} • ${tr(cfg.format === 'icai' ? 'ICAI Vertical' : 'Classic View')}`}
        companyName={activeCompany?.name}
        gstin={activeCompany?.gstin}
        icon={<BarChart3 className="w-5 h-5 text-accent" />}
        fromDate={fromDate}
        toDate={toDate}
        onBack={() => closeActiveTab()}
        onChangePeriod={() => setIsPeriodModalOpen(true)}
        isDetailed={cfg.isDetailed}
        onToggleDetailed={() => updateSection('pnl', { isDetailed: !cfg.isDetailed })}
        scale={cfg.scale}
        activeFilterCount={countActiveMultiFilters(multiFilter)}
        onOpenMultiFilter={() => setIsMultiOpen(true)}
        onOpenF12={() => openF12('pnl')}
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
            onClick: () => updateSection('pnl', { format: cfg.format === 'icai' ? 'tformat' : 'icai' }),
            title: 'Toggle between ICAI Vertical and Classic View'
          }
        ]}
      />

      {engineError && (
        <div role="alert" className="p-3 rounded-lg border border-danger bg-surface text-danger text-xs font-semibold">
          {engineError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-surface p-3 rounded-lg border border-line">
          <div className="text-xs text-fg-muted font-mono uppercase">{tr('Revenue from Operations')}</div>
          <div className="text-xl font-bold font-mono text-fg mt-1">
            {formatScaledPaise(pnl.salesTotalPaise, cfg.scale)}
          </div>
        </div>
        <div className="bg-surface p-3 rounded-lg border border-line">
          <div className="text-xs text-fg-muted font-mono uppercase flex items-center justify-between">
            <span>{t('repGrossProfit')}</span>
            {pnl.salesTotalPaise > 0 && (
              <span className="font-bold text-accent">
                {((pnl.grossProfitPaise / pnl.salesTotalPaise) * 100).toFixed(1)}%
              </span>
            )}
          </div>
          <div className="text-xl font-bold font-mono text-accent mt-1">
            {formatScaledPaise(pnl.grossProfitPaise, cfg.scale)}
          </div>
        </div>
        <div className="bg-surface p-3 rounded-lg border border-line">
          <div className="text-xs text-fg-muted font-mono uppercase flex items-center justify-between">
            <span>{t('repNetProfit')}</span>
            <span className="inline-flex items-center gap-1">
              {pnl.salesTotalPaise > 0 && (
                <span className={`font-bold ${netProfit >= 0 ? 'text-success' : 'text-danger'}`}>
                  {((netProfit / pnl.salesTotalPaise) * 100).toFixed(1)}%
                </span>
              )}
              {netProfit >= 0 ? <TrendingUp className="w-3.5 h-3.5 text-success" /> : <TrendingDown className="w-3.5 h-3.5 text-danger" />}
            </span>
          </div>
          <div className={`text-xl font-bold font-mono mt-1 ${netProfit >= 0 ? 'text-success' : 'text-danger'}`}>
            {formatScaledPaise(netProfit, cfg.scale)}
          </div>
        </div>
      </div>

      {cfg.format === 'icai' && icaiData && (
        <ReportRangeFilterBar
          criteria={filterCriteria}
          onChange={setFilterCriteria}
          placeholder={tr('Filter P&L heads or ledgers... (Ctrl+F)')}
          zeroLabel={tr('Hide ₹0 Lines')}
          showAmountFilter={true}
        />
      )}

      {cfg.format === 'icai' && icaiData ? (
        <IcaiVerticalProfitAndLoss
          lines={filteredIcaiLines}
          groups={icaiData.groups}
          expandedLines={expandedLines}
          forceExpandAll={cfg.isDetailed || hasActiveSearchFilter}
          toggleExpand={toggleExpand}
          cfg={cfg}
          revenueBasisPaise={pnl.salesTotalPaise}
          onBack={() => closeActiveTab()}
          onDrillDown={handleDrillPnl}
        />
      ) : (
        <>
          <TFormatProfitAndLoss
            pnl={pnl}
            netProfit={netProfit}
            cfg={cfg}
            onBack={() => closeActiveTab()}
            onDrillLedger={(name) => openLedger('', { openTab, ledgerName: name, fromDate, toDate, trail: ['Profit & Loss'] })}
            onDrillStock={() => openTab('stockSummary', 'Stock Summary')}
          />
          <SalesTieOutReconciliationCard tieOut={salesTieOut} />
        </>
      )}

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
