import React, { useEffect, useRef, useState } from 'react';
import { Download, FileSpreadsheet, Printer, X } from 'lucide-react';
import { ConfigureToggleRow } from '../features/ConfigurePrintingSection';
import { OptionRow } from '../reports/ReportF12OptionRow';
import { useConfigKeyNavigation } from '../../hooks/useConfigKeyNavigation';
import { ModalShell } from './ModalShell';
import {
  buildFilteredExportMatrix,
  executeCustomExport,
  subscribeCustomExportStudio
} from '../../utils/customExportEngine';
import {
  getDefaultExportPrefs,
  getPresetColumns,
  loadCustomExportPrefs,
  saveCustomExportPrefs,
  type CustomExportPayload,
  type CustomExportPrefs,
  type ExportColumnPreset,
  type ExportOutputFormat
} from '../../utils/customExportPrefs';

const FORMAT_OPTIONS: Array<{ value: ExportOutputFormat; label: string }> = [
  { value: 'xlsx', label: 'Excel (.xlsx)' },
  { value: 'csv', label: 'Excel CSV' },
  { value: 'pdf', label: 'Save PDF' },
  { value: 'print', label: 'Print Sheet' },
  { value: 'json', label: 'JSON Data' }
];

const PRESET_OPTIONS: Array<{ value: ExportColumnPreset; label: string }> = [
  { value: 'all', label: 'All Columns' },
  { value: 'simple', label: 'Simple Summary' },
  { value: 'statutory', label: 'Tax / Statutory' }
];

