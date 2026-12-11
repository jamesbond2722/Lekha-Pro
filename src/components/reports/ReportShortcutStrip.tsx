import React from 'react';
import { Keyboard } from 'lucide-react';

export interface ShortcutChipAction {
  keys: string;
  label: string;
  onClick?: () => void;
  active?: boolean;
  title?: string;
}

interface ReportShortcutStripProps {
  items: ShortcutChipAction[];
  className?: string;
}

/**
 * Phase P19: Visible Shortcut & Filter Command Strip.
 * Displays clickable shortcut keycaps right beside the register filter bar so users
 * never have to guess hidden keys (Ctrl+F, Alt+F12, F4, F8, Ctrl+H, Space, Alt+C).
 */
export const ReportShortcutStrip: React.FC<ReportShortcutStripProps> = ({
  items,
  className = ''
}) => {
  if (items.length === 0) return null;

  return (
    <div
      aria-label="Report keyboard shortcuts"
      className={`print:hidden flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-subtle border border-line text-xs ${className}`}
    >
      <span className="inline-flex items-center gap-1 text-fg-muted font-semibold mr-1 shrink-0">
        <Keyboard className="w-3.5 h-3.5 text-accent" />
        <span className="hidden sm:inline">Keys:</span>
      </span>
      {items.map((item) => (
        <button
          key={`${item.keys}_${item.label}`}
          type="button"
          tabIndex={-1}
          disabled={!item.onClick}
          onClick={item.onClick}
          title={item.title || `${item.label} (${item.keys})`}
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border transition ${
            item.active
              ? 'bg-accent text-accent-fg border-accent font-semibold'
              : item.onClick
                ? 'bg-surface border-line text-fg hover:border-accent hover:text-accent cursor-pointer'
                : 'bg-app border-line text-fg-muted cursor-default'
          }`}
        >
          <kbd
            className={`px-1 py-0 rounded font-mono text-xs ${
              item.active
                ? 'bg-surface/20 text-accent-fg'
                : 'bg-app border border-line text-fg-secondary'
            }`}
          >
            {item.keys}
          </kbd>
          <span>{item.label}</span>
        </button>
      ))}
    </div>
  );
};
