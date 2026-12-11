import React, { useState } from 'react';
import { copyText } from '../../../utils/copyText';
import { Copy, Download, ExternalLink, Info } from 'lucide-react';
import { ModalShell } from '../../common/ModalShell';
import type { ParsedGstr2bRecord } from '../../../../electron/engine/gst/gstr2bJsonParser';
import { gstr2bGenerationDate } from '../../../../electron/engine/gst/gstr2bCutoffEngine';
import { formatDisplayDate, formatPeriodLabel } from '../../../shared/periodLabels';
import { Gstr2bImportButton } from './Gstr2bImportButton';

export interface Gstr2bPortalGuideCardProps {
  period: string;
  gstin: string;
  matchedCount?: number;
  importedCount?: number;
  onParsed: (records: ParsedGstr2bRecord[], warnings: { code: string; message: string }[]) => void;
}

export const Gstr2bPortalGuideCard: React.FC<Gstr2bPortalGuideCardProps> = ({
  period,
  gstin,
  matchedCount = 0,
  importedCount = 0,
  onParsed,
}) => {
  const [guideOpen, setGuideOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const cutoff = formatDisplayDate(gstr2bGenerationDate(period));
  const periodLabel = formatPeriodLabel(period);

  return (
    <div className="border border-line rounded-lg bg-surface p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm text-fg font-semibold flex items-center gap-1.5">
          <Info className="w-4 h-4 text-accent" />
          <span>GSTR-2B Guided Match - {periodLabel}</span>
        </div>
        <span className="text-[11px] text-fg-muted">
          GSTIN {gstin || 'Not configured'} - Available after {cutoff}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        <div className="p-2 rounded border border-line bg-app flex items-center justify-between">
          <div>
            <div className="font-semibold text-fg">1. Download from GST Portal</div>
            <div className="text-[11px] text-fg-muted">Returns Dashboard &rarr; GSTR-2B (JSON or Excel)</div>
          </div>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setGuideOpen(true)}
            className="px-2 py-1 rounded border border-line bg-surface hover:border-accent text-accent inline-flex items-center gap-1 shrink-0 font-medium"
          >
            <Download className="w-3 h-3" /> Portal Guide
          </button>
        </div>

        <div className="p-2 rounded border border-line bg-app flex items-center justify-between gap-2">
          <div>
            <div className="font-semibold text-fg">2. Import File</div>
            <div className="text-[11px] text-fg-muted">
              {importedCount > 0 ? `${importedCount} rows loaded (re-import replaces)` : 'Drop .json, .xlsx, or .csv'}
            </div>
          </div>
          <Gstr2bImportButton
            period={period}
            gstin={gstin}
            label="Choose File"
            onConfirmImport={(recs, warns) => onParsed(recs, warns)}
          />
        </div>

        <div className="p-2 rounded border border-line bg-app">
          <div className="font-semibold text-fg">3. Automatic Book Match</div>
          <div className="text-[11px] text-fg-muted">
            {importedCount === 0
              ? 'Waiting for step 2 file import'
              : `${matchedCount} matched automatically`}
          </div>
        </div>
      </div>

      <ModalShell
        isOpen={guideOpen}
        onDismiss={() => setGuideOpen(false)}
        ariaLabel="How to Download GSTR-2B from GST Portal"
        maxWidthClass="max-w-lg"
      >
        <div className="p-4 space-y-3 text-xs text-fg">
          <h3 className="text-sm font-bold text-fg">How to Download GSTR-2B from GST Portal</h3>
          <ol className="list-decimal pl-4 space-y-1.5">
            <li>Open the official GST Portal (<span className="font-mono text-accent">services.gst.gov.in</span>) in Chrome/Edge and log in.</li>
            <li>Go to <strong>Services &rarr; Returns &rarr; Returns Dashboard</strong>.</li>
            <li>Select the Financial Year and Month (<strong>{periodLabel}</strong>), then click <strong>Search</strong>.</li>
            <li>Under <strong>Auto-drafted ITC Statement (GSTR-2B)</strong>, click <strong>Download</strong> &rarr; <strong>Generate JSON File</strong> (or <strong>Generate Excel File</strong>).</li>
            <li>Come back here and click <strong>Choose File</strong> in Step 2 to match your books against GSTR-2B automatically.</li>
          </ol>
          <div className="p-2 rounded bg-app border border-line text-[11px] text-fg-muted">
            Note: GSTR-2B for {periodLabel} is generated on the GST portal after <strong>{cutoff}</strong> (14th of next month).
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-line">
            <button
              type="button"
              onClick={() => {
                void copyText('https://services.gst.gov.in/services/login');
                setCopiedUrl(true);
                setTimeout(() => setCopiedUrl(false), 2000);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-line bg-surface-subtle hover:bg-app text-fg font-medium"
            >
              <Copy className="w-3.5 h-3.5" /> {copiedUrl ? 'Copied Portal URL!' : 'Copy Portal URL'}
            </button>
            <button
              type="button"
              onClick={() => {
                const ext = (window as any).electronAPI?.openExternal;
                if (typeof ext === 'function') void ext('https://services.gst.gov.in/services/login');
                else window.open('https://services.gst.gov.in/services/login', '_blank', 'noopener');
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-accent text-accent-fg font-semibold hover:opacity-90"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Open GST Portal in Browser
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
};
