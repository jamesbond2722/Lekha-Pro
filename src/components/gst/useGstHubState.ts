import { useEffect, useState } from 'react';
import { gstService } from '../../services/gstService';
import { taxService } from '../../services/taxService';
import { downloadJsonFile, EMPTY_GSTR1_DATA, mapGstr1SummaryToUi, monthBounds } from './gstHubMapper';
import { parseGstr2bFile } from '../../utils/gstr2bParser';
import type { Gstr1Data } from './Gstr1TableSection';
import type { Gstr3bData } from './Gstr3bTableSection';
import type { GstIssue } from './GstHealthCheckSection';
import type { Gstr1Summary, Gstr2bRecord, Gstr3bSummary } from '../../../electron/engine/gst/types';
import type { GstComparisonResult } from '../../../electron/engine/gst/gstReconciliationEngine';

const EMPTY_GSTR3B: Gstr3bData = {
  outwardTaxablePaise: 0,
  outwardCgstPaise: 0,
  outwardSgstPaise: 0,
  outwardIgstPaise: 0,
  itcAvailableCgstPaise: 0,
  itcAvailableSgstPaise: 0,
  itcAvailableIgstPaise: 0
};

export function useGstHubState(opts: {
  companyGstin?: string;
  fyYear: number;
  currentDate: string;
}) {
  const { companyGstin, fyYear, currentDate } = opts;
  const [periodMonth, setPeriodMonth] = useState(() => (currentDate || '2026-04-01').slice(0, 7));
  const [rawGstr1, setRawGstr1] = useState<Gstr1Summary | null>(null);
  const [rawGstr3b, setRawGstr3b] = useState<Gstr3bSummary | null>(null);
  const [gstr1Data, setGstr1Data] = useState<Gstr1Data>(EMPTY_GSTR1_DATA);
  const [gstr3bData, setGstr3bData] = useState<Gstr3bData>(EMPTY_GSTR3B);
  const [issues, setIssues] = useState<GstIssue[]>([]);
  const [reconRows, setReconRows] = useState<Gstr2bRecord[]>([]);
  const [reconStatus, setReconStatus] = useState({ matchedCount: 0, unmatchedCount: 0, differencePaise: 0 });
  const [comparison, setComparison] = useState<GstComparisonResult | null>(null);
  const [pendingDueCount, setPendingDueCount] = useState(0);
  const [reconcileNote, setReconcileNote] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let active = true;
    const { fromDate, toDate, filingPeriod } = monthBounds(periodMonth);
    const loadGst = async () => {
      setErrorMsg(null);
      const [r1Res, r3Res, chkRes, recRes, gapsRes, cmpRes, calRes] = await Promise.allSettled([
        gstService.generateGstr1({ gstin: companyGstin || undefined, filingPeriod, fromDate, toDate }),
        gstService.generateGstr3b({ gstin: companyGstin || undefined, period: filingPeriod, fromDate, toDate }),
        gstService.runHealthChecks(fromDate, toDate),
        gstService.getGstr2bReconciliations(filingPeriod),
        gstService.getSalesSeriesGaps(),
        gstService.getAuditComparison({ gstin: companyGstin || undefined, filingPeriod, fromDate, toDate }),
        typeof taxService.getComplianceCalendar === 'function'
          ? taxService.getComplianceCalendar(fyYear, currentDate)
          : Promise.resolve([])
      ]);
      if (!active) return;

      const combinedIssues: GstIssue[] = [];
      if (r1Res.status === 'fulfilled' && r1Res.value) {
        const s1 = r1Res.value;
        setRawGstr1(s1);
        try {
          const vErrs = await gstService.validateGstr1Remote(s1);
          for (const ve of vErrs || []) {
            combinedIssues.push({ severity: 'ERROR', title: `GSTR-1 Invoice ${ve.invoiceNo}`, description: ve.error, count: 1 });
          }
        } catch {}
        setGstr1Data(mapGstr1SummaryToUi(s1));
      }

      if (r3Res.status === 'fulfilled' && r3Res.value) {
        const s3 = r3Res.value;
        setRawGstr3b(s3);
        const out = s3.table31?.outward_taxable;
        const netItc = s3.table4?.net_itc_paise;
        setGstr3bData({
          outwardTaxablePaise: out?.txval_paise || 0,
          outwardCgstPaise: out?.camt_paise || 0,
          outwardSgstPaise: out?.samt_paise || 0,
          outwardIgstPaise: out?.iamt_paise || 0,
          itcAvailableCgstPaise: netItc?.camt_paise || 0,
          itcAvailableSgstPaise: netItc?.samt_paise || 0,
          itcAvailableIgstPaise: netItc?.iamt_paise || 0
        });
      }

      if (chkRes.status === 'fulfilled' && Array.isArray(chkRes.value)) {
        for (const i of chkRes.value) {
          const sev = String(i.severity || 'INFO').toUpperCase();
          combinedIssues.push({
            checkId: i.checkId,
            repairable: Boolean(i.repairable),
            ledgerId: i.ledgerId,
            itemId: i.itemId,
            entityName: i.entityName,
            suggestedRateBp: i.suggestedRateBp,
            severity: (sev === 'ERROR' || sev === 'WARNING' || sev === 'INFO' ? sev : 'INFO'),
            title: i.title,
            description: i.details,
            count: 1
          });
        }
      }
      if (gapsRes.status === 'fulfilled' && Array.isArray(gapsRes.value)) {
        for (const g of gapsRes.value) {
          combinedIssues.push({
            severity: 'WARNING',
            title: `Missing Invoice Numbers (${g.seriesName})`,
            description: `Skipped sequence numbers: ${g.missingNumbers.slice(0, 8).join(', ')}`,
            count: g.missingNumbers.length
          });
        }
      }
      setIssues(combinedIssues);

      if (recRes.status === 'fulfilled' && Array.isArray(recRes.value)) {
        setReconRows(recRes.value);
        const matched = recRes.value.filter((r) => r.status === 'matched').length;
        const unmatchedRows = recRes.value.filter((r) => r.status !== 'matched');
        const diff = unmatchedRows.reduce(
          (acc, r) => acc + (r.igst_paise || 0) + (r.cgst_paise || 0) + (r.sgst_paise || 0) + (r.cess_paise || 0),
          0
        );
        setReconStatus({ matchedCount: matched, unmatchedCount: unmatchedRows.length, differencePaise: diff });
      }
      if (cmpRes.status === 'fulfilled' && cmpRes.value) setComparison(cmpRes.value);
      if (calRes.status === 'fulfilled' && Array.isArray(calRes.value)) {
        setPendingDueCount(calRes.value.filter((d: any) => d.status === 'PENDING' || d.status === 'OVERDUE').length);
      }
    };
    void loadGst();
    return () => { active = false; };
  }, [periodMonth, companyGstin, fyYear, currentDate, reloadNonce]);

  const handleImport2bFile = async (file: File) => {
    try {
      setErrorMsg(null);
      setReconcileNote(null);
      const lines = parseGstr2bFile(await file.text());
      if (lines.length === 0) {
        setErrorMsg('No valid GSTR-2B invoice lines found in that JSON/CSV file.');
        return;
      }
      const { filingPeriod } = monthBounds(periodMonth);
      const imp = (await gstService.importGstr2b(filingPeriod, lines)) as { importedCount?: number } | undefined;
      const rec = await gstService.reconcileGstr2b(filingPeriod);
      setReconcileNote(`Imported ${imp?.importedCount ?? lines.length} 2B invoice(s). Matched: ${rec.matchedCount}, Mismatch: ${rec.mismatchCount}, In 2B only: ${rec.in2bOnlyCount}.`);
      setReloadNonce((n) => n + 1);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not import or reconcile GSTR-2B file.');
    }
  };

  const handleRunReconcile = async () => {
    try {
      setErrorMsg(null);
      const { filingPeriod } = monthBounds(periodMonth);
      const rec = await gstService.reconcileGstr2b(filingPeriod);
      setReconcileNote(`Reconciled ${rec.total2bLines} 2B row(s): ${rec.matchedCount} matched, ${rec.mismatchCount} mismatch, ${rec.inBooksOnlyCount} in books only.`);
      setReloadNonce((n) => n + 1);
    } catch (err: any) {
      setErrorMsg(err?.message || 'GSTR-2B reconciliation failed.');
    }
  };

  const handleExportGstr1Json = async () => {
    if (!rawGstr1) return;
    try {
      downloadJsonFile(`GSTR1_${companyGstin || 'LekhaPro'}_${rawGstr1.fp}.json`, await gstService.exportGstr1Json(rawGstr1));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to export GSTR-1 JSON.');
    }
  };

  const handleExportGstr3bJson = async () => {
    if (!rawGstr3b) return;
    try {
      downloadJsonFile(`GSTR3B_${companyGstin || 'LekhaPro'}_${rawGstr3b.period}.json`, await gstService.exportGstr3bJson(rawGstr3b));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to export GSTR-3B JSON.');
    }
  };

  const handleRepairGstLines = async () => {
    try {
      setErrorMsg(null);
      const { fromDate, toDate } = monthBounds(periodMonth);
      const res = await gstService.repairGstLines(fromDate, toDate);
      setReconcileNote(
        res.repairedCount > 0
          ? `Repaired GST classification on ${res.repairedCount} voucher(s). GSTR-1 and GSTR-3B are updated.`
          : 'All vouchers in this period already have consistent GST lines.'
      );
      setReloadNonce((n) => n + 1);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to repair voucher GST classification.');
    }
  };

  return {
    periodMonth,
    setPeriodMonth,
    gstr1Data,
    gstr3bData,
    issues,
    reconRows,
    reconStatus,
    comparison,
    pendingDueCount,
    reconcileNote,
    errorMsg,
    setErrorMsg,
    refresh: () => setReloadNonce((n) => n + 1),
    handleImport2bFile,
    handleRunReconcile,
    handleRepairGstLines,
    handleExportGstr1Json,
    handleExportGstr3bJson
  };
}
