import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Upload
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatPaise } from '../../utils/formatters';
import { getDbBridge } from '../../services/dbBridge';
import { backupService } from '../../services/backupService';
import { downloadBulkVoucherTemplate } from '../../shared/bulkVoucherTemplate';
import {
  parseMultiLineJournalRows,
  parseSimpleVoucherRows,
  summarizeBulkValidation,
  type BulkValidationSummary
} from '../../shared/bulkVoucherParser';

function parseCsvTextToRows(csvText: string): Array<Record<string, string>> {
  const cleanCsv = csvText.charCodeAt(0) === 0xfeff ? csvText.slice(1) : csvText;
  const lines = cleanCsv.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  return lines.slice(1).map((line) => {
    const cells = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => { obj[h] = cells[i] ?? ''; });
    return obj;
  });
}

export const BulkExcelVoucherPanel: React.FC = () => {
  const { ledgers, openMasterModal, refreshData } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string>('');
  const [rawSheets, setRawSheets] = useState<Array<{ name: string; rows: Array<Record<string, unknown>> }>>([]);
  const [summary, setSummary] = useState<BulkValidationSummary | null>(null);
  const [posting, setPosting] = useState(false);
  const [postedIds, setPostedIds] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runValidation = (sheets: Array<{ name: string; rows: Array<Record<string, unknown>> }>) => {
    const allVouchers = [];
    for (const s of sheets) {
      if (/multi|journal/i.test(s.name) || (s.rows[0] && 'GroupKey' in s.rows[0])) {
        allVouchers.push(...parseMultiLineJournalRows(s.rows, ledgers));
      } else {
        allVouchers.push(...parseSimpleVoucherRows(s.rows, ledgers));
      }
    }
    setSummary(summarizeBulkValidation(allVouchers));
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setNotice(null);
    setPostedIds([]);
    setFileName(file.name);

    try {
      if (file.name.toLowerCase().endsWith('.csv')) {
        const text = await file.text();
        const rows = parseCsvTextToRows(text);
        const sheets = [{ name: 'Simple_Vouchers', rows }];
        setRawSheets(sheets);
        runValidation(sheets);
        return;
      }

      const db = getDbBridge();
      if (!db?.parseXlsxFile) {
        throw new Error('Excel (.xlsx) parsing requires the LekhaPro desktop app. You can also upload .csv.');
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const res = await db.parseXlsxFile(file.name, Array.from(bytes));
      if (!res?.success || !Array.isArray(res.sheets)) {
        throw new Error(res?.error || 'Could not read Excel workbook.');
      }
      const sheets = res.sheets.map((sh: any) => ({
        name: String(sh.name || 'Sheet1'),
        rows: Array.isArray(sh.rows) ? sh.rows : []
      }));
      setRawSheets(sheets);
      runValidation(sheets);
    } catch (err: any) {
      setError(err?.message || String(err));
    }
  };

  const handlePostBatch = async () => {
    if (!summary || summary.validCount === 0) return;
    const db = getDbBridge();
    if (!db?.postVoucher) {
      setError('Posting bulk vouchers requires the LekhaPro desktop bridge.');
      return;
    }
    setPosting(true);
    setError(null);
    setNotice(null);
    try {
      await backupService.ensureFreshBackup({ reason: 'bulk-excel-import', force: true }).catch(() => undefined);
      const valid = summary.vouchers.filter((v) => v.errors.length === 0);
      const ids: string[] = [];
      let failed = 0;
      for (const v of valid) {
        const res = await db.postVoucher({
          voucherType: v.voucherType,
          date: v.date,
          voucherNumber: v.voucherNumber,
          referenceNo: v.referenceNo,
          narration: v.narration || 'Bulk Excel Import',
          entries: v.entries.map((en) => ({ ledgerId: en.ledgerId, type: en.type, amountPaise: en.amountPaise }))
        });
        if (res?.success && res?.voucherId) ids.push(res.voucherId);
        else failed += 1;
      }
      setPostedIds(ids);
      setNotice(`Posted ${ids.length} voucher(s)${failed > 0 ? `, ${failed} failed` : ''}. Automatic backup taken.`);
      await refreshData();
    } catch (err: any) {
      setError(err?.message || 'Bulk posting failed.');
    } finally {
      setPosting(false);
    }
  };

  const handleUndoBatch = async () => {
    const db = getDbBridge();
    if (!db?.cancelVoucher || postedIds.length === 0) return;
    setPosting(true);
    try {
      for (const id of postedIds) {
        await db.cancelVoucher(id, 'Undo Bulk Excel Import Batch', 'owner');
      }
      setNotice(`Undone batch: cancelled ${postedIds.length} voucher(s).`);
      setPostedIds([]);
      await refreshData();
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="space-y-4 text-sm">
      <div className="lp-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-fg flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-accent" />
            <span>Bulk Voucher Entry via Excel / CSV</span>
          </h2>
          <p className="text-xs text-fg-muted">
            Download the 2-sheet template (Simple Vouchers + Multi-Line Journal), fill your rows, upload to validate, and post in one safe batch.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void downloadBulkVoucherTemplate()} className="lp-btn-secondary text-xs">
            <Download className="w-3.5 h-3.5" />
            <span>1. Download Excel Template</span>
          </button>
          <input ref={fileRef} type="file" accept=".xlsx,.csv" className="hidden" onChange={(e) => void handleFileChange(e)} />
          <button type="button" onClick={() => fileRef.current?.click()} className="lp-btn-primary text-xs">
            <Upload className="w-3.5 h-3.5" />
            <span>2. Upload Filled Sheet</span>
          </button>
        </div>
      </div>

      {error && <div role="alert" className="p-3 rounded-lg bg-danger/10 border border-danger text-danger text-xs">{error}</div>}
      {notice && (
        <div className="p-3 rounded-lg bg-success/10 border border-success text-success text-xs flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" />{notice}</span>
          {postedIds.length > 0 && (
            <button type="button" onClick={() => void handleUndoBatch()} disabled={posting} className="inline-flex items-center gap-1 font-bold text-warning hover:underline">
              <RotateCcw className="w-3.5 h-3.5" /> Undo Batch ({postedIds.length})
            </button>
          )}
        </div>
      )}

      {summary && (
        <div className="lp-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-fg">{fileName}</span>
              <span className="px-2 py-0.5 rounded bg-success/10 text-success font-semibold">{summary.validCount} Valid</span>
              {summary.errorCount > 0 && (
                <span className="px-2 py-0.5 rounded bg-danger/10 text-danger font-semibold">{summary.errorCount} Errors</span>
              )}
              <span className="text-fg-muted lp-num">Valid Total: <strong className="text-fg">{formatPaise(summary.totalValidPaise)}</strong></span>
            </div>
            <button
              type="button"
              onClick={() => void handlePostBatch()}
              disabled={posting || summary.validCount === 0}
              className="lp-btn-primary text-xs"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{posting ? 'Backing up & Posting…' : `3. Backup & Post ${summary.validCount} Valid Voucher(s)`}</span>
            </button>
          </div>

          {summary.missingLedgers.length > 0 && (
            <div className="p-2.5 rounded bg-[var(--warning-soft)] border border-line text-xs space-y-1.5">
              <div className="font-semibold text-fg flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-warning" />
                <span>Missing Ledgers ({summary.missingLedgers.length}) — create them and re-validate:</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {summary.missingLedgers.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => openMasterModal?.('ledger', () => { void refreshData().then(() => runValidation(rawSheets)); })}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface border border-line hover:border-accent text-accent font-medium"
                  >
                    <Plus className="w-3 h-3" /> {name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="overflow-auto max-h-80 border border-line rounded">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-surface-subtle border-b border-line text-fg-secondary sticky top-0">
                <tr>
                  <th className="p-2">Date</th>
                  <th className="p-2">Type</th>
                  <th className="p-2">Dr / Cr Summary</th>
                  <th className="p-2 text-right">Amount</th>
                  <th className="p-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {summary.vouchers.map((v) => (
                  <tr key={v.rowKey} className="lp-table-row">
                    <td className="p-2 font-mono">{v.date || '—'}</td>
                    <td className="p-2 font-semibold">{v.voucherType}</td>
                    <td className="p-2 text-fg-secondary">
                      {v.entries.map((en) => `${en.type} ${en.ledgerName}`).join(' · ')}
                    </td>
                    <td className="p-2 text-right font-mono">{formatPaise(v.totalPaise)}</td>
                    <td className="p-2">
                      {v.errors.length === 0 ? (
                        <span className="text-success font-semibold">Ready ✓</span>
                      ) : (
                        <span className="text-danger">{v.errors.join(' ')}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
