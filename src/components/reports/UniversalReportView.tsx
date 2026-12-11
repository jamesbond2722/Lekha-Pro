import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import { VoucherType } from '../../types';
import { ReportDef, ReportResult, ReportFilterParams } from '../../types/reportTypes';
import { 
  fetchReportDefinition, 
  executeReportQuery, 
  fetchReportViews, 
  saveReportView 
} from '../../services/reportService';
import { parseFilterQuery, matchRowWithFilter } from '../../services/reportFilterService';
import { exportToCsv, exportToXlsxXml, exportToJson, printReport } from '../../services/exportService';
import { UniversalReportHeader } from './UniversalReportHeader';
import { openLedger } from '../../utils/openLedger';
import { ReportGrid } from './ReportGrid';
import {
  OutstandingControlsBar,
  OutstandingReminderModal,
  extractReminderCandidates,
  filterAndSortUniversalRows
} from './OutstandingReminderModal';

export interface UniversalReportViewProps {
  reportId?: string;
  initialParams?: ReportFilterParams;
  breadcrumb?: string[];
}

export const UniversalReportView: React.FC<UniversalReportViewProps> = (props) => {
  const { activeTab, openTab, closeTab, openVoucherModal, vouchers, activeCompany, currentDate, periodFrom, periodTo } = useApp();

  const reportId = props.reportId || activeTab?.metadata?.reportId || 'day_book';
  const breadcrumb = props.breadcrumb || activeTab?.metadata?.breadcrumb || [];
  const rawInitialParams = props.initialParams ?? activeTab?.metadata?.params;
  const initialParams = useMemo(() => rawInitialParams || {}, [rawInitialParams]);

  const [def, setDef] = useState<ReportDef | null>(null);
  const [reportResult, setReportResult] = useState<ReportResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const defaultFrom = initialParams.fromDate || periodFrom || activeCompany?.financialYearStart || currentDate;
  const defaultTo = initialParams.toDate || periodTo || currentDate;
  const [fromDate, setFromDate] = useState<string>(defaultFrom);
  const [toDate, setToDate] = useState<string>(defaultTo);

  useEffect(() => {
    if (periodFrom) setFromDate(periodFrom);
    if (periodTo) setToDate(periodTo);
  }, [periodFrom, periodTo]);
  const [sortColumn, setSortColumn] = useState<string | undefined>(undefined);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [savedViews, setSavedViews] = useState<any[]>([]);
  const [billTypeFilter, setBillTypeFilter] = useState<'all' | 'Dr' | 'Cr'>('all');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [showReminderModal, setShowReminderModal] = useState(false);

  // Load report definition & saved views
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const [loadedDef, views] = await Promise.all([
          fetchReportDefinition(reportId),
          fetchReportViews(reportId)
        ]);
        if (isMounted) {
          if (loadedDef) {
            setDef(loadedDef);
            if (loadedDef.defaultSort) {
              setSortColumn(loadedDef.defaultSort.column);
              setSortDirection(loadedDef.defaultSort.direction);
            }
          }
          setSavedViews(views || []);
        }
      } catch (err: any) {
        if (isMounted) setError(err?.message || 'Failed to load report definition');
      }
    })();
    return () => { isMounted = false; };
  }, [reportId]);

  // Load report data
  const loadData = useCallback(async () => {
    if (!reportId) return;
    setIsLoading(true);
    setError(null);
    try {
      const params: ReportFilterParams = {
        ...initialParams,
        fromDate,
        toDate
      };
      const res = await executeReportQuery(reportId, params);
      setReportResult(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to fetch report data');
    } finally {
      setIsLoading(false);
    }
  }, [reportId, fromDate, toDate, initialParams]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Filter & sort rows
  const parsedFilter = useMemo(() => parseFilterQuery(searchQuery), [searchQuery]);

  const isOutstandingReport =
    reportId === 'bills_outstanding' || reportId === 'receivables_ageing' || reportId === 'payables_ageing';

  const filteredRows = useMemo(
    () =>
      reportResult
        ? filterAndSortUniversalRows(reportResult.rows, {
            reportId,
            isOutstandingReport,
            billTypeFilter,
            overdueOnly,
            sortColumn,
            sortDirection,
            matchRow: (row) => matchRowWithFilter(row, parsedFilter)
          })
        : [],
    [reportResult, parsedFilter, reportId, billTypeFilter, overdueOnly, isOutstandingReport, sortColumn, sortDirection]
  );

  const reminderCandidates = useMemo(
    () => extractReminderCandidates(filteredRows, reportId, isOutstandingReport),
    [filteredRows, isOutstandingReport, reportId]
  );

  // Calculate totals on filtered rows
  const totals = useMemo(() => {
    if (!def) return {};
    const t: Record<string, number> = {};
    for (const col of def.columns) {
      if (col.total) {
        t[col.key] = filteredRows.reduce((acc: number, row: Record<string, any>) => acc + (Number(row[col.key]) || 0), 0);
      }
    }
    return t;
  }, [def, filteredRows]);

  // Drilldown handler
  const handleDrilldown = (row: Record<string, any>) => {
    if (!def?.drilldown) return;

    const { targetReport, paramsMap } = def.drilldown;
    const mappedParams: Record<string, any> = { fromDate, toDate };
    for (const paramKey of Object.keys(paramsMap)) {
      const rowKey = (paramsMap as Record<string, string>)[paramKey];
      mappedParams[paramKey] = row[rowKey] ?? rowKey;
    }

    if (targetReport === 'voucher') {
      const matched = vouchers.find((v) => v.id === (mappedParams.voucherId || row.id));
      const vchType = (matched?.voucherType || row.voucherType as VoucherType) || 'Payment';
      if (openVoucherModal) {
        openVoucherModal(vchType, matched);
      }
      return;
    }

    if (targetReport === 'ledger_statement') {
      const title = row.partyName || row.particulars || row.ledgerName || 'Ledger Vouchers';
      openLedger(mappedParams.ledgerId || '', {
        openTab,
        ledgerName: mappedParams.ledgerName || title,
        fromDate: periodFrom || undefined,
        toDate: periodTo || currentDate,
        trail: [...breadcrumb, def.title]
      });
      return;
    }

    // Open target report in new tab
    const title = row.particulars || row.partyName || row.ledgerName || row.groupName || row.name || targetReport;
    openTab('universalReport', `${title}`, {
      reportId: targetReport,
      params: mappedParams,
      breadcrumb: [...breadcrumb, def.title]
    });
  };

  const handleBack = () => {
    if (activeTab?.id && activeTab.id !== 'home') {
      closeTab(activeTab.id);
    }
  };

  const handleDateChange = (from: string, to: string) => {
    setFromDate(from);
    setToDate(to);
  };

  const handleSaveView = async (name: string) => {
    await saveReportView({ reportId, name, filtersJson: JSON.stringify({ fromDate, toDate, searchQuery }), columnsJson: JSON.stringify(def?.columns) });
    setSavedViews(await fetchReportViews(reportId));
  };

  const handleSelectView = (viewId: string) => {
    const v = savedViews.find(view => view.id === viewId);
    if (v && v.filters_json) {
      try {
        const parsed = JSON.parse(v.filters_json);
        if (parsed.fromDate) setFromDate(parsed.fromDate);
        if (parsed.toDate) setToDate(parsed.toDate);
        if (parsed.searchQuery) setSearchQuery(parsed.searchQuery);
      } catch (err) {
        console.error('Error applying view:', err);
      }
    }
  };

  const exportOpts = useMemo(() => ({
    reportId,
    title: def?.title || 'Report',
    columns: def?.columns || [],
    rows: filteredRows,
    totals,
    companyName: activeCompany?.name,
    periodLabel: `${fromDate} to ${toDate}`
  }), [reportId, def, filteredRows, totals, activeCompany, fromDate, toDate]);

  if (error) {
    return (
      <div className="flex-1 p-6 bg-app text-danger">
        <p className="font-semibold">Error loading report:</p>
        <p className="font-mono text-sm">{error}</p>
        <button onClick={handleBack} className="mt-4 px-3 py-1.5 bg-surface text-fg rounded text-xs">
          Go Back
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full bg-app overflow-hidden">
      <UniversalReportHeader
        title={def?.title || 'Report'}
        breadcrumb={breadcrumb}
        onBack={handleBack}
        fromDate={fromDate}
        toDate={toDate}
        onDateChange={handleDateChange}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        savedViews={savedViews}
        onSelectView={handleSelectView}
        onSaveCurrentView={handleSaveView}
        onExportCsv={() => exportToCsv(exportOpts)}
        onExportXlsx={() => exportToXlsxXml(exportOpts)}
        onExportJson={() => exportToJson(exportOpts)}
        onPrint={() => printReport(exportOpts)}
      />

      <div className="flex-1 p-4 overflow-hidden flex flex-col">
        {isOutstandingReport && (
          <OutstandingControlsBar
            isBillsOutstanding={reportId === 'bills_outstanding'}
            billTypeFilter={billTypeFilter}
            setBillTypeFilter={setBillTypeFilter}
            overdueOnly={overdueOnly}
            setOverdueOnly={setOverdueOnly}
            reminderCount={reminderCandidates.length}
            onOpenReminder={() => setShowReminderModal(true)}
          />
        )}
        <ReportGrid
          columns={def?.columns || []}
          rows={filteredRows}
          totals={totals}
          onDrilldown={handleDrilldown}
          onBack={handleBack}
          highlightText={parsedFilter.textTerms[0] || ''}
          sortColumn={sortColumn}
          sortDirection={sortDirection}
          onSortChange={(col, dir) => {
            setSortColumn(col);
            setSortDirection(dir);
          }}
          isLoading={isLoading}
          memoryKey={activeTab?.id}
        />
      </div>

      {showReminderModal && (
        <OutstandingReminderModal
          company={activeCompany}
          asOnDate={toDate}
          candidates={reminderCandidates}
          onClose={() => setShowReminderModal(false)}
        />
      )}
    </div>
  );
};
