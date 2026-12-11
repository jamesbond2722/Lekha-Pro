import React from 'react';
import { Download, History, X } from 'lucide-react';
import type { EwayExportHistoryRecord } from '../../../electron/engine/gst/ewayCenterEngine';

interface EwayExportHistoryModalProps {
  isOpen: boolean;
  history: EwayExportHistoryRecord[];
  onClose: () => void;
  onRedownload: (historyId: string) => void;
}

export const EwayExportHistoryModal: React.FC<EwayExportHistoryModalProps> = ({
  isOpen,
  history,
  onClose,
  onRedownload
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-x-0 inset-y-0 z-50 bg-overlay/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="E-Way Bill Export History"
    >
      <div className="bg-surface border border-line rounded-xl shadow-xl w-full max-w-3xl max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-line">
          <div className="flex items-center gap-2 font-bold text-fg">
            <History className="w-4 h-4 text-accent" />
            <span>E-Way Bill Bulk Export History</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close history" className="p-1 rounded hover:bg-app text-fg-secondary">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-auto p-4 flex-1">
          {history.length === 0 ? (
            <p className="text-sm text-fg-muted text-center py-8">No bulk E-Way Bill exports recorded yet.</p>
          ) : (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-line text-left text-fg-secondary">
                  <th className="py-2 pr-3">Exported At</th>
                  <th className="py-2 pr-3">File Name</th>
                  <th className="py-2 pr-3 text-right">Bills</th>
                  <th className="py-2 pr-3 text-right">Part</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id} className="border-b border-line/60 hover:bg-app/60">
                    <td className="py-2 pr-3 font-mono text-fg-secondary">{h.exportedAt.slice(0, 19).replace('T', ' ')}</td>
                    <td className="py-2 pr-3 font-mono text-fg">{h.fileName}</td>
                    <td className="py-2 pr-3 text-right font-mono">{h.billCount}</td>
                    <td className="py-2 pr-3 text-right font-mono">{h.partIndex}/{h.partTotal}</td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => onRedownload(h.id)}
                        className="inline-flex items-center gap-1 text-accent hover:underline font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Re-download</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
