import React from 'react';
import { Download, History, X } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import type { EinvoiceExportHistoryRecord } from '../../../electron/engine/gst/einvoiceCenterEngine';

interface EinvoiceExportHistoryModalProps {
  isOpen: boolean;
  records: EinvoiceExportHistoryRecord[];
  onClose: () => void;
  onRedownload: (historyId: string) => void;
}

export const EinvoiceExportHistoryModal: React.FC<EinvoiceExportHistoryModalProps> = ({
  isOpen,
  records,
  onClose,
  onRedownload
}) => (
  <ModalShell
    isOpen={isOpen}
    onDismiss={onClose}
    ariaLabel="e-Invoice Export History"
    maxWidthClass="max-w-3xl"
    panelClassName="rounded-xl"
    header={
      <div className="px-4 py-3 bg-surface-subtle border-b border-line flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-fg text-sm">
          <History className="w-4 h-4 text-accent" />
          <span>e-Invoice Bulk Export History ({records.length})</span>
        </div>
        <button type="button" onClick={onClose} aria-label="Close Export History" className="p-1 rounded text-fg-muted hover:text-fg">
          <X className="w-4 h-4" />
        </button>
      </div>
    }
  >
    <div className="p-4 text-xs max-h-[70vh] overflow-y-auto">
      {records.length === 0 ? (
        <div className="p-6 text-center text-fg-muted">
          No bulk e-Invoice JSON files have been exported yet.
        </div>
      ) : (
        <table className="w-full text-left border-collapse">
          <thead className="bg-surface-subtle border-b border-line text-fg-secondary">
            <tr>
              <th className="py-2 px-2.5">Exported At</th>
              <th className="py-2 px-2.5">By</th>
              <th className="py-2 px-2.5">File Name</th>
              <th className="py-2 px-2.5 text-right">Invoices</th>
              <th className="py-2 px-2.5 text-right">Size</th>
              <th className="py-2 px-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {records.map((r) => (
              <tr key={r.id} className="hover:bg-row-hover">
                <td className="py-2 px-2.5 font-mono text-fg-secondary whitespace-nowrap">{r.exportedAt.replace('T', ' ').slice(0, 19)}</td>
                <td className="py-2 px-2.5 text-fg">{r.exportedBy}</td>
                <td className="py-2 px-2.5 font-mono text-fg font-semibold">{r.fileName}</td>
                <td className="py-2 px-2.5 text-right lp-num">{r.invoiceCount}</td>
                <td className="py-2 px-2.5 text-right lp-num text-fg-muted">{(r.byteSize / 1024).toFixed(1)} KB</td>
                <td className="py-2 px-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => onRedownload(r.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-line bg-surface hover:border-accent text-accent font-semibold"
                  >
                    <Download className="w-3 h-3" />
                    <span>Re-download</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  </ModalShell>
);
