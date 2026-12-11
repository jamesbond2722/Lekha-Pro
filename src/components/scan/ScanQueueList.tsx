import React from 'react';
import { AlertTriangle, CheckCircle2, ChevronRight, Clock, Loader2 } from 'lucide-react';
import { kindLabel } from './scanFileTypes';
import type { ScanQueueItem } from './scanQueue';

interface ScanQueueListProps {
  items: ScanQueueItem[];
  activeId?: string | null;
  onSelect?: (id: string) => void;
  onRemove: (id: string) => void;
}

function statusText(item: ScanQueueItem): string {
  switch (item.status) {
    case 'waiting': return 'Queued';
    case 'reading': return `Reading… ${item.progress}%`;
    case 'ready': return 'Ready to review';
    default: return 'Needs attention';
  }
}

export const ScanQueueList: React.FC<ScanQueueListProps> = ({
  items,
  activeId,
  onSelect,
  onRemove
}) => {
  if (items.length === 0) return null;

  const readyCount = items.filter((i) => i.status === 'ready').length;
  const failedCount = items.filter((i) => i.status === 'failed').length;
  const nextReady = items.find((i) => i.status === 'ready' && i.id !== activeId);

  return (
    <div className="bg-surface border border-line rounded-lg p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-bold text-fg">Batch Queue ({items.length})</span>
          <span className="px-1.5 py-0.5 rounded bg-success/10 text-success font-semibold">{readyCount} Ready</span>
          {failedCount > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-danger/10 text-danger font-semibold">{failedCount} Failed</span>
          )}
        </div>
        {nextReady && onSelect && (
          <button
            type="button"
            onClick={() => onSelect(nextReady.id)}
            className="inline-flex items-center gap-1 text-accent font-semibold hover:underline"
          >
            <span>Next Ready</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <ul className="space-y-1.5 max-h-64 overflow-y-auto" aria-live="polite">
        {items.map((item) => {
          const isActive = activeId === item.id;
          return (
            <li
              key={item.id}
              onClick={() => onSelect?.(item.id)}
              className={`p-2 rounded border text-xs flex flex-col gap-1 transition ${
                onSelect ? 'cursor-pointer' : ''
              } ${
                isActive
                  ? 'border-accent bg-accent-soft'
                  : 'border-line bg-app hover:border-accent/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold truncate text-fg" title={item.file.name}>
                    {item.file.name}
                  </div>
                  <div className="text-xs text-fg-muted flex items-center gap-1">
                    {item.status === 'ready' && <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" />}
                    {item.status === 'failed' && <AlertTriangle className="w-3.5 h-3.5 text-danger shrink-0" />}
                    {item.status === 'reading' && <Loader2 className="w-3.5 h-3.5 text-accent animate-spin shrink-0" />}
                    {item.status === 'waiting' && <Clock className="w-3.5 h-3.5 text-fg-muted shrink-0" />}
                    <span>{kindLabel(item.kind)} · {statusText(item)}</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={item.status === 'reading'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove(item.id);
                  }}
                  aria-label={`Remove ${item.file.name}`}
                  className="px-2 py-1 rounded border border-line bg-surface hover:border-danger hover:text-danger text-xs font-medium shrink-0 disabled:opacity-50"
                >
                  Remove
                </button>
              </div>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={item.progress}
                aria-label={`Progress for ${item.file.name}`}
                className="h-1.5 rounded bg-surface-subtle overflow-hidden"
              >
                <div className="h-full bg-accent transition-all" style={{ width: `${item.progress}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
