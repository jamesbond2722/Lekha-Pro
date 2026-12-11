import React from 'react';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';

export type PreviewZoom = 'fit' | '75' | '100' | '125';

interface PrintPreviewToolbarProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  zoom: PreviewZoom;
  onZoomChange: (zoom: PreviewZoom) => void;
}

const ZOOM_OPTIONS: Array<{ value: PreviewZoom; label: string }> = [
  { value: 'fit', label: 'Fit' },
  { value: '75', label: '75%' },
  { value: '100', label: '100%' },
  { value: '125', label: '125%' }
];

export const PrintPreviewToolbar: React.FC<PrintPreviewToolbarProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  zoom,
  onZoomChange
}) => {
  return (
    <div
      data-testid="print-preview-toolbar"
      className="bg-surface px-4 py-1.5 border-b border-line flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 print:hidden"
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={currentPage <= 1}
          title="First Page (Home)"
          className="px-2 py-0.5 rounded border border-line bg-surface-subtle text-fg disabled:opacity-40 hover:border-accent"
        >
          Home
        </button>
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          aria-label="Previous Page"
          title="Previous Page (PgUp)"
          className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded border border-line bg-surface-subtle text-fg disabled:opacity-40 hover:border-accent"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>PgUp</span>
        </button>
        <span
          data-testid="print-page-indicator"
          className="px-2.5 py-0.5 rounded bg-accent-soft text-accent font-semibold tabular-nums border border-line"
        >
          Page {currentPage} of {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage >= totalPages}
          aria-label="Next Page"
          title="Next Page (PgDn)"
          className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded border border-line bg-surface-subtle text-fg disabled:opacity-40 hover:border-accent"
        >
          <span>PgDn</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(totalPages)}
          disabled={currentPage >= totalPages}
          title="Last Page (End)"
          className="px-2 py-0.5 rounded border border-line bg-surface-subtle text-fg disabled:opacity-40 hover:border-accent"
        >
          End
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <ZoomOut className="w-3.5 h-3.5 text-fg-muted" />
        <span className="text-fg-secondary font-medium">Zoom:</span>
        <select
          aria-label="Print Preview Zoom"
          value={zoom}
          onChange={(e) => onZoomChange(e.target.value as PreviewZoom)}
          className="bg-surface-subtle text-fg border border-line rounded px-2 py-0.5 text-xs font-mono"
        >
          {ZOOM_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
        <ZoomIn className="w-3.5 h-3.5 text-fg-muted" />
      </div>
    </div>
  );
};
