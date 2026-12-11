import React, { useRef, useState } from 'react';
import { Upload, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { parseGstr2bJson, type ParsedGstr2bRecord } from '../../../../electron/engine/gst/gstr2bJsonParser';
import { parseGstr2bCsv, parseGstr2bXlsxSheet } from '../../../../electron/engine/gst/gstr2bTabularParser';
import { getDbBridge } from '../../../services/dbBridge';
import { formatPaise } from '../../../shared/money';
import { formatPeriodLabel } from '../../../shared/periodLabels';
import { ModalShell } from '../../common/ModalShell';

export interface Gstr2bImportPreview {
  fileName: string;
  detectedGstin: string;
  detectedPeriod: string;
  records: ParsedGstr2bRecord[];
  warnings: Array<{ code: string; message: string }>;
  totalTaxablePaise: number;
  totalTaxPaise: number;
  sectionCounts: Record<string, number>;
  gstinMismatch: boolean;
  periodMismatch: boolean;
}

export function buildGstr2bImportPreview(params: {
  fileName: string;
  detectedGstin: string;
  detectedPeriod: string;
  expectedGstin: string;
  expectedPeriod: string;
  records: ParsedGstr2bRecord[];
  warnings: Array<{ code: string; message: string }>;
}): Gstr2bImportPreview {
  let totalTaxablePaise = 0;
  let totalTaxPaise = 0;
  const sectionCounts: Record<string, number> = {};
  for (const r of params.records) {
    totalTaxablePaise += r.taxableValuePaise || 0;
    totalTaxPaise += (r.igstPaise || 0) + (r.cgstPaise || 0) + (r.sgstPaise || 0) + (r.cessPaise || 0);
    sectionCounts[r.docSection] = (sectionCounts[r.docSection] || 0) + 1;
  }
  const cleanExpGstin = (params.expectedGstin || '').trim().toUpperCase();
  const cleanDetGstin = (params.detectedGstin || '').trim().toUpperCase();
  const gstinMismatch = Boolean(cleanExpGstin && cleanDetGstin && cleanExpGstin !== cleanDetGstin);
  const periodMismatch = Boolean(params.expectedPeriod && params.detectedPeriod && params.expectedPeriod !== params.detectedPeriod);
  return {
    fileName: params.fileName,
    detectedGstin: cleanDetGstin,
    detectedPeriod: params.detectedPeriod,
    records: params.records,
    warnings: params.warnings,
    totalTaxablePaise,
    totalTaxPaise,
    sectionCounts,
    gstinMismatch,
    periodMismatch,
  };
}

export interface Gstr2bImportButtonProps {
  period: string;
  gstin: string;
  label?: string;
  onConfirmImport: (records: ParsedGstr2bRecord[], warnings: Array<{ code: string; message: string }>) => Promise<void> | void;
}

export const Gstr2bImportButton: React.FC<Gstr2bImportButtonProps> = ({
  period,
  gstin,
  label = 'Import GSTR-2B (JSON / Excel / CSV)',
  onConfirmImport,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<Gstr2bImportPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFile = async (file: File) => {
    setError(null);
    const lower = file.name.toLowerCase();
    try {
      if (lower.endsWith('.json')) {
        const parsedJson = JSON.parse(await file.text());
        const res = parseGstr2bJson({ json: parsedJson, expectedGstin: gstin });
        setPreview(buildGstr2bImportPreview({
          fileName: file.name,
          detectedGstin: res.gstin,
          detectedPeriod: res.returnPeriod,
          expectedGstin: gstin,
          expectedPeriod: period,
          records: res.records,
          warnings: res.warnings.map((w) => ({ code: w.code, message: w.message })),
        }));
      } else if (lower.endsWith('.csv')) {
        const res = parseGstr2bCsv({ csvText: await file.text(), expectedGstin: gstin, filingPeriod: period });
        setPreview(buildGstr2bImportPreview({
          fileName: file.name,
          detectedGstin: res.gstin,
          detectedPeriod: res.returnPeriod,
          expectedGstin: gstin,
          expectedPeriod: period,
          records: res.records,
          warnings: res.warnings.map((w) => ({ code: w.code, message: w.message })),
        }));
      } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
        const bridge = getDbBridge();
        if (!bridge?.parseXlsxFile) throw new Error('Excel reader bridge is unavailable.');
        const bytes = new Uint8Array(await file.arrayBuffer());
        const wb = await bridge.parseXlsxFile(file.name, bytes);
        if (!wb?.success || !Array.isArray(wb.sheets) || wb.sheets.length === 0) {
          throw new Error(wb?.error || 'Could not read Excel sheets from file.');
        }
        const matchedSheets = wb.sheets.filter((s: any) => /^(b2b|b2ba|cdnr|cdnra)$/i.test(String(s.name || '').trim()));
        if (matchedSheets.length === 0) {
          const foundNames = wb.sheets.map((s: any) => s.name).join(', ');
          throw new Error(`Unknown GSTR-2B Excel layout. Sheets found: ${foundNames}. Expected B2B / B2BA / CDNR.`);
        }
        const allRecords: ParsedGstr2bRecord[] = [];
        const allWarnings: Array<{ code: string; message: string }> = [];
        for (const sh of matchedSheets) {
          const parsedSheet = parseGstr2bXlsxSheet(sh.headers, sh.rows, gstin, period);
          const sec = String(sh.name || 'B2B').trim().toUpperCase() as ParsedGstr2bRecord['docSection'];
          for (const rec of parsedSheet.records) {
            allRecords.push({ ...rec, docSection: sec });
          }
          for (const w of parsedSheet.warnings) {
            allWarnings.push({ code: w.code, message: w.message });
          }
        }
        setPreview(buildGstr2bImportPreview({
          fileName: file.name,
          detectedGstin: gstin,
          detectedPeriod: period,
          expectedGstin: gstin,
          expectedPeriod: period,
          records: allRecords,
          warnings: allWarnings,
        }));
      } else {
        setError('Unsupported file format. Choose a portal .json, .xlsx, or .csv file.');
      }
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const commitImport = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      await onConfirmImport(preview.records, preview.warnings);
      setPreview(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="inline-flex flex-col gap-1">
      <input
        ref={inputRef}
        type="file"
        accept=".json,.xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
          e.target.value = '';
        }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="px-3 py-1.5 rounded bg-accent text-accent-fg text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95"
      >
        <Upload className="w-3.5 h-3.5" />
        <span>{label}</span>
      </button>
      {error && <span className="text-[11px] text-danger">{error}</span>}

      {preview && (
        <ModalShell
          isOpen={true}
          onDismiss={() => setPreview(null)}
          ariaLabel="Preview GSTR-2B Import"
          maxWidthClass="max-w-lg"
        >
          <div className="p-4 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-fg">Preview GSTR-2B File: {preview.fileName}</h3>
            {(preview.gstinMismatch || preview.periodMismatch) && (
              <div className="p-2.5 rounded border border-line bg-danger/10 text-danger flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Company GSTIN or Period Differs</div>
                  <div>
                    File has GSTIN <strong>{preview.detectedGstin || 'unknown'}</strong> / period{' '}
                    <strong>{formatPeriodLabel(preview.detectedPeriod)}</strong>, while your open period is{' '}
                    <strong>{formatPeriodLabel(period)}</strong>.
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <div className="p-2 rounded border border-line bg-app">
                <div className="text-fg-muted">Invoices</div>
                <div className="text-sm font-bold text-fg">{preview.records.length}</div>
              </div>
              <div className="p-2 rounded border border-line bg-app">
                <div className="text-fg-muted">Taxable Value</div>
                <div className="text-sm font-bold text-fg">{formatPaise(preview.totalTaxablePaise)}</div>
              </div>
              <div className="p-2 rounded border border-line bg-app">
                <div className="text-fg-muted">Total ITC Tax</div>
                <div className="text-sm font-bold text-accent">{formatPaise(preview.totalTaxPaise)}</div>
              </div>
            </div>

            <div className="text-fg-muted">
              Sections:{' '}
              {Object.entries(preview.sectionCounts)
                .map(([sec, cnt]) => `${sec} (${cnt})`)
                .join(', ') || 'None'}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="px-3 py-1.5 rounded border border-line bg-surface text-fg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || preview.records.length === 0}
                onClick={() => void commitImport()}
                className="px-3.5 py-1.5 rounded bg-accent text-accent-fg font-semibold inline-flex items-center gap-1 disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {preview.gstinMismatch || preview.periodMismatch
                    ? `Use Anyway & Match (${preview.records.length})`
                    : `Import & Auto-Match (${preview.records.length})`}
                </span>
              </button>
            </div>
          </div>
        </ModalShell>
      )}
    </div>
  );
};
