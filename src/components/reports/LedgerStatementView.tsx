import React, { useEffect, useMemo, useRef, useState } from 'react';
import { copyText } from '../../utils/copyText';
import { BookOpen } from 'lucide-react';
import { buildPaymentReminderText, openPaymentReminderWhatsApp } from '../../utils/ledgerReminderHelper';
import { useApp } from '../../context/AppContext';
import { useReportConfig } from '../../context/ReportConfigContext';
import { useReportShortcuts } from '../../hooks/useReportShortcuts';
import { keyHint } from '../../shortcuts/shortcutHints';
import { appConfirm } from '../../utils/appDialog';
import { exportToCsv } from '../../services/tallyXml';
import { buildLedgerStatementExportData } from '../../shared/registerExportBuilders';
import { buildReportFilterSummary } from '../../shared/exportFilterSummary';
import { compareVouchersChronological } from '../../shared/voucherOrderingAndTotals';
import { LedgerStatementTable } from './LedgerStatementTable';
import { LedgerStatementFilterStrip } from './LedgerStatementFilterStrip';
import { ReportHeadingBar } from './ReportHeadingBar';
import { MultiFilterModal } from './MultiFilterModal';
import { ColumnarRegisterModal } from './ColumnarRegisterModal';
import { ReportShortcutStrip } from './ReportShortcutStrip';
import { triggerReportPrint } from '../../utils/printHelper';
import { buildVoucherVersionKey } from '../../shared/voucherVersionKey';
import { useEscapeUnwind, useReportEvents, useTabState } from '../../hooks/useTabState';
import { useTabScrollMemory } from '../../hooks/useTabScrollMemory';
import { useHiddenRegisterRows } from '../../hooks/useHiddenRegisterRows';
import { useTranslation } from '../../i18n/LanguageContext';
import {
  countActiveMultiFilters,
  EMPTY_MULTI_FILTER,
  matchesMultiFilter,
  type MultiFilterSpec
} from '../../shared/reportMultiFilter';
import type { FullLedgerRow, FullLedgerStatementResult, LedgerMonthlyRow } from '../../../electron/engine/reports/ledgerStatementEngine';

