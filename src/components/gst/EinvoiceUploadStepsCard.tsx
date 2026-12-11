import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronRight } from 'lucide-react';

export const EinvoiceUploadStepsCard: React.FC = () => {
  const [open, setOpen] = useState(false);

  return (
    <div className="bg-surface border border-line rounded-xl px-4 py-2.5 text-xs shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 text-left font-semibold text-fg hover:text-accent transition"
      >
        <span className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-accent shrink-0" />
          <span>How to Upload on NIC GST e-Invoice Portal (einvoice1.gst.gov.in) &amp; Import Results</span>
        </span>
        <span className="inline-flex items-center gap-1 text-fg-muted">
          <span>{open ? 'Hide Steps' : 'Show Steps'}</span>
          {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </span>
      </button>

      {open && (
        <ol className="mt-2.5 pt-2.5 border-t border-line space-y-1.5 list-decimal list-inside text-fg-secondary">
          <li>
            <strong>Export Bulk JSON:</strong> Select ready invoices in <em>To upload</em> and click <strong>Export Bulk JSON</strong> (automatically split within the 2 MB / 1,000-invoice portal limit).
          </li>
          <li>
            <strong>Log in to IRP:</strong> Open <span className="font-mono text-fg">einvoice1.gst.gov.in</span> and sign in with your GST e-Invoice Portal credentials.
          </li>
          <li>
            <strong>Upload JSON:</strong> In the portal menu, go to <strong>e-Invoice → Bulk Upload</strong>, choose the saved <span className="font-mono">.json</span> file, and click <strong>Upload</strong>.
          </li>
          <li>
            <strong>Download Portal Result:</strong> Once IRP processes the batch, click <strong>Download Signed JSON</strong> (recommended, includes Signed QR) or <strong>Export to Excel</strong>.
          </li>
          <li>
            <strong>Import into LekhaPro:</strong> Click <strong>Import Portal Result</strong> above and pick the downloaded <span className="font-mono">.json</span>, <span className="font-mono">.xlsx</span>, or <span className="font-mono">.csv</span> file.
          </li>
          <li>
            <strong>Review &amp; Fix:</strong> Accepted invoices move to <em>Done</em> (locked for printing with IRN &amp; QR); rejected rows move to <em>Problems</em> with a <strong>Fix</strong> button.
          </li>
        </ol>
      )}
    </div>
  );
};
