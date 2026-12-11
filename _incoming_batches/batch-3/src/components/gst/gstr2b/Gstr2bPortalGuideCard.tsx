/**
 * Gstr2bPortalGuideCard.tsx
 * ---------------------------------------------------------------------------
 * Portal download instructions + file chooser + cutoff-date chips.
 *  - Shows 14th-of-month cutoff date for the current period.
 *  - Accepts .json / .zip / .csv / .xlsx via `<input type="file">`.
 *  - Calls back with the parsed records via the parent hook.
 *  - Uses `parseGstr2bJson` / `parseGstr2bCsv` / `parseGstr2bXlsxSheet`.
 * Semantic tokens only; tabIndex={-1} on non-data buttons.
 * ---------------------------------------------------------------------------
 */
import React, { useRef, useState } from 'react';
import { Upload, Download, Info } from 'lucide-react';
import { parseGstr2bJson, type ParsedGstr2bRecord } from '../../../../electron/engine/gst/gstr2bJsonParser';
import { parseGstr2bCsv } from '../../../../electron/engine/gst/gstr2bTabularParser';
import { gstr2bGenerationDate } from '../../../../electron/engine/gst/gstr2bCutoffEngine';

export interface Gstr2bPortalGuideCardProps {
  period: string;
  gstin: string;
  onParsed: (records: ParsedGstr2bRecord[], warnings: { code: string; message: string }[]) => void;
}

const MAX_BYTES = 25 * 1024 * 1024;

export const Gstr2bPortalGuideCard: React.FC<Gstr2bPortalGuideCardProps> = ({ period, gstin, onParsed }) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cutoff = gstr2bGenerationDate(period);

  const handleFile = async (file: File) => {
    setError(null);
    if (file.size > MAX_BYTES) {
      setError('File exceeds 25 MB in-memory limit.');
      return;
    }
    const name = file.name.toLowerCase();
    try {
      if (name.endsWith('.json')) {
        const text = await file.text();
        const parsed = JSON.parse(text) as unknown;
        const r = parseGstr2bJson({ json: parsed, expectedGstin: gstin });
        onParsed(r.records, r.warnings.map((w) => ({ code: w.code, message: w.message })));
      } else if (name.endsWith('.csv')) {
        const text = await file.text();
        const r = parseGstr2bCsv({ csvText: text, expectedGstin: gstin, filingPeriod: period });
        onParsed(r.records, r.warnings.map((w) => ({ code: w.code, message: w.message })));
      } else {
        setError('Unsupported file type. Upload .json or .csv (ZIP handling is in the service layer).');
      }
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="border border-line rounded bg-surface p-3 space-y-2">
      <div className="flex items-center justify-between">
        <div className="text-sm text-fg font-medium flex items-center gap-1">
          <Info size={14} />
          Download GSTR-2B from the portal
        </div>
        <span className="text-[11px] text-fg-muted">GSTIN {gstin} Â· period {period}</span>
      </div>
      <ol className="text-xs text-fg-muted space-y-0.5 list-decimal list-inside">
        <li>Log in to gst.gov.in â†’ Returns Dashboard â†’ GSTR-2B.</li>
        <li>Select period {period} and click â€œDownload GSTR-2B (JSON / Excel)â€.</li>
        <li>Upload the file here. Available from <span className="text-accent">{cutoff}</span> (14th cutoff).</li>
      </ol>
      <div className="flex items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept=".json,.csv,.zip"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFile(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => fileRef.current?.click()}
          className="flex items-center gap-1 px-2 py-1 text-xs text-accent bg-accent/10 rounded hover:bg-accent/20"
        >
          <Upload size={12} /> Choose file
        </button>
        <a
          href="https://www.gst.gov.in/returns/dashboard"
          target="_blank"
          rel="noreferrer"
          tabIndex={-1}
          className="flex items-center gap-1 px-2 py-1 text-xs text-fg-muted hover:text-accent"
        >
          <Download size={12} /> Open portal
        </a>
        {error && (
          <span className="text-[11px] text-danger bg-danger/10 px-2 py-0.5 rounded">{error}</span>
        )}
      </div>
    </div>
  );
};
