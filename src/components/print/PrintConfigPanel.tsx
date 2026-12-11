import React, { useRef, useState } from 'react';
import { Check, RotateCcw, Save, SlidersHorizontal, X } from 'lucide-react';
import { ConfigureToggleRow } from '../features/ConfigurePrintingSection';
import { OptionRow } from '../reports/ReportF12OptionRow';
import { useConfigKeyNavigation } from '../../hooks/useConfigKeyNavigation';
import type { PluginSettings } from '../../types';
import {
  getPresetOptions,
  PRESET_LABELS,
  resetInvoicePrintPrefs,
  saveInvoicePrintPrefs,
  type InvoicePrintOptions,
  type InvoicePrintPreset
} from './invoiceOutputConfig';
import {
  TEMPLATE_STYLE_LABELS,
  TEMPLATE_STYLE_ORDER,
  type InvoiceTemplateStyle
} from './invoiceTemplateStyles';

interface PrintConfigPanelProps {
  options: InvoicePrintOptions;
  isStockDocument: boolean;
  pluginSettings?: Partial<PluginSettings> | null;
  onChange: (next: InvoicePrintOptions) => void;
  onClose: () => void;
}

const PRESET_ORDER: InvoicePrintPreset[] = ['clean_retail', 'standard_gst', 'detailed_statutory'];

export const PrintConfigPanel: React.FC<PrintConfigPanelProps> = ({
  options,
  isStockDocument,
  pluginSettings,
  onChange,
  onClose
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSaveDefault = async () => {
    await saveInvoicePrintPrefs(options);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleResetStandard = async () => {
    const standard = await resetInvoicePrintPrefs(pluginSettings);
    onChange(standard);
    setSavedNotice(false);
  };

  const { handleKeyDown } = useConfigKeyNavigation({
    containerRef: panelRef,
    enabled: true,
    autoFocusFirst: true,
    onConfirm: onClose
  });

  const handlePanelKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      e.nativeEvent?.stopImmediatePropagation?.();
      onClose();
      return;
    }
    handleKeyDown(e);
  };

  const applyPreset = (preset: InvoicePrintPreset) => {
    onChange(getPresetOptions(preset, pluginSettings));
  };

  const toggleField = (key: keyof Omit<InvoicePrintOptions, 'preset'>) => {
    onChange({
      ...options,
      [key]: !options[key]
    });
  };

  return (
    <div
      ref={panelRef}
      data-testid="print-config-panel"
      onKeyDown={handlePanelKeyDown}
      className="bg-surface-subtle border-b border-line px-4 py-3 space-y-2.5 shrink-0 print:hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-accent">
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Customize Output (F12)</span>
          <span className="font-normal text-fg-muted">
            · Use ↑↓ to move, ←→ or Space to toggle, Esc to close
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-accent-soft text-accent text-xs font-semibold">
              <Check className="w-3 h-3" />
              <span>Saved as Default</span>
            </span>
          )}
          <button
            type="button"
            data-config-action="true"
            onClick={handleSaveDefault}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-accent text-accent-fg hover:opacity-95 text-xs font-semibold"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save as Default</span>
          </button>
          <button
            type="button"
            data-config-action="true"
            onClick={handleResetStandard}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface border border-line hover:border-accent text-xs font-semibold text-fg"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to Standard</span>
          </button>
          <button
            type="button"
            data-config-action="true"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface border border-line hover:border-accent text-xs font-semibold text-fg"
          >
            <X className="w-3.5 h-3.5" />
            <span>Done (Esc)</span>
          </button>
        </div>
      </div>

      <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
        <OptionRow<InvoicePrintPreset>
          label="Quick Print Style Preset"
          hint="Clean Retail hides GST/HSN/ship-to clutter; Detailed shows every statutory box"
          value={options.preset}
          options={PRESET_ORDER.map((value) => ({ value, label: PRESET_LABELS[value] }))}
          onChange={applyPreset}
        />

        <OptionRow<InvoiceTemplateStyle>
          label="Invoice Template"
          hint="Choose Classic GST, Modern Executive, or Compact Retail layout"
          value={options.templateStyle || 'classic_gst'}
          options={TEMPLATE_STYLE_ORDER.map((value) => ({ value, label: TEMPLATE_STYLE_LABELS[value] }))}
          onChange={(templateStyle) => onChange({ ...options, templateStyle })}
        />

        {isStockDocument && (
          <>
            <ConfigureToggleRow
              label="Show Consignee (Ship To) Block"
              description="Print a separate Ship To box above Buyer (Bill To)"
              checked={options.showConsignee}
              onToggle={() => toggleField('showConsignee')}
            />
            <ConfigureToggleRow
              label="Show Empty Dispatch Boxes (-)"
              description="When No, empty Delivery Note / Order No. / Dispatch boxes are hidden automatically"
              checked={options.showEmptyDispatchBoxes}
              onToggle={() => toggleField('showEmptyDispatchBoxes')}
            />
            <ConfigureToggleRow
              label="Show HSN & Per-Item Tax % Columns"
              description="Turn No for a clean retail bill (Item, Qty, Rate, Amount, Total)"
              checked={options.showTaxRateColumns}
              onToggle={() => toggleField('showTaxRateColumns')}
            />
            <ConfigureToggleRow
              label="Show HSN / SAC Tax Summary Table"
              description="Print GST slab breakup table and Tax Amount in Words below items"
              checked={options.showHsnSummary}
              onToggle={() => toggleField('showHsnSummary')}
            />
          </>
        )}

        <ConfigureToggleRow
          label="Show Bank Details & UPI QR Code"
          description="Print NEFT/RTGS bank account details and scannable UPI QR on invoice footer"
          checked={options.showBankAndQr}
          onToggle={() => toggleField('showBankAndQr')}
        />

        <ConfigureToggleRow
          label="Show Customer Previous Balance"
          description="Print Opening / Previous Dues + Current Bill = Net Receivable below totals"
          checked={options.showPreviousBalance}
          onToggle={() => toggleField('showPreviousBalance')}
        />

        <ConfigureToggleRow
          label="Show Declaration & Authorised Signatory"
          description="Print statutory declaration note and company signature box at the bottom"
          checked={options.showDeclarationAndSignatory}
          onToggle={() => toggleField('showDeclarationAndSignatory')}
        />
      </div>
    </div>
  );
};
