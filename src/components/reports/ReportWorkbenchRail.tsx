import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Columns3,
  Filter,
  Layers,
  SlidersHorizontal
} from 'lucide-react';

export interface BasisOfValuesState {
  includeOptional: boolean;
  includeReversing: boolean;
  includePostDated: boolean;
}

interface ReportWorkbenchRailProps {
  basis: BasisOfValuesState;
  onChangeBasis: (next: BasisOfValuesState) => void;
  onOpenMultiFilter?: () => void;
  onOpenColumnar?: () => void;
  onOpenVoucherTypes?: () => void;
  onOpenF12?: () => void;
}

/**
 * Phase P19: Collapsible Right-Hand Report Workbench Rail.
 * Keeps Basis of Values (Optional / Reversing / Post-dated scenarios) and
 * quick register tools cleanly tucked to the right without cluttering the table.
 */
export const ReportWorkbenchRail: React.FC<ReportWorkbenchRailProps> = ({
  basis,
  onChangeBasis,
  onOpenMultiFilter,
  onOpenColumnar,
  onOpenVoucherTypes,
  onOpenF12
}) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <aside
      aria-label="Report Workbench Rail"
      className={`print:hidden shrink-0 border-l border-line bg-surface flex flex-col transition-all ${
        expanded ? 'w-56' : 'w-10'
      }`}
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        title={expanded ? 'Collapse Workbench Rail' : 'Expand Workbench Rail'}
        aria-label={expanded ? 'Collapse Workbench Rail' : 'Expand Workbench Rail'}
        className="h-9 px-2 border-b border-line flex items-center justify-between text-xs font-semibold text-fg-secondary hover:text-fg hover:bg-row-hover"
      >
        {expanded && <span>Workbench</span>}
        {expanded ? <ChevronRight className="w-4 h-4 shrink-0" /> : <ChevronLeft className="w-4 h-4 shrink-0 mx-auto" />}
      </button>

      {!expanded ? (
        <div className="flex flex-col items-center gap-2 py-2.5">
          {onOpenMultiFilter && (
            <button type="button" onClick={onOpenMultiFilter} title="Multi-Filter (Alt+F12)" className="p-1.5 rounded hover:bg-row-hover text-fg-secondary hover:text-accent">
              <Filter className="w-4 h-4" />
            </button>
          )}
          {onOpenColumnar && (
            <button type="button" onClick={onOpenColumnar} title="Columnar Register (F8)" className="p-1.5 rounded hover:bg-row-hover text-fg-secondary hover:text-accent">
              <Columns3 className="w-4 h-4" />
            </button>
          )}
          {onOpenVoucherTypes && (
            <button type="button" onClick={onOpenVoucherTypes} title="Voucher Types (F4)" className="p-1.5 rounded hover:bg-row-hover text-fg-secondary hover:text-accent">
              <Layers className="w-4 h-4" />
            </button>
          )}
          {onOpenF12 && (
            <button type="button" onClick={onOpenF12} title="Configure (F12)" className="p-1.5 rounded hover:bg-row-hover text-fg-secondary hover:text-accent">
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          )}
        </div>
      ) : (
        <div className="p-3 space-y-4 text-xs overflow-y-auto">
          <div className="space-y-2">
            <div className="font-bold uppercase tracking-wide text-accent">Basis of Values</div>
            <label className="flex items-center gap-2 cursor-pointer text-fg">
              <input
                type="checkbox"
                checked={basis.includeOptional}
                onChange={(e) => onChangeBasis({ ...basis, includeOptional: e.target.checked })}
              />
              <span>Include Optional</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-fg">
              <input
                type="checkbox"
                checked={basis.includeReversing}
                onChange={(e) => onChangeBasis({ ...basis, includeReversing: e.target.checked })}
              />
              <span>Include Reversing JVs</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-fg">
              <input
                type="checkbox"
                checked={basis.includePostDated}
                onChange={(e) => onChangeBasis({ ...basis, includePostDated: e.target.checked })}
              />
              <span>Include Post-Dated</span>
            </label>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-line">
            <div className="font-bold uppercase tracking-wide text-fg-muted">Quick Tools</div>
            {onOpenMultiFilter && (
              <button type="button" onClick={onOpenMultiFilter} className="w-full px-2.5 py-1.5 rounded border border-line bg-app hover:border-accent text-left text-fg flex items-center justify-between">
                <span>Multi-Filter</span>
                <kbd className="font-mono text-fg-muted">Alt+F12</kbd>
              </button>
            )}
            {onOpenColumnar && (
              <button type="button" onClick={onOpenColumnar} className="w-full px-2.5 py-1.5 rounded border border-line bg-app hover:border-accent text-left text-fg flex items-center justify-between">
                <span>Columnar</span>
                <kbd className="font-mono text-fg-muted">F8</kbd>
              </button>
            )}
            {onOpenVoucherTypes && (
              <button type="button" onClick={onOpenVoucherTypes} className="w-full px-2.5 py-1.5 rounded border border-line bg-app hover:border-accent text-left text-fg flex items-center justify-between">
                <span>Voucher Type</span>
                <kbd className="font-mono text-fg-muted">F4</kbd>
              </button>
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
