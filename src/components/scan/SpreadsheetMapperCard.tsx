import React, { useState } from 'react';
import { Table2 } from 'lucide-react';
import {
  guessColumnMapping,
  tabularRowsToScanInvoice,
  type ColumnMapping,
  type MappedColumnKey,
} from './spreadsheetMapper';
import { parseDisplayDateToIso } from './scanReviewHelpers';
import type { ScanInvoice } from '../../../scan-engine/src/core/types';

interface SpreadsheetMapperCardProps {
  fileName: string;
  sheets: Array<{ name: string; headers: string[]; rows: string[][] }>;
  companyStateCode?: string;
  defaultDateIso: string;
  onBuildInvoice: (invoice: ScanInvoice) => void;
  onCancel: () => void;
}

const FIELDS: Array<{ key: MappedColumnKey; label: string }> = [
  { key: 'description', label: 'Item Name' },
  { key: 'hsn', label: 'HSN / SAC' },
  { key: 'qty', label: 'Quantity' },
  { key: 'rate', label: 'Rate (Rs)' },
  { key: 'amount', label: 'Taxable Amount (Rs)' },
  { key: 'gstRate', label: 'GST %' },
];

export const SpreadsheetMapperCard: React.FC<SpreadsheetMapperCardProps> = ({
  fileName, sheets, companyStateCode, defaultDateIso, onBuildInvoice, onCancel,
}) => {
  const [sheetIdx, setSheetIdx] = useState(0);
  const activeSheet = sheets[sheetIdx] || sheets[0];
  const [mapping, setMapping] = useState<ColumnMapping>(() => guessColumnMapping(activeSheet?.headers || []));
  const [supplierName, setSupplierName] = useState('');
  const [supplierGstin, setSupplierGstin] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(defaultDateIso);

  if (!activeSheet) return null;

  const handleSheetChange = (idx: number) => {
    setSheetIdx(idx);
    setMapping(guessColumnMapping(sheets[idx]?.headers || []));
  };

  const handleApply = () => {
    const inv = tabularRowsToScanInvoice(activeSheet.rows, mapping, {
      fileName,
      supplierName,
      supplierGstin,
      invoiceNo,
      invoiceDateIso: parseDisplayDateToIso(invoiceDate),
      companyStateCode,
    });
    onBuildInvoice(inv);
  };

  return (
    <div className="bg-surface border border-line rounded-lg p-3 space-y-3 text-xs">
      <div className="flex items-center justify-between border-b border-line pb-2">
        <div className="flex items-center gap-1.5 font-semibold text-fg">
          <Table2 className="w-4 h-4 text-accent" />
          <span>Map Columns: {fileName}</span>
        </div>
        {sheets.length > 1 && (
          <select
            value={sheetIdx}
            onChange={(e) => handleSheetChange(Number(e.target.value))}
            aria-label="Select worksheet"
            className="rounded border border-line bg-app px-2 py-1 text-xs"
          >
            {sheets.map((s, i) => (
              <option key={s.name} value={i}>{s.name}</option>
            ))}
          </select>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <input
          type="text"
          value={supplierName}
          onChange={(e) => setSupplierName(e.target.value)}
          placeholder="Supplier Name"
          className="rounded border border-line bg-app px-2 py-1.5"
        />
        <input
          type="text"
          value={supplierGstin}
          onChange={(e) => setSupplierGstin(e.target.value)}
          placeholder="Supplier GSTIN (15 chars)"
          className="rounded border border-line bg-app px-2 py-1.5 font-mono"
        />
        <input
          type="text"
          value={invoiceNo}
          onChange={(e) => setInvoiceNo(e.target.value)}
          placeholder="Invoice No."
          className="rounded border border-line bg-app px-2 py-1.5"
        />
        <input
          type="text"
          value={invoiceDate}
          onChange={(e) => setInvoiceDate(e.target.value)}
          placeholder="Date (DD-MM-YYYY)"
          className="rounded border border-line bg-app px-2 py-1.5"
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {FIELDS.map((f) => (
          <label key={f.key} className="flex flex-col gap-1">
            <span className="text-[11px] text-fg-muted">{f.label}</span>
            <select
              value={mapping[f.key]}
              onChange={(e) => setMapping((m) => ({ ...m, [f.key]: Number(e.target.value) }))}
              className="rounded border border-line bg-app px-2 py-1"
            >
              <option value={-1}>(Skip)</option>
              {activeSheet.headers.map((h, idx) => (
                <option key={idx} value={idx}>{h}</option>
              ))}
            </select>
          </label>
        ))}
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-line">
        <span className="text-[11px] text-fg-muted">{activeSheet.rows.length} rows detected</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-2.5 py-1 rounded border border-line bg-app hover:bg-surface-subtle"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="px-3 py-1 rounded bg-accent text-accent-fg font-semibold"
          >
            Review Bill ({activeSheet.rows.length} rows)
          </button>
        </div>
      </div>
    </div>
  );
};
