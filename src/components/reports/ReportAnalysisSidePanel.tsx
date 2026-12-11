import React, { useState } from 'react';
import { AlertTriangle, Bookmark, Columns, Layers, Sliders, X } from 'lucide-react';
import { SAFE_FORMULA_CATALOG, type SafeFormulaId } from '../../shared/safeFormulaCatalog';
import { Button } from '../ui/Button';

export interface AnalysisColumnOption {
  key: string;
  label: string;
}

export interface ReportAnalysisSidePanelProps {
  isOpen: boolean;
  onClose: () => void;
  basisOfValues: 'actual' | 'net_of_tax' | 'including_optional';
  onChangeBasis: (basis: 'actual' | 'net_of_tax' | 'including_optional') => void;
  viewVariants: Array<{ id: string; label: string }>;
  activeViewVariant: string;
  onChangeViewVariant: (variantId: string) => void;
  savedViews: Array<{ id: string; name: string; isDefault?: boolean }>;
  onApplySavedView: (viewId: string) => void;
  onSaveCurrentView: (name: string) => void;
  numericColumns: AnalysisColumnOption[];
  onAddCustomColumn: (spec: {
    header: string;
    formulaId: SafeFormulaId;
    leftColumnKey: string;
    rightColumnKey: string;
  }) => void;
  onOpenExceptionReports: () => void;
}

/**
 * Phase 3B Report Analysis Side Drawer (Section 3.6 & Section 5 Item 12):
 * Provides Basis of Values, Change View, Save View, safe New/Alter Column
 * builder, and 1-click Exception Reports access from any report.
 */
