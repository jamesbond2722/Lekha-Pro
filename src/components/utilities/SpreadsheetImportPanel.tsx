import { saveTextFileWithPicker } from '../../utils/fileSaveHelper';
import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import { SpreadsheetFieldMapper } from './SpreadsheetFieldMapper';
import {
  SPREADSHEET_FIELDS,
  autoDetectColumnMap,
  buildBundleFromSpreadsheet,
  getSpreadsheetTemplateCsv,
  parseSpreadsheetText,
  type ColumnMapping,
  type ParsedSpreadsheetTable,
  type SpreadsheetImportKind,
  type SpreadsheetSoftwarePreset
} from '../../services/spreadsheetImportParser';
import type { TallyParsedBundle } from '../../shared/tallyImportTypes';
import type { LoadedXlsxSheet } from '../../services/migrationFileLoader';

interface SpreadsheetImportPanelProps {
  activeCompanyName: string;
  incomingText?: { name: string; text: string } | null;
  incomingWorkbook?: { fileName: string; sheets: LoadedXlsxSheet[] } | null;
  onBrowseCsvClick?: () => void;
  onBundleReady: (bundle: TallyParsedBundle, sourceLabel: string) => void;
  onError: (msg: string) => void;
}

export const SpreadsheetImportPanel: React.FC<SpreadsheetImportPanelProps> = ({
  activeCompanyName,
  incomingText,
  incomingWorkbook,
  onBrowseCsvClick,
  onBundleReady,
  onError
}) => {
  const [kind, setKind] = useState<SpreadsheetImportKind>('ledgers');
  const [preset, setPreset] = useState<SpreadsheetSoftwarePreset>('auto');
  const [targetCompName, setTargetCompName] = useState(activeCompanyName || '');
  const [rawText, setRawText] = useState('');
  const [table, setTable] = useState<ParsedSpreadsheetTable | null>(null);
  const [columnMap, setColumnMap] = useState<ColumnMapping>({});
  const [selectedSheetIdx, setSelectedSheetIdx] = useState(0);

  const applyParsedTable = (parsed: ParsedSpreadsheetTable, nextKind = kind, nextPreset = preset) => {
    setTable(parsed);
    if (parsed.headers.length > 0) {
      setColumnMap(autoDetectColumnMap(parsed.headers, nextKind, nextPreset));
    }
  };

  const applyParsedText = (text: string, nextKind = kind, nextPreset = preset) => {
    applyParsedTable(parseSpreadsheetText(text), nextKind, nextPreset);
  };

  useEffect(() => {
    if (incomingText?.text) {
      setRawText(incomingText.text);
      applyParsedText(incomingText.text);
    }
  }, [incomingText]);

  useEffect(() => {
    const first = incomingWorkbook?.sheets?.[0];
    if (first) {
      setSelectedSheetIdx(0);
      setRawText('');
      applyParsedTable({ delimiter: ',', headers: first.headers, rows: first.rows });
    }
  }, [incomingWorkbook]);

  const handleSheetChange = (idx: number) => {
    const sheet = incomingWorkbook?.sheets?.[idx];
    if (!sheet) return;
    setSelectedSheetIdx(idx);
    applyParsedTable({ delimiter: ',', headers: sheet.headers, rows: sheet.rows });
  };

  const handleKindChange = (nextKind: SpreadsheetImportKind) => {
    setKind(nextKind);
    if (table && table.headers.length > 0) applyParsedTable(table, nextKind, preset);
  };

  const handlePresetChange = (nextPreset: SpreadsheetSoftwarePreset) => {
    setPreset(nextPreset);
    if (table && table.headers.length > 0) applyParsedTable(table, kind, nextPreset);
  };

  const handleDownloadTemplate = () => {
    const csv = getSpreadsheetTemplateCsv(kind);
    void saveTextFileWithPicker({
      suggestedFileName: `LekhaPro_${kind}_template.csv`,
      content: csv,
      category: 'migration',
      mimeType: 'text/csv;charset=utf-8',
      title: 'Save Import Template CSV',
      filters: [{ name: 'CSV Files (*.csv)', extensions: ['csv'] }],
    });
  };

  const handleAnalyze = () => {
    if (!table || table.rows.length === 0) {
      onError('Paste rows from Excel or upload a CSV file with at least one data row first.');
      return;
    }
    const resolvedComp = (activeCompanyName || targetCompName).trim() || 'Imported Business';
    const bundle = buildBundleFromSpreadsheet(table, kind, columnMap, resolvedComp);
    if (bundle.ledgers.length === 0 && bundle.stockItems.length === 0 && bundle.vouchers.length === 0) {
      onError('No usable rows matched your selected columns. Check the required Name / Party column mapping.');
      return;
    }
    onBundleReady(bundle, `Spreadsheet (${kind})`);
  };

  const fields = SPREADSHEET_FIELDS[kind];

  return (
    <div className="bg-surface border border-line rounded-xl p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="p-2 rounded-xl bg-accent-soft text-accent shrink-0">
            <FileSpreadsheet className="w-5 h-5" />
          </span>
          <div>
            <h3 className="text-base font-bold text-fg">Excel (.xlsx / .csv) &amp; Copy-Paste Import</h3>
            <p className="text-xs text-fg-muted">
              Import directly from Excel (.xlsx / .csv), Zoho Books, Vyapar, Busy, Marg, or copy-paste cells from Excel
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-subtle hover:bg-app border border-line hover:border-accent text-xs font-medium text-accent transition"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download Sample {kind === 'ledgers' ? 'Parties' : kind === 'stock' ? 'Stock' : 'Vouchers'} CSV</span>
        </button>
      </div>

      {/* New company name input when importing from Startup (no open company) */}
      {!activeCompanyName && (
        <div className="bg-surface-subtle border border-line rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <label htmlFor="startup-import-company-name" className="font-semibold text-fg">
            New Company Name (to create on import):
          </label>
          <input
            id="startup-import-company-name"
            type="text"
            value={targetCompName}
            onChange={(e) => setTargetCompName(e.target.value)}
            placeholder="e.g. Asha Enterprises"
            className="bg-surface border border-line rounded-lg px-2.5 py-1 text-fg w-full sm:w-64 focus:outline-none focus:border-accent"
          />
        </div>
      )}

      {/* Kind + Preset selectors */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex bg-surface-subtle p-1 rounded-xl border border-line gap-1 text-xs">
          {([
            ['ledgers', '1. Parties & Balances'],
            ['stock', '2. Stock Items'],
            ['vouchers', '3. Sales / Purchase Bills']
          ] as Array<[SpreadsheetImportKind, string]>).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => handleKindChange(id)}
              className={`px-3 py-1.5 rounded-lg font-medium transition ${
                kind === id ? 'bg-accent text-accent-fg font-semibold shadow-sm' : 'text-fg-secondary hover:text-fg'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-fg-muted">Source Format:</span>
          <select
            aria-label="Spreadsheet software format"
            value={preset}
            onChange={(e) => handlePresetChange(e.target.value as SpreadsheetSoftwarePreset)}
            className="bg-surface-subtle border border-line rounded-lg px-2.5 py-1.5 text-fg font-medium"
          >
            <option value="auto">Auto-Detect Columns</option>
            <option value="lekhapro">LekhaPro Sample Template</option>
            <option value="zoho">Zoho Books Export</option>
            <option value="vyapar">Vyapar Export</option>
            <option value="busy">Busy / Marg Export</option>
            <option value="tally_excel">Legacy Excel Export</option>
          </select>
        </div>
      </div>

      {/* Workbook sheet switcher */}
      {incomingWorkbook && incomingWorkbook.sheets.length > 0 && (
        <div className="bg-surface-subtle border border-line rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-fg">
            Loaded Excel Workbook: <span className="text-accent font-semibold">{incomingWorkbook.fileName}</span>
          </span>
          <div className="flex items-center gap-2">
            <label htmlFor="excel-sheet-picker" className="text-fg-muted">Worksheet:</label>
            <select
              id="excel-sheet-picker"
              aria-label="Excel worksheet"
              value={selectedSheetIdx}
              onChange={(e) => handleSheetChange(Number(e.target.value))}
              className="bg-surface border border-line rounded-lg px-2.5 py-1 text-fg font-medium"
            >
              {incomingWorkbook.sheets.map((sheet, idx) => (
                <option key={sheet.name} value={idx}>
                  {sheet.name} ({sheet.rows.length} rows)
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Paste box + File trigger */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <label htmlFor="excel-paste-box" className="font-medium text-fg-secondary">
            Paste rows copied from Excel (Ctrl+C → Ctrl+V) or use the file button above:
          </label>
          {onBrowseCsvClick && (
            <button
              type="button"
              onClick={onBrowseCsvClick}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-subtle hover:bg-app border border-line text-xs font-medium text-fg transition"
            >
              <Upload className="w-3.5 h-3.5 text-accent" />
              <span>Browse Excel / CSV</span>
            </button>
          )}
        </div>
        <textarea
          id="excel-paste-box"
          rows={4}
          value={rawText}
          onChange={(e) => {
            setRawText(e.target.value);
            applyParsedText(e.target.value);
          }}
          placeholder="Example: Party Name, Account Group, Opening Balance, Dr/Cr, GSTIN&#10;Sunrise Enterprises, Sundry Debtors, 25000, Dr, 29ABCDE1234F1Z5"
          className="w-full rounded-xl border border-line bg-app p-3 text-xs text-fg focus:outline-none focus:border-accent"
        />
      </div>

      {table && table.headers.length > 0 && (
        <SpreadsheetFieldMapper
          table={table}
          fields={fields}
          columnMap={columnMap}
          onChangeColumn={(key, header) => setColumnMap((prev) => ({ ...prev, [key]: header }))}
          onAnalyze={handleAnalyze}
        />
      )}
    </div>
  );
};