export const LedgerStatementView: React.FC = () => {
  const {
    activeCompany, ledgers, vouchers, activeTab, activeTabId, openTab, renameTab, closeActiveTab,
    openVoucherModal, deleteVoucher, currentDate, periodFrom, periodTo, setIsPeriodModalOpen
  } = useApp();
  const { config, openF12, updateSection } = useReportConfig();
  const { tr, tm } = useTranslation();
  const metaLedgerId = activeTab?.metadata?.ledgerId as string | undefined;
  const metaLedgerName = activeTab?.metadata?.ledgerName as string | undefined;
  const metaTrail = Array.isArray(activeTab?.metadata?.trail) ? (activeTab?.metadata?.trail as string[]) : undefined;
  const metaInitialViewMode = activeTab?.metadata?.initialViewMode as 'monthly' | 'vouchers' | undefined;
  const metaFromDate = activeTab?.metadata?.fromDate as string | undefined;
  const metaToDate = activeTab?.metadata?.toDate as string | undefined;

  const baseCfg = config.ledgerStatement;
  const [tabViewMode, setTabViewMode] = useTabState<'monthly' | 'vouchers'>(
    activeTab?.id,
    'viewMode',
    metaInitialViewMode || baseCfg.viewMode || 'monthly'
  );
  const cfg = useMemo(() => ({ ...baseCfg, viewMode: tabViewMode }), [baseCfg, tabViewMode]);

  const [selectedLedgerId, setSelectedLedgerId] = useState<string>(() => {
    if (metaLedgerId) return metaLedgerId;
    if (metaLedgerName) {
      const m = ledgers.find((l) => l.name.toLowerCase() === metaLedgerName.toLowerCase());
      if (m) return m.id;
    }
    return ledgers[0]?.id || '';
  });

  useEffect(() => {
    if (metaLedgerId) setSelectedLedgerId(metaLedgerId);
    else if (metaLedgerName) {
      const m = ledgers.find((l) => l.name.toLowerCase() === metaLedgerName.toLowerCase());
      if (m) setSelectedLedgerId(m.id);
    }
  }, [activeTab?.id, metaLedgerId, metaLedgerName, ledgers]);

  const [monthOverride, setMonthOverride] = useTabState<{ from: string; to: string } | null>(activeTab?.id, 'monthOverride', null);
  const fromDate = monthOverride?.from || metaFromDate || periodFrom || activeCompany?.financialYearStart || '';
  const toDate = monthOverride?.to || metaToDate || periodTo || currentDate;

  const [data, setData] = useState<FullLedgerStatementResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterSpec, setFilterSpec] = useTabState<MultiFilterSpec>(activeTab?.id, 'filterSpec', EMPTY_MULTI_FILTER);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isColumnarOpen, setIsColumnarOpen] = useState(false);
  const [selectedIdx, setSelectedIdx] = useTabState<number>(activeTab?.id, 'selectedIdx', 0);
  const searchRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  useTabScrollMemory(scrollRef, activeTab?.id, Boolean(data));

  const unwindMonth = () => {
    setMonthOverride(null);
    setTabViewMode('monthly');
  };
  useEscapeUnwind(Boolean(monthOverride), unwindMonth);

  const voucherSig = buildVoucherVersionKey(vouchers);
  useEffect(() => {
    let active = true;
    const db = (window as any).lekhaDb;
    if (!selectedLedgerId && !metaLedgerName) return;
    if (!db?.reports?.ledgerStatement) {
      setError('Ledger Statement backend query is unavailable.');
      return;
    }
    setLoading(true);
    db.reports
      .ledgerStatement({ ledgerId: selectedLedgerId || undefined, ledgerName: metaLedgerName, fromDate: fromDate || undefined, toDate })
      .then((res: any) => {
        if (!active) return;
        if (!res?.success) throw new Error(res?.error || 'Could not load Ledger Statement.');
        setData(res.data);
        setError(null);
      })
      .catch((err: any) => { if (active) setError(err?.message || String(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [selectedLedgerId, metaLedgerName, fromDate, toDate, voucherSig]);

  const sortedFilteredRows = useMemo(() => {
    const base = (data?.rows || []).filter((r) =>
      matchesMultiFilter(r, filterSpec, (row) => ({
        particulars: row.particulars,
        voucherType: row.voucherType,
        voucherNo: row.voucherNumber,
        narration: row.narration || '',
        drCr: row.debitPaise > 0 ? 'Dr' : 'Cr',
        amountPaise: row.debitPaise || row.creditPaise,
        isZero: row.debitPaise === 0 && row.creditPaise === 0
      }))
    );
    const copy = [...base];
    if (cfg.sortOrder === 'amount_desc') return copy.sort((a, b) => (b.debitPaise + b.creditPaise) - (a.debitPaise + a.creditPaise));
    if (cfg.sortOrder === 'vch_asc') return copy.sort((a, b) => a.voucherNumber.localeCompare(b.voucherNumber, undefined, { numeric: true }));
    return copy.sort((a, b) => compareVouchersChronological(a, b, cfg.sortOrder === 'date_desc' ? 'desc' : 'asc'));
  }, [data?.rows, filterSpec, cfg.sortOrder]);

  const { visibleRows, hiddenCount, restoreAll } = useHiddenRegisterRows(sortedFilteredRows, selectedIdx);

  useReportShortcuts({
    onFocusSearch: () => searchRef.current?.focus(),
    onToggleDetailed: () => updateSection('ledgerStatement', { isDetailed: !cfg.isDetailed }),
    onOpenMultiFilter: () => setIsFilterOpen(true),
    onOpenColumnar: () => setIsColumnarOpen(true),
    onDuplicateVoucher: () => {
      const row = visibleRows[selectedIdx];
      const found = row ? vouchers.find((v) => v.id === row.id) : undefined;
      if (found) openVoucherModal(found.voucherType, { ...found, _isDuplicate: true } as any);
    },
    onCancelVoucher: () => {
      const row = visibleRows[selectedIdx];
      const found = row ? vouchers.find((v) => v.id === row.id) : undefined;
      if (!found || found.isCancelled || !deleteVoucher) return;
      void appConfirm(`Void/cancel ${found.voucherType} ${found.voucherNumber}?`, 'Cancel Voucher').then((ok) => {
        if (ok) void deleteVoucher(found.id);
      });
    }
  });
  useReportEvents({ onToggleDetailed: () => updateSection('ledgerStatement', { isDetailed: !cfg.isDetailed }), onChangeView: () => setTabViewMode(cfg.viewMode === 'monthly' ? 'vouchers' : 'monthly'), onLedgerMode: () => setTabViewMode('vouchers'), onMonthlyMode: () => setTabViewMode('monthly'), onOpenMultiFilter: () => setIsFilterOpen(true) });

  const handleOpenVoucher = (row: FullLedgerRow) => {
    const found = vouchers.find((v) => v.id === row.id);
    if (found) openVoucherModal(found.voucherType, found);
  };
  const handleDrillMonth = (m: LedgerMonthlyRow) => {
    setMonthOverride({ from: m.fromDate, to: m.toDate });
    setTabViewMode('vouchers');
    updateSection('ledgerStatement', { sortOrder: 'date_asc' });
  };
  const toggleDateSort = () => updateSection('ledgerStatement', { sortOrder: cfg.sortOrder === 'date_desc' ? 'date_asc' : 'date_desc' });

  const hasAnyFilter = countActiveMultiFilters(filterSpec) > 0 || filterSpec.quickText.trim().length > 0;
  const visibleTotals = useMemo(() => {
    if (!hasAnyFilter && hiddenCount === 0) return null;
    const dr = visibleRows.reduce((s, r) => s + r.debitPaise, 0);
    const cr = visibleRows.reduce((s, r) => s + r.creditPaise, 0);
    return { dr, cr, closing: (data?.openingPaise || 0) + dr - cr };
  }, [hasAnyFilter, hiddenCount, visibleRows, data?.openingPaise]);

  const appliedFilters = buildReportFilterSummary({ viewMode: cfg.viewMode, isDetailed: cfg.isDetailed, multiFilter: filterSpec, extra: [data?.ledger?.name ? `Ledger: ${data.ledger.name}` : '', `Order: ${cfg.sortOrder === 'date_desc' ? 'Newest First' : 'Oldest First'}`] });

  const handleExportCsv = () => {
    if (!data?.ledger) return;
    const built = buildLedgerStatementExportData({
      cfg, rows: visibleRows, monthly: data.monthly || [],
      openingPaise: data.openingPaise,
      closingPaise: visibleTotals ? visibleTotals.closing : data.closingPaise,
      totalDrPaise: visibleTotals ? visibleTotals.dr : data.totalDrPaise,
      totalCrPaise: visibleTotals ? visibleTotals.cr : data.totalCrPaise,
      appliedFilterSummary: appliedFilters,
    });
    exportToCsv(`Ledger_${data.ledger.name}_${fromDate}_to_${toDate}.csv`, built.headers, built.rows, { columnTypes: built.columnTypes, rowKinds: built.rowKinds });
  };

  const activeFilters = countActiveMultiFilters(filterSpec);

  useEffect(() => {
    if (!data?.ledger || !activeTabId || !renameTab) return;
    renameTab(activeTabId, `${data.ledger.name} • ${cfg.viewMode === 'monthly' ? 'Summary' : 'Vouchers'}`);
  }, [data?.ledger?.name, cfg.viewMode, activeTabId, renameTab]);

  const handleSendReminder = () => {
    if (!data?.ledger) return;
    const msg = buildPaymentReminderText({ company: activeCompany, partyName: data.ledger.name, amountDuePaise: data.closingPaise, asOnDate: toDate });
    try { void copyText(msg); } catch {}
    openPaymentReminderWhatsApp(msg);
  };

  return (
    <div ref={scrollRef} className="flex-1 min-h-0 flex flex-col overflow-hidden p-3 md:p-4 gap-2.5 bg-app text-fg print:overflow-visible">
      <ReportHeadingBar
        title={data?.ledger ? tm(data.ledger.name) : tr(cfg.viewMode === 'monthly' ? 'Ledger Monthly Summary' : 'Ledger Vouchers')}
        subtitle={data?.ledger ? `${tr(cfg.viewMode === 'monthly' ? 'Monthly Summary' : 'Vouchers')}${data.ledger.groupName ? ` • ${tm(data.ledger.groupName)}` : ''}${monthOverride ? ` • ${tr('Month Slice')}` : ''}` : undefined}
        breadcrumb={data?.ledger && metaTrail ? [...metaTrail, tm(data.ledger.name)] : metaTrail}
        companyName={activeCompany?.name}
        gstin={activeCompany?.gstin}
        icon={<BookOpen className="w-5 h-5 text-accent" />}
        fromDate={fromDate}
        toDate={toDate}
        onBack={() => (monthOverride ? unwindMonth() : closeActiveTab())}
        onChangePeriod={() => setIsPeriodModalOpen(true)}
        isDetailed={cfg.isDetailed}
        onToggleDetailed={() => updateSection('ledgerStatement', { isDetailed: !cfg.isDetailed })}
        activeFilterCount={activeFilters}
        onOpenMultiFilter={() => setIsFilterOpen(true)}
        onOpenF12={() => openF12('ledgerStatement')}
        onExportCsv={handleExportCsv}
        onPrint={triggerReportPrint}
        filterSummary={appliedFilters}
        extraControls={[
          ...(cfg.viewMode === 'vouchers' ? [{ label: cfg.sortOrder === 'date_desc' ? 'Newest ↓' : 'Oldest ↑', onClick: toggleDateSort, title: 'One-click switch between Oldest First (1st -> 31st) and Newest First' }] : []),
          { label: `Columnar (${keyHint('report_columnar')})`, onClick: () => setIsColumnarOpen(true), title: 'Open Audit Columnar Register & Pivot-Ready Excel' },
          { label: cfg.viewMode === 'monthly' ? 'Show Vouchers' : 'Monthly Summary', active: cfg.viewMode === 'monthly', onClick: () => setTabViewMode(cfg.viewMode === 'monthly' ? 'vouchers' : 'monthly'), title: 'Switch between Voucher Register and Monthly Summary' },
          ...(data?.ledger ? [{ label: 'Analyse', onClick: () => openTab('partyItemAnalysis', `Analyse: ${data.ledger!.name}`, { scope: 'ledger', targetId: data.ledger!.id }), title: 'Open Party-Item Analysis & Margin for this ledger' }] : []),
          ...((data?.closingPaise || 0) > 0 && data?.ledger ? [{ label: 'Payment Reminder', onClick: handleSendReminder, title: 'Copy & open WhatsApp payment reminder for closing balance' }] : [])
        ]}
      />

      <ReportShortcutStrip
        items={[
          { keys: keyHint('report_search_focus'), label: 'Quick Find', onClick: () => searchRef.current?.focus() },
          { keys: keyHint('report_multi_filter'), label: 'Multi-Filter', active: activeFilters > 0, onClick: () => setIsFilterOpen(true) },
          { keys: keyHint('report_columnar'), label: 'Columnar', onClick: () => setIsColumnarOpen(true) },
          { keys: 'Ctrl+H', label: cfg.viewMode === 'monthly' ? 'Show Vouchers' : 'Monthly Summary', onClick: () => setTabViewMode(cfg.viewMode === 'monthly' ? 'vouchers' : 'monthly') },
          { keys: keyHint('f12_configure'), label: 'Configure', onClick: () => openF12('ledgerStatement') }
        ]}
      />
      <LedgerStatementFilterStrip
        ledgers={ledgers}
        selectedLedgerId={selectedLedgerId}
        onSelectLedger={(id) => { setSelectedLedgerId(id); setMonthOverride(null); }}
        searchRef={searchRef}
        filterSpec={filterSpec}
        onChangeFilterSpec={setFilterSpec}
        onClearAllFilters={() => setFilterSpec(EMPTY_MULTI_FILTER)}
        activeFilters={activeFilters}
        monthOverride={monthOverride}
        onClearMonthOverride={() => setMonthOverride(null)}
        hiddenCount={hiddenCount}
        onRestoreHidden={restoreAll}
        openingPaise={data?.openingPaise || 0}
        closingPaise={visibleTotals ? visibleTotals.closing : (data?.closingPaise || 0)}
      />

      {error && <div role="alert" className="p-3 rounded border border-danger bg-surface text-danger text-xs">{error}</div>}
      {loading && <div className="text-xs font-mono text-fg-muted">{tr('Loading ledger statement…')}</div>}

      <LedgerStatementTable
        cfg={cfg}
        rows={visibleRows}
        monthly={data?.monthly || []}
        openingPaise={data?.openingPaise || 0}
        totalDrPaise={visibleTotals ? visibleTotals.dr : (data?.totalDrPaise || 0)}
        totalCrPaise={visibleTotals ? visibleTotals.cr : (data?.totalCrPaise || 0)}
        closingPaise={visibleTotals ? visibleTotals.closing : (data?.closingPaise || 0)}
        onOpenVoucher={handleOpenVoucher}
        onDrillMonth={handleDrillMonth}
        selectedIndex={selectedIdx}
        onSelectIndex={setSelectedIdx}
      />

      <ColumnarRegisterModal
        isOpen={isColumnarOpen}
        onClose={() => setIsColumnarOpen(false)}
        vouchers={(vouchers || []).filter((v) => (v.entries || []).some((e) => e.ledgerId === selectedLedgerId)) as any}
        ledgers={ledgers as any}
        fromDate={fromDate}
        toDate={toDate}
      />
      <MultiFilterModal isOpen={isFilterOpen} spec={filterSpec} onApply={setFilterSpec} onClose={() => setIsFilterOpen(false)} />
    </div>
  );
};
