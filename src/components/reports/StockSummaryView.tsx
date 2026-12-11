import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Package } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useReportConfig } from '../../context/ReportConfigContext';
import { useShortcut } from '../../shortcuts/useShortcut';
import { formatPaise } from '../../utils/formatters';
import { exportStockSummaryCsv } from '../../shared/stockSummaryExport';
import { buildReportFilterSummary } from '../../shared/exportFilterSummary';
import { getLekhaDb } from '../../services/storage';
import { ReportHeadingBar } from './ReportHeadingBar';
import { useReportExpansion } from '../../hooks/useReportExpansion';
import { useEscapeUnwind, useReportEvents, useTabState } from '../../hooks/useTabState';
import { useTabScrollMemory } from '../../hooks/useTabScrollMemory';
import { useTranslation } from '../../i18n/LanguageContext';
import { triggerReportPrint } from '../../utils/printHelper';
import { ReportRangeFilterBar } from './ReportRangeFilterBar';
import { MultiFilterModal } from './MultiFilterModal';
import { StockItemVouchersModal } from './StockItemVouchersModal';
import { ItemMovementMatrixModal } from './ItemMovementMatrixModal';
import { ReportShortcutStrip } from './ReportShortcutStrip';
import { StockSummaryTable, type StockSummaryTableRow } from './StockSummaryTable';
import { useStockSummaryActions } from './useStockSummaryActions';
import { useAlterMaster } from '../masters/useAlterMaster';
import { EMPTY_REPORT_CRITERIA, filterStockSummaryRows, type ReportRangeCriteria } from '../../shared/reportFilterUtils';
import { buildVoucherVersionKey } from '../../shared/voucherVersionKey';
import {
  countActiveMultiFilters,
  EMPTY_MULTI_FILTER,
  matchesMultiFilter,
  type MultiFilterSpec
} from '../../shared/reportMultiFilter';

