/**
 * useGstr2bReconcile.ts
 * ---------------------------------------------------------------------------
 * React hook owning GSTR-2B reconcile state for the current period.
 *  - Wraps the `window.api.*` calls (via `src/services/*` â€” no direct DB).
 *  - Never writes SQLite directly; every mutation goes through a service call.
 *  - Exposes: rows, summary, filter, actions (import, match, accept, reject,
 *    hold, exportCsv).
 *  - Preserves `actionTaken` / `cnPendingPeriods` across re-imports (the
 *    matcher engine handles merge).
 * ---------------------------------------------------------------------------
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { MatchedRow, MatchBucket, ActionTaken, MatcherResult } from '../../../../electron/engine/gst/gstr2bMatcherEngine';
import type { ParsedGstr2bRecord } from '../../../../electron/engine/gst/gstr2bJsonParser';
import type { StatutoryWarning } from '../../../../shared/gstBatch2Types';

export interface BooksInvoiceRecordLike {
  voucherId: string;
  supplierGstin: string;
  invoiceNo: string;
  invoiceDate: string;
  taxablePaise: number;
  igstPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  cessPaise: number;
  isRcm: boolean;
  isCancelled: boolean;
}

export interface Gstr2bReconcileState {
  filingPeriod: string;
  rows: MatchedRow[];
  summary: MatcherResult['summary'];
  warnings: StatutoryWarning[];
  loading: boolean;
  error: string | null;
  filterBucket: MatchBucket | 'all';
  search: string;
}

export interface Gstr2bReconcileActions {
  setFilingPeriod: (period: string) => void;
  setFilterBucket: (b: MatchBucket | 'all') => void;
  setSearch: (s: string) => void;
  importTwoB: (records: ParsedGstr2bRecord[], filingPeriod: string) => Promise<void>;
  runMatch: (booksRecords: BooksInvoiceRecordLike[], filingPeriod: string) => Promise<void>;
  acceptRow: (row: MatchedRow) => Promise<void>;
  rejectRow: (row: MatchedRow) => Promise<void>;
  holdRow: (row: MatchedRow) => Promise<void>;
  exportCsv: () => Promise<void>;
  refresh: () => Promise<void>;
}

interface UseGstr2bReconcileArgs {
  period: string;
  gstin: string;
  api: {
    gstr2bLoadRows: (period: string) => Promise<MatchedRow[]>;
    gstr2bSaveImport: (period: string, records: ParsedGstr2bRecord[]) => Promise<{ ok: boolean; error?: string }>;
    gstr2bRunMatch: (period: string, books: BooksInvoiceRecordLike[]) => Promise<MatcherResult>;
    gstr2bSetAction: (row: MatchedRow, action: ActionTaken) => Promise<{ ok: boolean; error?: string }>;
    gstr2bExportCsv: (period: string) => Promise<{ ok: boolean; path?: string; error?: string }>;
  };
}

export function useGstr2bReconcile(args: UseGstr2bReconcileArgs) {
  const { period, gstin, api } = args;
  const [state, setState] = useState<Gstr2bReconcileState>({
    filingPeriod: period,
    rows: [],
    summary: {
      matchedCount: 0, mismatchCount: 0, probableCount: 0,
      in2bOnlyCount: 0, inBooksOnlyCount: 0, duplicateCount: 0, itcAtRiskPaise: 0,
    },
    warnings: [],
    loading: false,
    error: null,
    filterBucket: 'all',
    search: '',
  });

  const refresh = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const rows = await api.gstr2bLoadRows(period);
      const summary = deriveSummary(rows);
      setState((s) => ({ ...s, rows, summary, loading: false }));
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: (e as Error).message }));
    }
  }, [api, period]);

  useEffect(() => { void refresh(); }, [refresh]);

  const importTwoB = useCallback(async (records: ParsedGstr2bRecord[], filingPeriod: string) => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await api.gstr2bSaveImport(filingPeriod, records);
      if (!res.ok) throw new Error(res.error ?? 'Import failed');
      await refresh();
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: (e as Error).message }));
    }
  }, [api, refresh]);

  const runMatch = useCallback(async (booksRecords: BooksInvoiceRecordLike[], filingPeriod: string) => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const result = await api.gstr2bRunMatch(filingPeriod, booksRecords);
      setState((s) => ({
        ...s,
        rows: result.rows,
        summary: result.summary,
        warnings: result.warnings,
        loading: false,
      }));
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: (e as Error).message }));
    }
  }, [api]);

  const setAction = useCallback(async (row: MatchedRow, action: ActionTaken) => {
    const res = await api.gstr2bSetAction(row, action);
    if (!res.ok) {
      setState((s) => ({ ...s, error: res.error ?? 'Action failed' }));
      return;
    }
    setState((s) => ({
      ...s,
      rows: s.rows.map((r) =>
        r.supplierGstin === row.supplierGstin &&
        r.normalizedInvoiceNo === row.normalizedInvoiceNo &&
        r.invoiceDate === row.invoiceDate
          ? { ...r, actionTaken: action }
          : r,
      ),
    }));
  }, [api]);

  const acceptRow = useCallback((row: MatchedRow) => setAction(row, 'accept'), [setAction]);
  const rejectRow = useCallback((row: MatchedRow) => setAction(row, 'reject'), [setAction]);
  const holdRow = useCallback((row: MatchedRow) => setAction(row, 'hold'), [setAction]);

  const exportCsv = useCallback(async () => {
    const res = await api.gstr2bExportCsv(period);
    if (!res.ok) {
      setState((s) => ({ ...s, error: res.error ?? 'Export failed' }));
    }
  }, [api, period]);

  const filteredRows = useMemo(() => {
    const q = state.search.trim().toLowerCase();
    return state.rows.filter((r) => {
      if (state.filterBucket !== 'all' && r.matchBucket !== state.filterBucket) return false;
      if (q) {
        const hay = `${r.supplierGstin} ${r.normalizedInvoiceNo} ${r.twoB?.supplierName ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.rows, state.filterBucket, state.search]);

  return {
    gstin,
    state: { ...state, rows: filteredRows },
    actions: {
      setFilingPeriod: (p: string) => setState((s) => ({ ...s, filingPeriod: p })),
      setFilterBucket: (b: MatchBucket | 'all') => setState((s) => ({ ...s, filterBucket: b })),
      setSearch: (search: string) => setState((s) => ({ ...s, search })),
      importTwoB, runMatch, acceptRow, rejectRow, holdRow, exportCsv, refresh,
    } as Gstr2bReconcileActions,
  };
}

function deriveSummary(rows: MatchedRow[]): MatcherResult['summary'] {
  let itcAtRiskPaise = 0;
  for (const r of rows) {
    if (r.matchBucket === 'in_2b_only' && r.twoB) {
      itcAtRiskPaise += r.twoB.igstPaise + r.twoB.cgstPaise + r.twoB.sgstPaise + r.twoB.cessPaise;
    }
    if ((r.matchBucket === 'mismatch' || r.matchBucket === 'probable')) {
      const b = r.books ? r.books.igstPaise + r.books.cgstPaise + r.books.sgstPaise + r.books.cessPaise : 0;
      const t = r.twoB ? r.twoB.igstPaise + r.twoB.cgstPaise + r.twoB.sgstPaise + r.twoB.cessPaise : 0;
      itcAtRiskPaise += Math.abs(b - t);
    }
  }
  return {
    matchedCount: rows.filter((r) => r.matchBucket === 'matched').length,
    mismatchCount: rows.filter((r) => r.matchBucket === 'mismatch').length,
    probableCount: rows.filter((r) => r.matchBucket === 'probable').length,
    in2bOnlyCount: rows.filter((r) => r.matchBucket === 'in_2b_only').length,
    inBooksOnlyCount: rows.filter((r) => r.matchBucket === 'in_books_only').length,
    duplicateCount: rows.filter((r) => r.matchBucket === 'duplicate').length,
    itcAtRiskPaise,
  };
}
