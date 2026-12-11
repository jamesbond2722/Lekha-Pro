import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Copy, Edit3, FileText, Printer, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { triggerReportPrint } from '../../utils/printHelper';
import { getTabMemory, setTabMemory } from '../../shared/tabViewMemory';
import { useTabScrollMemory } from '../../hooks/useTabScrollMemory';
import { useStickyScrollPadding } from '../../hooks/useTableFit';
import { useReportConfig } from '../../context/ReportConfigContext';
import { useReportShortcuts } from '../../hooks/useReportShortcuts';
import { keyHint } from '../../shortcuts/shortcutHints';
import { formatDateToDisplay, formatPaise } from '../../utils/formatters';
import { appConfirm } from '../../utils/appDialog';
import { exportToCsv } from '../../services/tallyXml';
import { buildDayBookExportData } from '../../shared/registerExportBuilders';
import { buildReportFilterSummary } from '../../shared/exportFilterSummary';
import { DayBookFilterBar } from './DayBookFilterBar';
import { ReportHeadingBar } from './ReportHeadingBar';
import { ReportShortcutStrip } from './ReportShortcutStrip';
import { DayBookModalsAndMenus } from './DayBookModalsAndMenus';
import { EMPTY_DAYBOOK_ADVANCED, type DayBookAdvancedCriteria } from '../../shared/reportFilterUtils';
import { EMPTY_MULTI_FILTER, countActiveMultiFilters, type MultiFilterSpec } from '../../shared/reportMultiFilter';
import { filterDayBookVouchers } from '../../shared/dayBookFilterHelpers';
import { KeyboardList } from '../common/KeyboardList';
import { getVoucherPrintMeta } from '../print/printDocumentConfig';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useHiddenRegisterRows } from '../../hooks/useHiddenRegisterRows';
import { useTranslation } from '../../i18n/LanguageContext';
import { useRowMarking } from '../../hooks/useRowMarking';
import { computeDayBookTypedSummary } from '../../shared/voucherOrderingAndTotals';
import type { MarkColorSlot } from '../ui/DataTable';
import { getVoucherTypePillClasses } from '../../shared/voucherTypeBadgeStyles';
import { HUB_FOCUS_LIST_EVENT } from '../hub/hubTypes';
const MARK_ROW_CLASSES: Record<MarkColorSlot, string> = {
  1: 'border-l-[3px] border-l-mark-1 bg-mark-1-soft font-semibold text-fg',
  2: 'border-l-[3px] border-l-mark-2 bg-mark-2-soft font-semibold text-fg',
  3: 'border-l-[3px] border-l-mark-3 bg-mark-3-soft font-semibold text-fg',
  4: 'border-l-[3px] border-l-mark-4 bg-mark-4-soft font-semibold text-fg',
};
const DEBIT_VOUCHER_TYPES = new Set(['Sales', 'Receipt', 'Debit Note']);
interface DayBookViewProps {
  /** Opens filtered to one voucher type (used by the Sales and Purchase Registers). */
  initialVoucherType?: string;
  /** Inside a hub: Back and Esc return to the hub list instead of closing the tab. */
  embedded?: boolean;
}
export const DayBookView: React.FC<DayBookViewProps> = ({ initialVoucherType, embedded = false }) => {
  const {
    vouchers, ledgers = [], activeCompany, closeActiveTab: closeTabNow, openVoucherModal, deleteVoucher,
    setPrintVoucher, setPrintMode, periodFrom, periodTo, setIsPeriodModalOpen, currentDate, activeTab,
  } = useApp();
  const closeActiveTab = embedded ? () => window.dispatchEvent(new Event(HUB_FOCUS_LIST_EVENT)) : closeTabNow;
  const { config, openF12, updateSection } = useReportConfig();
  const { t, tr, tm } = useTranslation();
  const cfg = config.daybook;
  const initialFilterTerm = typeof activeTab?.metadata?.filterTerm === 'string' ? activeTab.metadata.filterTerm : '';
  const [searchTerm, setSearchTerm] = useState(initialFilterTerm);
  useEffect(() => {
    if (typeof activeTab?.metadata?.filterTerm === 'string') setSearchTerm(activeTab.metadata.filterTerm);
  }, [activeTab?.id, activeTab?.metadata?.filterTerm]);
  const [selectedType, setSelectedType] = useState<string>(initialVoucherType ?? 'ALL');
  const [includeNonAccounting, setIncludeNonAccounting] = useState<boolean>(false);
  const [auditPill, setAuditPill] = useState<'ALL' | 'CREATED' | 'ALTERED' | 'CANCELLED'>('ALL');
  const [advancedFilter, setAdvancedFilter] = useState<DayBookAdvancedCriteria>(EMPTY_DAYBOOK_ADVANCED);
  const [multiFilter, setMultiFilter] = useState<MultiFilterSpec>(EMPTY_MULTI_FILTER);
  const [isMultiOpen, setIsMultiOpen] = useState(false);
  const [isColumnarOpen, setIsColumnarOpen] = useState(false);
  const [isVchTypeOpen, setIsVchTypeOpen] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<{ pos: { x: number; y: number }; vch: any; idx: number } | null>(null);
  const [selectedIdx, setSelectedIdx] = useState(() => getTabMemory(activeTab?.id, 'selectedIdx', -1));
  const scrollRef = useRef<HTMLDivElement>(null);
  const didAutoScrollRef = useRef(false);
  useTabScrollMemory(scrollRef, activeTab?.id);
  useStickyScrollPadding(4, scrollRef);
  const [fromDate, setFromDate] = useState<string>(periodFrom || activeCompany?.financialYearStart || currentDate);
  const [toDate, setToDate] = useState<string>(periodTo || currentDate);
  useEffect(() => {
    if (periodFrom) setFromDate(periodFrom);
    if (periodTo) setToDate(periodTo);
  }, [periodFrom, periodTo]);
  const debouncedSearch = useDebouncedValue(searchTerm, 160);
  const searchIndex = useMemo(() => {
    const idx = new Map<string, string>();
    for (const v of vouchers) {
      idx.set(v.id, [v.voucherNumber, v.partyName, v.narration, ...v.entries.map((e) => e.ledgerName)].filter(Boolean).join('\n').toLowerCase());
    }
    return idx;
  }, [vouchers]);
  const filtered = useMemo(
    () =>
      filterDayBookVouchers({
        vouchers, searchIndex, showCancelled: cfg.showCancelled, sortOrder: cfg.sortOrder,
        selectedType, includeNonAccounting, fromDate, toDate, auditPill,
        debouncedSearch, advancedFilter, multiFilter
      }),
    [vouchers, searchIndex, cfg.showCancelled, cfg.sortOrder, selectedType, includeNonAccounting, fromDate, toDate, auditPill, debouncedSearch, advancedFilter, multiFilter]
  );
  const { visibleRows: visibleFiltered, hiddenCount, restoreAll } = useHiddenRegisterRows(filtered, Math.max(0, selectedIdx));
  const totalFilteredPaise = useMemo(() => visibleFiltered.reduce((sum, v) => sum + v.totalAmountPaise, 0), [visibleFiltered]);
  const typedSummary = useMemo(() => computeDayBookTypedSummary(visibleFiltered), [visibleFiltered]);
  // Phase P1 (F4): Open at top (row 0 for Oldest, last row only for Newest); reset to top on sort/filter/period change
  useEffect(() => {
    if (visibleFiltered.length === 0) return;
    const targetIdx = cfg.sortOrder === 'date_desc' ? visibleFiltered.length - 1 : 0;
    if (!didAutoScrollRef.current) {
      didAutoScrollRef.current = true;
      setSelectedIdx((prev) => (prev >= 0 && prev < visibleFiltered.length ? prev : targetIdx));
    } else {
      setSelectedIdx(targetIdx);
    }
    if (scrollRef.current) {
      requestAnimationFrame(() => {
        if (scrollRef.current) scrollRef.current.scrollTop = 0;
      });
    }
  }, [visibleFiltered.length, cfg.sortOrder, selectedType, fromDate, toDate, debouncedSearch]);
  const handleSelectIndex = (idx: number) => {
    setSelectedIdx(idx);
    setTabMemory(activeTab?.id, 'selectedIdx', idx);
  };
  const toggleDateSort = () => updateSection('daybook', { sortOrder: cfg.sortOrder === 'date_desc' ? 'date_asc' : 'date_desc' });
  const marking = useRowMarking(
    visibleFiltered,
    {
      getKey: (v) => v.id,
      getDebitPaise: (v) => (DEBIT_VOUCHER_TYPES.has(v.voucherType) ? v.totalAmountPaise : 0),
      getCreditPaise: (v) => (!DEBIT_VOUCHER_TYPES.has(v.voucherType) ? v.totalAmountPaise : 0),
    },
    handleSelectIndex,
  );
  useReportShortcuts({
    onToggleDetailed: () => updateSection('daybook', { isDetailed: !cfg.isDetailed }),
    onOpenMultiFilter: () => setIsMultiOpen(true),
    onDuplicateVoucher: () => {
      const vch = visibleFiltered[Math.max(0, selectedIdx)];
      if (vch) openVoucherModal(vch.voucherType, { ...vch, _isDuplicate: true } as any);
    },
    onCancelVoucher: () => {
      const vch = visibleFiltered[Math.max(0, selectedIdx)];
      if (!vch || vch.isCancelled || !deleteVoucher) return;
      void appConfirm(`Void/cancel ${vch.voucherType} ${vch.voucherNumber}?`, 'Cancel Voucher').then((ok) => {
        if (ok) void deleteVoucher(vch.id);
      });
    },
    onAddVoucher: () => openVoucherModal((selectedType !== 'ALL' ? selectedType : 'Sales') as any),
    onOpenColumnar: () => setIsColumnarOpen(true),
    onOpenVoucherTypes: () => setIsVchTypeOpen(true),
  });
  const appliedFilters = buildReportFilterSummary({ isDetailed: cfg.isDetailed, multiFilter, extra: [selectedType !== 'ALL' ? `Type: ${selectedType}` : '', `Order: ${cfg.sortOrder === 'date_desc' ? 'Newest First' : 'Oldest First'}`, searchTerm.trim() ? `Search: "${searchTerm.trim()}"` : ''] });
  const handleExportCsv = (onlyMarked = false) => {
    const source = onlyMarked ? visibleFiltered.filter((v) => marking.markedMap.has(v.id)) : visibleFiltered;
    const built = buildDayBookExportData({ filtered: source, cfg, totalFilteredPaise: source.reduce((s, v) => s + v.totalAmountPaise, 0), appliedFilterSummary: appliedFilters });
    exportToCsv(`DayBook_${activeCompany?.name}${onlyMarked ? '_Marked' : ''}.csv`, built.headers, built.rows, { columnTypes: built.columnTypes, rowKinds: built.rowKinds });
  };
  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-3 md:p-4 gap-2.5 bg-app text-fg print:overflow-visible">
      <ReportHeadingBar
        title={t('navDayBook')}
        companyName={activeCompany?.name}
        gstin={activeCompany?.gstin}
        icon={<BookOpen className="w-5 h-5 text-accent" />}
        fromDate={fromDate}
        toDate={toDate}
        onBack={() => closeActiveTab()}
        onChangePeriod={() => setIsPeriodModalOpen(true)}
        isDetailed={cfg.isDetailed}
        onToggleDetailed={() => updateSection('daybook', { isDetailed: !cfg.isDetailed })}
        activeFilterCount={countActiveMultiFilters(multiFilter)}
        onOpenMultiFilter={() => setIsMultiOpen(true)}
        onOpenF12={() => openF12('daybook')}
        onExportCsv={() => handleExportCsv(false)}
        onPrint={triggerReportPrint}
        filterSummary={appliedFilters}
        extraControls={[
          { label: cfg.sortOrder === 'date_desc' ? 'Newest ↓' : 'Oldest ↑', onClick: toggleDateSort, title: 'One-click switch between Oldest First (1st -> 31st) and Newest First' },
          { label: `Columnar (${keyHint('report_columnar')})`, onClick: () => setIsColumnarOpen(true), title: 'Open Audit Columnar Register & Pivot-Ready Excel' },
          { label: '+ New Voucher', onClick: () => openVoucherModal('Sales'), active: true },
        ]}
      />
      <ReportShortcutStrip items={[
        { keys: keyHint('report_search_focus'), label: 'Quick Find', onClick: () => (document.querySelector('input[placeholder*="Search"]') as HTMLElement | null)?.focus() },
        { keys: keyHint('report_multi_filter'), label: 'Multi-Filter', active: countActiveMultiFilters(multiFilter) > 0, onClick: () => setIsMultiOpen(true) },
        { keys: keyHint('report_voucher_types'), label: 'Voucher Types', onClick: () => setIsVchTypeOpen(true) },
        { keys: keyHint('report_columnar'), label: 'Columnar', onClick: () => setIsColumnarOpen(true) },
        { keys: keyHint('list_mark_space') || 'Space', label: 'Mark Row' },
        { keys: keyHint('report_toggle_detailed'), label: cfg.isDetailed ? 'Summary' : 'Detailed', active: cfg.isDetailed, onClick: () => updateSection('daybook', { isDetailed: !cfg.isDetailed }) },
        { keys: keyHint('f12_configure'), label: 'Configure', onClick: () => openF12('daybook') }
      ]} />
      <DayBookFilterBar
        searchTerm={searchTerm} setSearchTerm={setSearchTerm} selectedType={selectedType} setSelectedType={setSelectedType}
        fromDate={fromDate} setFromDate={setFromDate} toDate={toDate} setToDate={setToDate}
        auditPill={auditPill} setAuditPill={setAuditPill} includeNonAccounting={includeNonAccounting} setIncludeNonAccounting={setIncludeNonAccounting}
        advanced={advancedFilter} setAdvanced={setAdvancedFilter}
        rightSlot={<div className="flex items-center gap-2 text-xs font-mono text-fg-muted">{hiddenCount > 0 && <button type="button" onClick={restoreAll} className="px-2 py-0.5 rounded border border-warning text-warning font-mono">{tr('Restore')} ({hiddenCount}) Alt+U</button>}<span>{tr('Showing {count} vouchers', { count: visibleFiltered.length })}</span></div>}
      />
      <div className="flex-1 min-h-0 flex flex-col bg-surface border border-line rounded-lg overflow-hidden print:overflow-visible">
        <div ref={scrollRef} className="flex-1 min-h-0 overflow-auto scroll-pt-10 print:overflow-visible">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-surface-subtle">
              <tr className="border-b border-line text-xs font-mono text-fg-secondary uppercase">
                <th className="py-2 px-3 whitespace-nowrap">{t('vchDate')}</th>
                <th className="py-2 px-2 whitespace-nowrap">{tr('Type')}</th>
                <th className="py-2 px-2 whitespace-nowrap">{t('vchVoucherNo')}</th>
                <th className="py-2 px-3 whitespace-nowrap">{t('vchParticulars')}</th>
                {cfg.showNarration && <th className="py-2 px-2 whitespace-nowrap">{t('vchNarration')}</th>}
                <th className="py-2 px-3 text-right whitespace-nowrap">{t('invAmount')}</th>
                <th className="print:hidden py-2 px-3 text-center whitespace-nowrap">{tr('Actions')}</th>
              </tr>
            </thead>
            <KeyboardList
              as="tbody"
              className="divide-y divide-line"
              items={visibleFiltered}
              selectedIndex={Math.max(0, selectedIdx)}
              onSelectIndex={handleSelectIndex}
              getKey={(v) => v.id}
              getText={(v) => v.partyName || v.entries[0]?.ledgerName || v.voucherNumber}
              onEnter={(v) => openVoucherModal(v.voucherType, v)}
              onSpace={(_v, idx) => marking.toggleSpaceAt(idx)}
              onShiftSpace={(_v, idx) => marking.markRangeTo(idx)}
              onCtrlSpace={() => marking.toggleAllVisible()}
              onEsc={() => { if (!marking.handleEscWithMarks()) closeActiveTab(); }}
              emptyMessage={tr('No transactions match the selected filters.')}
              renderItem={(vch, idx, isSelected) => {
                const markSlot = marking.markedMap.get(vch.id);
                const rowClass = markSlot ? MARK_ROW_CLASSES[markSlot] : isSelected ? 'bg-row-selected border-l-[3px] border-l-accent font-semibold text-fg' : 'hover:bg-row-hover border-l-[3px] border-l-transparent';
                return (
                  <tr key={vch.id} onClick={() => openVoucherModal(vch.voucherType, vch)} onContextMenu={(e) => { e.preventDefault(); handleSelectIndex(idx); setCtxMenu({ pos: { x: e.clientX, y: e.clientY }, vch, idx }); }} className={`cursor-pointer transition ${rowClass}`}>
                    <td className="py-1.5 px-3 font-mono text-fg-secondary whitespace-nowrap">{formatDateToDisplay(vch.date)}</td>
                    <td className="py-1.5 px-2 whitespace-nowrap"><span className={`px-2 py-0.5 rounded text-2xs font-bold uppercase font-mono border ${getVoucherTypePillClasses(vch.voucherType)}`}>{tr(vch.voucherType)}</span></td>
                    <td className="py-1.5 px-2 font-mono text-accent font-bold whitespace-nowrap">{vch.voucherNumber}</td>
                    <td className="py-1.5 px-3 text-fg font-medium max-w-[260px]">
                      <div className="truncate">{tm(vch.partyName || vch.entries[0]?.ledgerName || '')}</div>
                      {cfg.isDetailed && vch.entries.length > 0 && (
                        <div className="text-2xs font-normal font-mono text-fg-muted mt-0.5 space-y-0.5">
                          {vch.entries.map((e, i) => (<div key={i}>{e.type} {tm(e.ledgerName)}: {formatPaise(e.amountPaise)}</div>))}
                        </div>
                      )}
                    </td>
                    {cfg.showNarration && <td className="py-1.5 px-2 text-fg-muted text-xs truncate max-w-[200px]">{vch.narration || '-'}</td>}
                    <td className="py-1.5 px-3 text-right lp-num font-bold text-fg whitespace-nowrap">{formatPaise(vch.totalAmountPaise)}</td>
                    <td className="print:hidden py-1.5 px-3 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center space-x-1">
                        <button onClick={(e) => { e.stopPropagation(); setPrintVoucher(vch); setPrintMode('taxInvoice'); }} className="p-1 rounded bg-app hover:bg-surface text-fg" title={getVoucherPrintMeta(vch).a4ButtonTitle}><FileText className="w-3.5 h-3.5" /></button>
                        {getVoucherPrintMeta(vch).supportsThermal && <button onClick={(e) => { e.stopPropagation(); setPrintVoucher(vch); setPrintMode('thermal'); }} className="p-1 rounded bg-app hover:bg-surface text-accent" title="Print Thermal Receipt"><Printer className="w-3.5 h-3.5" /></button>}
                        <button onClick={(e) => { e.stopPropagation(); openVoucherModal(vch.voucherType, { ...vch, _isDuplicate: true } as any); }} className="p-1 rounded bg-app hover:bg-surface text-fg-muted hover:text-accent" title="Duplicate Voucher (Alt+2)"><Copy className="w-3.5 h-3.5" /></button>
                        <button onClick={(e) => { e.stopPropagation(); openVoucherModal(vch.voucherType, { ...vch, _alterMode: true } as any); }} className="p-1 rounded bg-app hover:bg-surface text-accent" title="Alter Voucher (Enter)"><Edit3 className="w-3.5 h-3.5" /></button>
                        <button onClick={async (e) => { e.stopPropagation(); if (await appConfirm(`Are you sure you want to delete ${vch.voucherType} ${vch.voucherNumber}?`, 'Cancel Voucher')) await deleteVoucher(vch.id); }} className="p-1 rounded bg-app hover:bg-surface text-danger" title="Delete Voucher"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                );
              }}
            />
            <tfoot className="sticky bottom-0 z-10 bg-surface-subtle border-t-2 border-line font-mono text-xs font-bold">
              <tr>
                <td colSpan={cfg.showNarration ? 5 : 4} className="py-2 px-3 text-fg">
                  {selectedType === 'ALL'
                    ? `${tr('Summary')} (${visibleFiltered.length}): Sales ${formatPaise(typedSummary.salesOutwardPaise)} · Purchases ${formatPaise(typedSummary.purchaseInwardPaise)} · Receipts ${formatPaise(typedSummary.receiptsPaise)} · Payments ${formatPaise(typedSummary.paymentsPaise)}`
                    : `${tr('Total')} ${tr(selectedType)} (${visibleFiltered.length})`}
                </td>
                <td className="py-2 px-3 text-right text-accent lp-num">{selectedType === 'ALL' ? '—' : formatPaise(totalFilteredPaise)}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      <DayBookModalsAndMenus
        marking={marking}
        onExportMarked={() => handleExportCsv(true)}
        onPrintMarked={triggerReportPrint}
        ctxMenu={ctxMenu}
        onCloseCtxMenu={() => setCtxMenu(null)}
        openVoucherModal={openVoucherModal}
        setPrintVoucher={setPrintVoucher}
        setPrintMode={setPrintMode}
        deleteVoucher={deleteVoucher}
        isVchTypeOpen={isVchTypeOpen}
        onCloseVchType={() => setIsVchTypeOpen(false)}
        onSelectType={(vt) => setSelectedType(vt)}
        isColumnarOpen={isColumnarOpen}
        onCloseColumnar={() => setIsColumnarOpen(false)}
        visibleFiltered={visibleFiltered}
        ledgers={ledgers}
        fromDate={fromDate}
        toDate={toDate}
        selectedType={selectedType}
        isMultiOpen={isMultiOpen}
        multiFilter={multiFilter}
        onApplyMultiFilter={setMultiFilter}
        onCloseMultiFilter={() => setIsMultiOpen(false)}
      />
    </div>
  );
};