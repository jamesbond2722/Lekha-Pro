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
import { ReportGrid } from './ReportGrid';

export interface UniversalReportViewProps {
  reportId?: string;
  initialParams?: ReportFilterParams;
  breadcrumb?: string[];
}

export const UniversalReportView: React.FC<UniversalReportViewProps> = (props) => {
  const { activeTab, openTab, closeTab, openVoucherModal, activeCompany } = useApp();

  const reportId = props.reportId || activeTab?.metadata?.reportId || 'day_book';
  const breadcrumb = props.breadcrumb || activeTab?.metadata?.breadcrumb || [];
  const initialParams = props.initialParams || activeTab?.metadata?.params || {};

  const [def, setDef] = useState<ReportDef | null>(null);
  const [reportResult, setReportResult] = useState<ReportResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [fromDate, setFromDate] = useState<string>(initialParams.fromDate || '2024-04-01');
  const [toDate, setToDate] = useState<string>(initialParams.toDate || '2025-03-31');
  const [sortColumn, setSortColumn] = useState<string | undefined>(undefined);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [savedViews, setSavedViews] = useState<any[]>([]);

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

  const filteredRows = useMemo(() => {
    if (!reportResult) return [];
    let rows = reportResult.rows.filter((row: Record<string, any>) => matchRowWithFilter(row, parsedFilter));

    if (sortColumn) {
      rows = [...rows].sort((a: Record<string, any>, b: Record<string, any>) => {
        const valA = a[sortColumn];
        const valB = b[sortColumn];
        if (valA === valB) return 0;
        if (valA === undefined || valA === null) return 1;
        if (valB === undefined || valB === null) return -1;
        const res = typeof valA === 'number' && typeof valB === 'number'
          ? valA - valB
          : String(valA).localeCompare(String(valB));
        return sortDirection === 'asc' ? res : -res;
      });
    }

    return rows;
  }, [reportResult, parsedFilter, sortColumn, sortDirection]);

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
      const vchType = (row.voucherType as VoucherType) || 'Payment';
      if (openVoucherModal) {
        openVoucherModal(vchType);
      }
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
    await saveReportView({
      reportId,
      name,
      filtersJson: JSON.stringify({ fromDate, toDate, searchQuery }),
      columnsJson: JSON.stringify(def?.columns)
    });
    const updated = await fetchReportViews(reportId);
    setSavedViews(updated);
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
      <div className="flex-1 p-6 bg-[#0A192F] text-rose-400">
        <p className="font-semibold">Error loading report:</p>
        <p className="font-mono text-sm">{error}</p>
        <button onClick={handleBack} className="mt-4 px-3 py-1.5 bg-[#1E3A5F] text-slate-100 rounded text-xs">
          Go Back
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full bg-[#0A192F] overflow-hidden">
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
        />
      </div>
    </div>
  );
};