export const CustomExportModal: React.FC = () => {
  const [payload, setPayload] = useState<CustomExportPayload | null>(null);
  const [prefs, setPrefs] = useState<CustomExportPrefs>(() => getDefaultExportPrefs([]));
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [savedFilePath, setSavedFilePath] = useState<string | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return subscribeCustomExportStudio((nextPayload) => {
      setPayload(nextPayload);
      setStatusMsg(null);
      setSavedFilePath(null);
      setBusy(false);
      setPrefs(getDefaultExportPrefs(nextPayload.headers));
      void loadCustomExportPrefs(nextPayload.reportKey, nextPayload.headers).then((saved) => {
        setPrefs(saved);
      });
    });
  }, []);

  const { handleKeyDown } = useConfigKeyNavigation({
    containerRef: bodyRef,
    enabled: Boolean(payload),
    autoFocusFirst: true,
    onConfirm: () => { void handleRunExport(); }
  });

  const closeStudio = () => {
    setPayload(null);
    setStatusMsg(null);
    setSavedFilePath(null);
  };

  const handleRunExport = async () => {
    if (!payload || busy) return;
    setBusy(true);
    setStatusMsg(null);
    setSavedFilePath(null);
    try {
      await saveCustomExportPrefs(payload.reportKey, prefs);
      const res = await executeCustomExport(payload, prefs);
      if (res.ok && res.filePath) {
        setSavedFilePath(res.filePath);
        setStatusMsg(res.message);
      } else if (res.ok) {
        closeStudio();
      } else {
        setStatusMsg(res.message);
      }
    } catch (err: any) {
      setStatusMsg(err?.message || 'Export failed');
    } finally {
      setBusy(false);
    }
  };

  if (!payload) return null;

  const toggleColumn = (header: string) => {
    const exists = prefs.selectedColumns.includes(header);
    if (exists && prefs.selectedColumns.length <= 1) return;
    const nextCols = exists
      ? prefs.selectedColumns.filter((c) => c !== header)
      : payload.headers.filter((h) => h === header || prefs.selectedColumns.includes(h));
    setPrefs({ ...prefs, selectedColumns: nextCols });
  };

  const applyPreset = (preset: ExportColumnPreset) => {
    setPrefs({
      ...prefs,
      preset,
      selectedColumns: getPresetColumns(payload.headers, preset)
    });
  };

  const previewMatrix = buildFilteredExportMatrix(payload, prefs);
  const isSheetFormat = prefs.format === 'xlsx' || prefs.format === 'csv' || prefs.format === 'json';

  return (
    <ModalShell
      isOpen={Boolean(payload)}
      onDismiss={closeStudio}
      onConfirm={() => { void handleRunExport(); }}
      dataTestId="custom-export-modal"
      ariaLabel="Choose Output Format & Columns"
      maxWidthClass="max-w-2xl"
      bodyClassName="flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="bg-surface-subtle px-4 py-3 border-b border-line flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <FileSpreadsheet className="w-4 h-4 text-accent shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-fg truncate">Choose Output Format &amp; Columns</h2>
              <p className="text-[11px] text-fg-muted truncate">
                {payload.title} · {previewMatrix.headers.length} of {payload.headers.length} columns · {previewMatrix.rows.length} rows
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeStudio}
            aria-label="Close export builder"
            className="p-1.5 rounded-lg text-fg-muted hover:text-fg hover:bg-app transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          ref={bodyRef}
          onKeyDown={handleKeyDown}
          className="p-4 overflow-y-auto space-y-3"
        >
          <div className="text-[11px] text-fg-muted">
            Use ↑↓ to move, ←→ / Space to switch or toggle, Ctrl+Enter to export, Esc to cancel.
          </div>

          <OptionRow<ExportOutputFormat>
            label="Output Format"
            hint="Pick formatted Excel (.xlsx), CSV, A4 PDF file, direct Print, or JSON"
            value={prefs.format}
            options={FORMAT_OPTIONS}
            onChange={(format) => setPrefs({ ...prefs, format })}
          />

          {isSheetFormat && (
            <>
              <OptionRow<ExportColumnPreset>
                label="Quick Column Preset"
                hint="Pick all columns, simple customer summary, or accounting/GST columns"
                value={prefs.preset}
                options={PRESET_OPTIONS}
                onChange={applyPreset}
              />

              <ConfigureToggleRow
                label="Include Company & Period Header"
                description="Add Company Name, GSTIN, Report Title and Period at the top of the file"
                checked={prefs.includeCompanyHeader}
                onToggle={() => setPrefs({ ...prefs, includeCompanyHeader: !prefs.includeCompanyHeader })}
              />

              <ConfigureToggleRow
                label="Include Summary / Total Rows"
                description="Keep grand totals and voucher count rows in the exported sheet"
                checked={prefs.includeTotalRows}
                onToggle={() => setPrefs({ ...prefs, includeTotalRows: !prefs.includeTotalRows })}
              />

              <div className="pt-1 space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wider text-accent px-1">
                  Columns to Include ({prefs.selectedColumns.length}/{payload.headers.length})
                </div>
                <div className="space-y-1">
                  {payload.headers.map((header) => {
                    const checked = prefs.selectedColumns.includes(header);
                    return (
                      <button
                        key={header}
                        type="button"
                        role="switch"
                        aria-checked={checked}
                        data-testid={`export-col-toggle-${header}`}
                        onClick={() => toggleColumn(header)}
                        className="w-full text-left px-3 py-2 rounded-lg border border-line bg-surface-subtle hover:border-accent focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent transition flex items-center justify-between gap-3"
                      >
                        <span className="text-xs font-semibold text-fg">{header}</span>
                        <span
                          className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded border ${
                            checked ? 'bg-accent text-accent-fg border-accent' : 'bg-app text-fg-muted border-line'
                          }`}
                        >
                          {checked ? 'Include' : 'Skip'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {statusMsg && (
            <div className={`text-xs font-semibold bg-surface-subtle border rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 ${
              savedFilePath ? 'text-success border-success/40' : 'text-danger border-danger/40'
            }`}>
              <span>{statusMsg}</span>
              {savedFilePath && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="export-open-file-btn"
                    onClick={() => { void (window as any).electronAPI?.openFile?.(savedFilePath); }}
                    className="px-2 py-0.5 rounded bg-accent text-accent-fg text-[11px] font-semibold"
                  >
                    Open File
                  </button>
                  <button
                    type="button"
                    data-testid="export-show-folder-btn"
                    onClick={() => { void (window as any).electronAPI?.showInFolder?.(savedFilePath); }}
                    className="px-2 py-0.5 rounded border border-line bg-surface text-fg text-[11px] font-semibold"
                  >
                    Show in Folder
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="bg-surface-subtle px-4 py-3 border-t border-line flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={closeStudio}
            className="px-3 py-1.5 rounded-lg border border-line bg-surface hover:bg-app text-xs font-semibold text-fg"
          >
            Cancel (Esc)
          </button>

          <button
            type="button"
            data-testid="custom-export-submit-btn"
            disabled={busy}
            onClick={() => { void handleRunExport(); }}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-accent hover:opacity-95 text-accent-fg text-xs font-semibold shadow-sm disabled:opacity-50"
          >
            {prefs.format === 'print' ? <Printer className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
            <span>
              {busy
                ? 'Exporting...'
                : prefs.format === 'xlsx'
                  ? 'Export Excel (.xlsx) (Ctrl+Enter)'
                  : prefs.format === 'pdf'
                    ? 'Save PDF Now'
                    : prefs.format === 'print'
                      ? 'Print Now'
                      : prefs.format === 'json'
                        ? 'Download JSON'
                        : 'Export Excel CSV (Ctrl+Enter)'}
            </span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
