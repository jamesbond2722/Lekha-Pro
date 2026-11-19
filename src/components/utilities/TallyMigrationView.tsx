import React, { useState, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { exportToTallyXml, parseTallyXml, exportToCsv } from '../../services/tallyXml';
import { 
  Database, 
  Download, 
  Upload, 
  FileSpreadsheet, 
  ArrowLeft, 
  CheckCircle2, 
  AlertCircle, 
  FileCode,
  Sparkles
} from 'lucide-react';

export const TallyMigrationView: React.FC = () => {
  const { 
    activeCompany, 
    ledgers, 
    vouchers, 
    stockItems, 
    data, 
    setActiveView, 
    saveLedger, 
    saveVoucher 
  } = useApp();

  const [importStatus, setImportStatus] = useState<{
    success: boolean;
    message: string;
    logs: string[];
  } | null>(null);

  const [xmlPreview, setXmlPreview] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Generate Tally XML
  const handleExportTallyXml = () => {
    if (!activeCompany) return;
    const xml = exportToTallyXml(activeCompany, ledgers, vouchers, stockItems);
    setXmlPreview(xml.slice(0, 1500) + '\n\n... [truncated for preview, click Download for full file]');

    const blob = new Blob([xml], { type: 'text/xml;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TallyPrime_Export_${activeCompany.name.replace(/\s+/g, '_')}.xml`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Import Tally XML file
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeCompany) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        const result = parseTallyXml(text, activeCompany.id);

        // Save imported ledgers
        for (const led of result.newLedgers) {
          await saveLedger(led);
        }
        // Save imported vouchers
        for (const vch of result.newVouchers) {
          await saveVoucher(vch);
        }

        setImportStatus({
          success: true,
          message: `Successfully imported ${result.importedLedgersCount} ledgers and ${result.importedVouchersCount} vouchers from ${file.name}.`,
          logs: result.log
        });
      } catch (err: any) {
        setImportStatus({
          success: false,
          message: `Failed to import Tally XML: ${err.message}`,
          logs: [err.message]
        });
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 bg-[#0A192F] text-slate-100">
      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelect}
        accept=".xml"
        className="hidden"
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[#1E3A5F] gap-2">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setActiveView('dashboard')}
            className="p-1.5 rounded bg-[#132A44] hover:bg-[#1C3E60] text-slate-300"
            title="Back to Dashboard (Esc)"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <Database className="w-5 h-5 text-[#F7B500]" />
              <span>TallyPrime XML Migration & CA Export</span>
            </h1>
            <p className="text-xs text-slate-400 font-mono">
              Bi-directional data interchange: TallyPrime &lt;ENVELOPE&gt; XML & CSV for Auditors
            </p>
          </div>
        </div>
      </div>

      {/* Status banner */}
      {importStatus && (
        <div className={`p-4 rounded-lg border flex flex-col space-y-2 text-xs font-mono ${
          importStatus.success
            ? 'bg-emerald-950/50 border-emerald-800 text-emerald-300'
            : 'bg-rose-950/50 border-rose-800 text-rose-300'
        }`}>
          <div className="flex items-center space-x-2 font-bold">
            {importStatus.success ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{importStatus.message}</span>
          </div>
          <div className="text-[11px] text-slate-300 space-y-0.5 pl-6">
            {importStatus.logs.map((log, i) => (
              <div key={i}>• {log}</div>
            ))}
          </div>
        </div>
      )}

      {/* Two Main Cards: Export and Import */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Export to Tally XML */}
        <div className="bg-[#10243C] border border-[#23456C] rounded-lg p-5 shadow-sm space-y-4">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-lg bg-amber-950/60 border border-amber-800/60 text-[#F7B500]">
              <FileCode className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Export to TallyPrime XML</h3>
              <p className="text-xs text-slate-400">Generate official &lt;ENVELOPE&gt; XML format</p>
            </div>
          </div>

          <div className="text-xs text-slate-300 space-y-2 bg-[#0B1A2C] p-3 rounded border border-[#1E3A5F]">
            <p>This exports all current masters and transactions:</p>
            <ul className="list-disc pl-4 space-y-1 text-slate-400 font-mono text-[11px]">
              <li>{ledgers.length} Ledgers with Group parentage & Opening balances</li>
              <li>{stockItems.length} Stock items with HSN codes & Units</li>
              <li>{vouchers.length} Vouchers with Dr/Cr entries & amounts</li>
            </ul>
          </div>

          <button
            onClick={handleExportTallyXml}
            className="w-full py-2.5 px-4 rounded bg-[#F7B500] hover:bg-[#d99e00] text-slate-950 font-bold text-xs flex items-center justify-center space-x-2 shadow-md transition"
          >
            <Download className="w-4 h-4" />
            <span>Download TallyPrime &lt;ENVELOPE&gt; XML</span>
          </button>
        </div>

        {/* Import Tally XML */}
        <div className="bg-[#10243C] border border-[#23456C] rounded-lg p-5 shadow-sm space-y-4">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-lg bg-emerald-950/60 border border-emerald-800/60 text-emerald-400">
              <Upload className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Import from Tally XML</h3>
              <p className="text-xs text-slate-400">Migrate existing TallyPrime data</p>
            </div>
          </div>

          <div className="text-xs text-slate-300 space-y-2 bg-[#0B1A2C] p-3 rounded border border-[#1E3A5F]">
            <p>Upload an exported XML file from TallyPrime:</p>
            <ul className="list-disc pl-4 space-y-1 text-slate-400 font-mono text-[11px]">
              <li>Automatically parses LEDGER tags & balances</li>
              <li>Automatically parses VOUCHER tags & ALLLEDGERENTRIES</li>
              <li>Enforces 100% offline parsing in browser with zero server upload</li>
            </ul>
          </div>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-2.5 px-4 rounded bg-[#107C41] hover:bg-[#13924d] text-white font-bold text-xs flex items-center justify-center space-x-2 shadow-md transition"
          >
            <Upload className="w-4 h-4" />
            <span>Select & Import Tally XML File</span>
          </button>
        </div>
      </div>

      {/* XML Code Preview (if generated) */}
      {xmlPreview && (
        <div className="bg-[#10243C] border border-[#23456C] rounded-lg p-4 space-y-2">
          <div className="flex justify-between items-center text-xs font-mono text-slate-300">
            <span>TallyPrime XML Preview:</span>
            <span className="text-[#F7B500]">XML 1.0 UTF-8</span>
          </div>
          <pre className="bg-[#081424] p-3 rounded border border-[#1C3756] text-[11px] font-mono text-emerald-400 overflow-x-auto max-h-60">
            {xmlPreview}
          </pre>
        </div>
      )}
    </div>
  );
};