export const StockSummaryView: React.FC = () => {
  const { t, tr, tm } = useTranslation();
  const {
    activeCompany,
    activeTab,
    vouchers,
    godowns = [],
    stockGroups = [],
    currentDate,
    periodFrom,
    periodTo,
    setIsPeriodModalOpen,
    setActiveView,
    closeActiveTab,
    openMasterModal,
    openTab
  } = useApp();
  const { openF12, config, updateSection } = useReportConfig();
  const stkCfg = config.stockSummary;
  const { alterStockItem, modal: alterModal } = useAlterMaster();

  const fromDate = periodFrom || activeCompany?.financialYearStart || undefined;
  const toDate = periodTo || currentDate;
  const metaItemId = activeTab?.metadata?.itemId as string | undefined;
  const metaItemName = activeTab?.metadata?.itemName as string | undefined;

  const [summary, setSummary] = useState<StockSummaryTableRow[]>([]);
  const [selectedGodownId, setSelectedGodownId] = useTabState<string>(activeTab?.id, 'selectedGodownId', '');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isMovementOpen, setIsMovementOpen] = useState(false);
  const [filterCriteria, setFilterCriteria] = useTabState<ReportRangeCriteria>(
    activeTab?.id,
    'stockSummary:filterCriteria',
    EMPTY_REPORT_CRITERIA
  );
  const [multiFilter, setMultiFilter] = useTabState<MultiFilterSpec>(
    activeTab?.id,
    'stockSummary:multiFilter',
    EMPTY_MULTI_FILTER
  );
  const [isMultiOpen, setIsMultiOpen] = useState(false);
  const [drillItem, setDrillItem] = useState<StockSummaryTableRow | null>(null);
  const [selectedIdx, setSelectedIdx] = useTabState<number>(activeTab?.id, 'selectedIdx', 0);
  const [viewMode, setViewMode] = useTabState<'group' | 'item'>(activeTab?.id, 'viewMode', metaItemId ? 'item' : stkCfg.viewMode);
  const [isDetailed, setIsDetailed] = useTabState<boolean>(activeTab?.id, 'isDetailed', stkCfg.isDetailed);
  const prevStkCfgRef = useRef({ viewMode: stkCfg.viewMode, isDetailed: stkCfg.isDetailed });
  useEffect(() => {
    if (prevStkCfgRef.current.viewMode !== stkCfg.viewMode) {
      prevStkCfgRef.current.viewMode = stkCfg.viewMode;
      if (!metaItemId) setViewMode(stkCfg.viewMode);
    }
    if (prevStkCfgRef.current.isDetailed !== stkCfg.isDetailed) {
      prevStkCfgRef.current.isDetailed = stkCfg.isDetailed;
      setIsDetailed(stkCfg.isDetailed);
    }
  }, [stkCfg.viewMode, stkCfg.isDetailed, metaItemId, setViewMode, setIsDetailed]);
  const { expandedKeys: expandedGroups, toggleKey: toggleGroup } = useReportExpansion(
    activeTab?.id,
    'expandedGroups',
    isDetailed
  );
  const scrollRef = useRef<HTMLDivElement>(null);
  useTabScrollMemory(scrollRef, activeTab?.id, !loading && summary.length > 0);

  useEscapeUnwind(Boolean(drillItem), () => setDrillItem(null));

  const hasActiveSearchFilter = Boolean(
    filterCriteria.query.trim() ||
    filterCriteria.amountOp !== 'any' ||
    countActiveMultiFilters(multiFilter) > 0
  );

  useShortcut({
    scope: 'report',
    handlers: {
      toggle_report_detailed: () => setIsDetailed((d) => !d),
      open_report_multi_filter: () => setIsMultiOpen(true),
      focus_report_search: () => setIsMultiOpen(true)
    }
  });
  useEffect(() => {
    const onShowProfit = () => updateSection('stockSummary', { showAvgRate: !stkCfg.showAvgRate });
    const onValuationMode = () => updateSection('stockSummary', { showValuationMethod: !stkCfg.showValuationMethod });
    window.addEventListener('lekhapro_report_show_profit', onShowProfit);
    window.addEventListener('lekhapro_report_valuation_mode', onValuationMode);
    return () => {
      window.removeEventListener('lekhapro_report_show_profit', onShowProfit);
      window.removeEventListener('lekhapro_report_valuation_mode', onValuationMode);
    };
  }, [stkCfg.showAvgRate, stkCfg.showValuationMethod, updateSection]);
  useReportEvents({
    onToggleDetailed: () => setIsDetailed((d) => !d),
    onChangeView: () => setViewMode((m) => (m === 'group' ? 'item' : 'group')),
    onGroupMode: () => setViewMode('group'),
    onLedgerMode: () => setViewMode('item'),
    onOpenMultiFilter: () => setIsMultiOpen(true)
  });

  const voucherSig = buildVoucherVersionKey(vouchers);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const db = getLekhaDb();
    if (!db?.reports?.stockSummary) {
      setError('Cannot reach the stock summary database query.');
      setLoading(false);
      return;
    }
    db.reports
      .stockSummary({ fromDate, toDate, godownId: selectedGodownId || undefined })
      .then((res: any) => {
        if (!active) return;
        if (res?.success && Array.isArray(res.data)) setSummary(res.data);
        else setError(res?.error || 'Could not load Stock Summary.');
      })
      .catch((err: any) => {
        if (active) setError(err?.message || 'Could not load Stock Summary.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [fromDate, toDate, selectedGodownId, voucherSig]);

  const filteredSummary = useMemo(() => {
    const scoped = metaItemId ? summary.filter((s) => s.id === metaItemId) : summary;
    const effectiveCriteria = !stkCfg.showZeroItems ? { ...filterCriteria, hideZero: true } : filterCriteria;
    const basic = filterStockSummaryRows(scoped, effectiveCriteria, (n) => [tm(n)]);
    return basic.filter((item) =>
      matchesMultiFilter(item, multiFilter, (s) => ({
        particulars: s.name,
        group: s.stockGroupName || '',
        hsn: s.hsnCode,
        valuationMethod: (s as any).valuationMethod || 'WEIGHTED_AVG',
        openingQtyMilli: s.openingQtyMilli,
        inwardQtyMilli: s.inwardQtyMilli,
        outwardQtyMilli: s.outwardQtyMilli,
        closingQtyMilli: s.closingQtyMilli,
        openingValuePaise: s.openingValuePaise,
        inwardValuePaise: s.inwardValuePaise,
        outwardValuePaise: s.outwardValuePaise,
        avgRatePaise: s.avgRatePaise,
        amountPaise: s.closingValuePaise,
        isZero: s.closingQtyMilli === 0 && s.closingValuePaise === 0
      }))
    );
  }, [summary, metaItemId, filterCriteria, multiFilter, tm, stkCfg.showZeroItems]);

  const { totalOpeningValuePaise, totalInwardValuePaise, totalOutwardValuePaise, totalClosingValuePaise } = useMemo(
    () => ({
      totalOpeningValuePaise: filteredSummary.reduce((sum, item) => sum + item.openingValuePaise, 0),
      totalInwardValuePaise: filteredSummary.reduce((sum, item) => sum + item.inwardValuePaise, 0),
      totalOutwardValuePaise: filteredSummary.reduce((sum, item) => sum + item.outwardValuePaise, 0),
      totalClosingValuePaise: filteredSummary.reduce((sum, item) => sum + item.closingValuePaise, 0)
    }),
    [filteredSummary]
  );

  const handleExportCsv = () => exportStockSummaryCsv(activeCompany?.name, filteredSummary, { totalOpeningValuePaise, totalInwardValuePaise, totalOutwardValuePaise, totalClosingValuePaise });

  return (
    <div ref={scrollRef} className="flex-1 min-h-0 flex flex-col overflow-hidden p-3 md:p-4 gap-2.5 bg-app text-fg print:overflow-visible">
      <ReportHeadingBar
        title={metaItemName ? `${t('navStockSummary')} — ${tm(metaItemName)}` : t('navStockSummary')}
        companyName={activeCompany?.name}
        gstin={activeCompany?.gstin}
        icon={<Package className="w-5 h-5 text-accent" />}
        fromDate={fromDate}
        toDate={toDate}
        onBack={() => closeActiveTab()}
        onChangePeriod={() => setIsPeriodModalOpen(true)}
        isDetailed={stockGroups.length > 0 ? isDetailed : undefined}
        onToggleDetailed={stockGroups.length > 0 ? () => setIsDetailed((d) => !d) : undefined}
        activeFilterCount={countActiveMultiFilters(multiFilter)}
        onOpenMultiFilter={() => setIsMultiOpen(true)}
        onOpenF12={() => openF12('stockSummary')}
        onExportCsv={handleExportCsv}
        onPrint={triggerReportPrint}
        filterSummary={buildReportFilterSummary({ viewMode, isDetailed, criteria: filterCriteria, multiFilter, extra: [!stkCfg.showZeroItems ? 'Hide Zero: Yes' : ''] })}
        extraControls={useStockSummaryActions({
          hasGroups: stockGroups.length > 0,
          viewMode,
          setViewMode,
          openMasterModal,
          metaItemId,
          selectedItem: filteredSummary[selectedIdx],
          openTab,
          setActiveView
        })}
      />

      {error && (
        <div role="alert" className="p-2.5 bg-surface border border-danger rounded-lg text-danger text-xs flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <ReportShortcutStrip
        items={[
          { keys: 'Ctrl+F', label: 'Quick Find', onClick: () => (document.querySelector('input[placeholder*="Filter stock item"]') as HTMLElement | null)?.focus() },
          { keys: 'Alt+F12', label: 'Multi-Filter', active: countActiveMultiFilters(multiFilter) > 0, onClick: () => setIsMultiOpen(true) },
          { keys: 'Alt+M', label: 'Movement & Margin Matrix', onClick: () => setIsMovementOpen(true) },
          { keys: 'F12', label: 'Configure', onClick: () => openF12('stockSummary') }
        ]}
      />
      <ReportRangeFilterBar
        criteria={filterCriteria}
        onChange={setFilterCriteria}
        placeholder={tr('Filter stock item or HSN... (Ctrl+F)')}
        zeroLabel={tr('Hide Zero-Stock Items')}
        showAmountFilter={true}
        rightSlot={
          godowns.length > 0 ? (
            <div className="flex items-center gap-1.5 text-xs font-mono">
              <span className="text-fg-muted">{tr('Godown:')}:</span>
              <select
                aria-label="Filter by godown"
                value={selectedGodownId}
                onChange={(e) => setSelectedGodownId(e.target.value)}
                className="bg-surface-subtle border border-line rounded-lg px-2 py-1 text-fg"
              >
                <option value="">{tr('All Godowns')}</option>
                {godowns.map((g) => (
                  <option key={g.id} value={g.id}>{tm(g.name, g.localName)}</option>
                ))}
              </select>
            </div>
          ) : undefined
        }
      />

      <div className="shrink-0 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        {[
          { label: tr('Opening Stock Value'), value: totalOpeningValuePaise, cls: 'text-fg' },
          { label: tr('Total Inward (Purchases)'), value: totalInwardValuePaise, cls: 'text-warning' },
          { label: tr('Total Outward (Sales)'), value: totalOutwardValuePaise, cls: 'text-success' },
          { label: tr('Closing Stock Valuation'), value: totalClosingValuePaise, cls: 'text-accent' }
        ].map((card) => (
          <div key={card.label} className="bg-surface p-3 rounded-lg border border-line">
            <span className="text-fg-muted font-mono uppercase">{card.label}</span>
            <div className={`text-lg font-bold font-mono mt-1 tabular-nums ${card.cls}`}>{formatPaise(card.value)}</div>
          </div>
        ))}
      </div>

      <StockSummaryTable
        rows={filteredSummary}
        stockGroups={stockGroups}
        viewMode={viewMode}
        expandedGroups={expandedGroups}
        forceExpandAll={isDetailed || hasActiveSearchFilter}
        totalCount={summary.length}
        loading={loading}
        totalClosingValuePaise={totalClosingValuePaise}
        selectedIndex={selectedIdx}
        onSelectIndex={setSelectedIdx}
        onToggleGroup={toggleGroup}
        onSelectItem={setDrillItem}
        onAlterItem={alterStockItem}
        onBack={() => closeActiveTab()}
        showHsn={stkCfg.showHsn}
        showOpening={stkCfg.showOpening}
        showInwards={stkCfg.showInwards}
        showOutwards={stkCfg.showOutwards}
        showClosing={stkCfg.showClosing}
        showAvgRate={stkCfg.showAvgRate}
        showValuationMethod={stkCfg.showValuationMethod}
      />

      <StockItemVouchersModal
        item={drillItem}
        fromDate={fromDate}
        toDate={toDate}
        godownId={selectedGodownId === 'ALL' ? undefined : selectedGodownId}
        onClose={() => setDrillItem(null)}
      />
      <ItemMovementMatrixModal
        isOpen={isMovementOpen}
        onClose={() => setIsMovementOpen(false)}
        vouchers={vouchers as any}
        companyName={activeCompany?.name}
        fromDate={fromDate}
        toDate={toDate}
      />
      <MultiFilterModal
        isOpen={isMultiOpen}
        spec={multiFilter}
        onApply={setMultiFilter}
        onClose={() => setIsMultiOpen(false)}
        fields={[
          { key: 'any', label: 'Any Field' },
          { key: 'particulars', label: 'Stock Item Name' },
          { key: 'group', label: 'Parent Stock Group' },
          { key: 'hsn', label: 'HSN / SAC Code' },
          { key: 'closingQty', label: 'Closing Qty' },
          { key: 'amount', label: 'Closing Value (₹)' },
          { key: 'avgRate', label: 'Avg Rate (₹)' },
          { key: 'openingQty', label: 'Opening Qty' },
          { key: 'openingValue', label: 'Opening Value (₹)' },
          { key: 'inwardQty', label: 'Inwards Qty' },
          { key: 'inwardValue', label: 'Inwards Value (₹)' },
          { key: 'outwardQty', label: 'Outwards Qty' },
          { key: 'outwardValue', label: 'Outwards Value (₹)' },
          { key: 'valuationMethod', label: 'Costing Method' }
        ]}
      />
      {alterModal}
    </div>
  );
};
