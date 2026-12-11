import React from 'react';
import { Download, RotateCcw } from 'lucide-react';
import type { EinvoiceCenterTab } from '../../../electron/engine/gst/einvoiceCenterEngine';

interface EinvoiceCenterBulkBarProps {
  activeTab: EinvoiceCenterTab;
  totalCount: number;
  selectedCount: number;
  busy: boolean;
  anySelectedBlocked: boolean;
  onToggleSelectAll: () => void;
  onBulkExport: () => void;
  onUndoWaiting: () => void;
}

export const EinvoiceCenterBulkBar: React.FC<EinvoiceCenterBulkBarProps> = ({
  activeTab,
  totalCount,
  selectedCount,
  busy,
  anySelectedBlocked,
  onToggleSelectAll,
  onBulkExport,
  onUndoWaiting
}) => {
  if ((activeTab !== 'to_upload' && activeTab !== 'waiting') || totalCount === 0) return null;
  return (
    <div className="px-3 py-2 rounded-lg bg-surface border border-line flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onToggleSelectAll} className="text-accent font-semibold hover:underline">
          {selectedCount === totalCount ? 'Clear Selection' : `Select All (${totalCount})`}
        </button>
        <span className="text-fg-muted">{selectedCount} selected · Space to toggle · Enter to inspect</span>
      </div>
      {activeTab === 'to_upload' ? (
        <button type="button" disabled={busy || selectedCount === 0 || anySelectedBlocked} onClick={onBulkExport} className="lp-btn-primary text-xs disabled:opacity-40">
          <Download className="w-3.5 h-3.5" />
          <span>Export Bulk JSON ({selectedCount})</span>
        </button>
      ) : (
        <button type="button" disabled={busy || selectedCount === 0} onClick={onUndoWaiting} className="lp-btn-secondary text-xs disabled:opacity-40">
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Undo Waiting ({selectedCount})</span>
        </button>
      )}
    </div>
  );
};
