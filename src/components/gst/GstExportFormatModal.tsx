import React from 'react';
import { Download, FileJson, FileSpreadsheet, X } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';

interface GstExportFormatModalProps {
  isOpen: boolean;
  returnTitle: 'GSTR-1' | 'GSTR-3B';
  onClose: () => void;
  onChooseJson: () => void;
  onChooseExcel: () => void;
}

export const GstExportFormatModal: React.FC<GstExportFormatModalProps> = ({
  isOpen,
  returnTitle,
  onClose,
  onChooseJson,
  onChooseExcel
}) => (
  <ModalShell
    isOpen={isOpen}
    onDismiss={onClose}
    ariaLabel={`Export ${returnTitle} Format`}
    maxWidthClass="max-w-lg"
    panelClassName="rounded-lg"
    header={
      <div className="px-4 py-3 bg-surface-subtle border-b border-line flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-fg text-sm">
          <Download className="w-4 h-4 text-accent" />
          <span>Export {returnTitle} — Choose Format</span>
        </div>
        <button type="button" onClick={onClose} aria-label="Close export format dialog" className="p-1 rounded text-fg-muted hover:text-fg">
          <X className="w-4 h-4" />
        </button>
      </div>
    }
  >
    <div className="p-4 space-y-3 text-sm">
      <p className="text-xs text-fg-muted">
        Choose whether you want the official GST Portal JSON file for direct upload, or a structured multi-sheet Excel workbook with filterable tables for CA / return-filer review.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => { onClose(); onChooseJson(); }}
          className="p-3.5 rounded-lg border border-line bg-surface hover:border-accent text-left space-y-1.5 transition"
        >
          <div className="flex items-center gap-2 font-bold text-accent">
            <FileJson className="w-5 h-5" />
            <span>GST Portal JSON (.json)</span>
          </div>
          <p className="text-xs text-fg-secondary">
            Upload directly to the GST Portal offline utility.
          </p>
        </button>

        <button
          type="button"
          onClick={() => { onClose(); onChooseExcel(); }}
          className="p-3.5 rounded-lg border border-line bg-surface hover:border-accent text-left space-y-1.5 transition"
        >
          <div className="flex items-center gap-2 font-bold text-success">
            <FileSpreadsheet className="w-5 h-5" />
            <span>Structured Excel (.xlsx)</span>
          </div>
          <p className="text-xs text-fg-secondary">
            Every table &amp; line item on its own filter-ready Excel sheet.
          </p>
        </button>
      </div>
    </div>
  </ModalShell>
);