export const ReportAnalysisSidePanel: React.FC<ReportAnalysisSidePanelProps> = ({
  isOpen,
  onClose,
  basisOfValues,
  onChangeBasis,
  viewVariants,
  activeViewVariant,
  onChangeViewVariant,
  savedViews,
  onApplySavedView,
  onSaveCurrentView,
  numericColumns,
  onAddCustomColumn,
  onOpenExceptionReports,
}) => {
  const [newViewName, setNewViewName] = useState('');
  const [colHeader, setColHeader] = useState('');
  const [formulaId, setFormulaId] = useState<SafeFormulaId>('diff_a_minus_b');
  const [leftCol, setLeftCol] = useState(numericColumns[0]?.key || '');
  const [rightCol, setRightCol] = useState(numericColumns[1]?.key || numericColumns[0]?.key || '');

  if (!isOpen) return null;

  return (
    <aside
      aria-label="Report analysis tools"
      className="print:hidden w-80 shrink-0 bg-surface border-l border-line flex flex-col overflow-y-auto p-3.5 space-y-4 text-xs"
    >
      <div className="flex items-center justify-between pb-2 border-b border-line">
        <span className="font-bold text-fg flex items-center gap-1.5">
          <Sliders className="w-3.5 h-3.5 text-accent" />
          <span>Analysis &amp; View Tools</span>
        </span>
        <button
          type="button"
          aria-label="Close analysis panel"
          onClick={onClose}
          className="p-1 rounded text-fg-muted hover:text-fg hover:bg-app"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 1. Basis of Values */}
      <section className="space-y-1.5">
        <label className="font-semibold text-fg-secondary flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-accent" />
          <span>Basis of Values</span>
        </label>
        <select
          value={basisOfValues}
          onChange={(e) => onChangeBasis(e.target.value as typeof basisOfValues)}
          className="lp-input text-xs py-1.5"
        >
          <option value="actual">Posted Vouchers Only (Standard)</option>
          <option value="net_of_tax">Taxable Value (Net of GST)</option>
          <option value="including_optional">Include Optional / Provisional Vouchers</option>
        </select>
      </section>

      {/* 2. Change View */}
      {viewVariants.length > 0 && (
        <section className="space-y-1.5">
          <label className="font-semibold text-fg-secondary block">Change View</label>
          <div className="grid grid-cols-1 gap-1">
            {viewVariants.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onChangeViewVariant(v.id)}
                className={`px-2.5 py-1.5 rounded-md border text-left transition ${
                  activeViewVariant === v.id
                    ? 'bg-accent-soft border-accent text-accent font-semibold'
                    : 'bg-app border-line text-fg hover:bg-surface-subtle'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 3. Save View */}
      <section className="space-y-2 pt-2 border-t border-line">
        <div className="font-semibold text-fg-secondary flex items-center gap-1.5">
          <Bookmark className="w-3.5 h-3.5 text-accent" />
          <span>Saved Views</span>
        </div>
        {savedViews.length > 0 && (
          <div className="space-y-1">
            {savedViews.map((sv) => (
              <button
                key={sv.id}
                type="button"
                onClick={() => onApplySavedView(sv.id)}
                className="w-full px-2.5 py-1 rounded border border-line bg-app hover:border-accent text-left text-fg flex items-center justify-between"
              >
                <span className="truncate">{sv.name}</span>
                {sv.isDefault && <span className="text-2xs text-accent font-semibold">Default</span>}
              </button>
            ))}
          </div>
        )}
        <div className="flex gap-1.5">
          <input
            type="text"
            value={newViewName}
            onChange={(e) => setNewViewName(e.target.value)}
            placeholder="View name (e.g. Monthly Audit)"
            className="lp-input text-xs py-1 flex-1"
          />
          <Button
            variant="secondary"
            size="sm"
            disabled={!newViewName.trim()}
            onClick={() => {
              onSaveCurrentView(newViewName.trim());
              setNewViewName('');
            }}
          >
            Save
          </Button>
        </div>
      </section>

      {/* 4. New / Alter Safe Formula Column */}
      {numericColumns.length >= 1 && (
        <section className="space-y-2 pt-2 border-t border-line">
          <div className="font-semibold text-fg-secondary flex items-center gap-1.5">
            <Columns className="w-3.5 h-3.5 text-accent" />
            <span>Add Calculated Column</span>
          </div>
          <input
            type="text"
            value={colHeader}
            onChange={(e) => setColHeader(e.target.value)}
            placeholder="Column title (e.g. Net Margin)"
            className="lp-input text-xs py-1"
          />
          <select
            value={formulaId}
            onChange={(e) => setFormulaId(e.target.value as SafeFormulaId)}
            className="lp-input text-xs py-1"
          >
            {SAFE_FORMULA_CATALOG.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-1.5">
            <select value={leftCol} onChange={(e) => setLeftCol(e.target.value)} className="lp-input text-xs py-1">
              {numericColumns.map((c) => (
                <option key={c.key} value={c.key}>{c.label}</option>
              ))}
            </select>
            <select value={rightCol} onChange={(e) => setRightCol(e.target.value)} className="lp-input text-xs py-1">
              {numericColumns.map((c) => (
                <option key={c.key} value={c.key}>{c.label}</option>
              ))}
            </select>
          </div>
          <Button
            variant="primary"
            size="sm"
            className="w-full"
            disabled={!colHeader.trim() || !leftCol}
            onClick={() => {
              onAddCustomColumn({
                header: colHeader.trim(),
                formulaId,
                leftColumnKey: leftCol,
                rightColumnKey: rightCol,
              });
              setColHeader('');
            }}
          >
            Add Column
          </Button>
        </section>
      )}

      {/* 5. Exception Reports Jump */}
      <section className="pt-2 border-t border-line">
        <button
          type="button"
          onClick={onOpenExceptionReports}
          className="w-full px-3 py-2 rounded-md border border-warning/40 bg-[var(--warning-soft)] text-warning font-semibold flex items-center justify-between hover:opacity-90 transition"
        >
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Exception Reports</span>
          </span>
          <span>Open →</span>
        </button>
      </section>
    </aside>
  );
};
