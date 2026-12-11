import React from 'react';
import { History, RotateCcw, Trash2 } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';
import type { ClientRecoverySnapshot } from '../../hooks/useDraftRecovery';

interface DraftRecoveryBannerProps {
  snapshot: ClientRecoverySnapshot | null;
  onRestore: () => void;
  onDiscard: () => void;
}

function formatSavedTime(iso: string): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return 'earlier';
    return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'earlier';
  }
}

export const DraftRecoveryBanner: React.FC<DraftRecoveryBannerProps> = ({
  snapshot,
  onRestore,
  onDiscard,
}) => {
  if (!snapshot) return null;

  return (
    <div
      role="region"
      aria-label="Unsaved voucher recovery"
      className="px-4 py-2 border-b border-warning/40 bg-[var(--warning-soft,rgba(217,119,6,0.10))] flex flex-wrap items-center justify-between gap-2 text-xs"
    >
      <div className="flex items-center gap-2 text-fg">
        <History className="w-4 h-4 text-warning shrink-0" />
        <span>
          You have an unsaved <strong>{snapshot.voucherType}</strong> voucher from{' '}
          <strong>{formatSavedTime(snapshot.savedAt)}</strong>
          {snapshot.partyName ? ` (${snapshot.partyName})` : ''}
          {snapshot.totalPaise > 0 ? ` — ${formatPaise(snapshot.totalPaise)}` : ''}.
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onRestore}
          className="h-7 px-3 rounded-md bg-accent text-accent-fg font-semibold inline-flex items-center gap-1 hover:opacity-90 focus:ring-2 focus:ring-accent focus:outline-none"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Restore</span>
        </button>
        <button
          type="button"
          onClick={onDiscard}
          className="h-7 px-2.5 rounded-md border border-line bg-surface text-fg-secondary font-medium inline-flex items-center gap-1 hover:text-fg hover:bg-app focus:ring-2 focus:ring-accent focus:outline-none"
        >
          <Trash2 className="w-3 h-3" />
          <span>Discard</span>
        </button>
      </div>
    </div>
  );
};
