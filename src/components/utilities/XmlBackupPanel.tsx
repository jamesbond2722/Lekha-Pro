import React from 'react';
import { Download, Upload, FileCode, FileSpreadsheet } from 'lucide-react';

interface XmlBackupPanelProps {
  exportScope: 'all' | 'period' | 'masters';
  setExportScope: (scope: 'all' | 'period' | 'masters') => void;
  effectiveFrom: string;
  effectiveTo: string;
  isProcessing: boolean;
  loadedFiles: Array<{ name: string }>;
  onExportXml: () => void;
  onExportCsv: () => void;
  onBrowseXml: () => void;
}

export const XmlBackupPanel: React.FC<XmlBackupPanelProps> = ({
  exportScope,
  setExportScope,
  effectiveFrom,
  effectiveTo,
  isProcessing,
  loadedFiles,
  onExportXml,
  onExportCsv,
  onBrowseXml
}) => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
    <div className="bg-surface border border-line rounded-xl p-5 shadow-sm flex flex-col justify-between space-y-4">
      <div className="space-y-4">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 bg-accent-soft text-accent rounded-xl"><Download className="w-5 h-5" /></div>
          <div>
            <h3 className="text-base font-bold text-fg">Export Accounting Data</h3>
            <p className="text-xs text-fg-muted">Full books, active Financial Year / period, or Masters only</p>
          </div>
        </div>
        <div>
          <label htmlFor="xml-export-scope" className="block text-xs font-semibold text-fg mb-1">Export Scope</label>
          <select
            id="xml-export-scope"
            value={exportScope}
            onChange={(e) => setExportScope(e.target.value as 'all' | 'period' | 'masters')}
            className="w-full rounded-lg border border-line bg-app px-3 py-2 text-xs text-fg"
          >
            <option value="all">All Data (Masters + All Financial Years)</option>
            <option value="period">Active Period Only ({effectiveFrom || 'FY Start'} to {effectiveTo || 'FY End'})</option>
            <option value="masters">Masters Only (Ledgers &amp; Stock Items)</option>
          </select>
        </div>
      </div>

      <div className="space-y-2.5 pt-2">
        <button type="button" onClick={onExportXml} className="w-full py-2.5 bg-accent hover:opacity-95 text-accent-fg rounded-lg font-semibold text-xs flex items-center justify-center gap-2 transition">
          <FileCode className="w-4 h-4" /> Export Standard XML
        </button>
        <button type="button" onClick={onExportCsv} className="w-full py-2.5 bg-accent-soft hover:bg-app border border-accent/40 text-accent rounded-lg font-semibold text-xs flex items-center justify-center gap-2 transition">
          <FileSpreadsheet className="w-4 h-4" /> Export Day Book (CSV)
        </button>
      </div>
    </div>

    <div className="bg-surface border border-line rounded-xl p-5 shadow-sm space-y-4">
      <div className="flex items-center space-x-3">
        <div className="p-2.5 bg-accent-soft text-accent rounded-xl"><Upload className="w-5 h-5" /></div>
        <div>
          <h3 className="text-base font-bold text-fg">Legacy XML Files (Offline Archive)</h3>
          <p className="text-xs text-fg-muted">Select Master.xml and Transactions.xml together or one after another</p>
        </div>
      </div>

      <button
        type="button"
        disabled={isProcessing}
        onClick={onBrowseXml}
        className="w-full flex flex-col items-center justify-center border-2 border-dashed border-accent/50 rounded-xl p-5 cursor-pointer hover:bg-surface-subtle transition-colors"
      >
        <Upload className="w-7 h-7 text-accent mb-2" />
        <span className="text-xs font-semibold text-fg">
          {isProcessing ? 'Analyzing XML...' : 'Choose XML File(s) (Ctrl+Click to select Master + Daybook)'}
        </span>
        <span className="text-[11px] text-fg-muted mt-1">Supports UTF-8, UTF-16LE/BE, and cleans legacy XML control characters automatically</span>
      </button>

      {loadedFiles.length > 0 && (
        <div className="flex flex-wrap gap-1.5 text-[11px] text-fg-muted">
          <span>Queued files:</span>
          {loadedFiles.map((f) => (
            <span key={f.name} className="rounded bg-surface-subtle border border-line px-2 py-0.5 text-fg">{f.name}</span>
          ))}
        </div>
      )}
    </div>
  </div>
);
