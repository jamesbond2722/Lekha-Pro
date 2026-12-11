import React from 'react';
import { Printer, FileText } from 'lucide-react';
import { saveInvoicePrintPrefs } from '../print/invoiceOutputConfig';
import type { PluginSettings } from '../../types';
import { OptionRow } from '../reports/ReportF12OptionRow';
import { useTranslation } from '../../i18n/LanguageContext';

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}

export const ConfigureToggleRow: React.FC<ToggleRowProps> = ({ label, description, checked, onToggle }) => {
  const { tr } = useTranslation();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className="w-full text-left px-3 py-2.5 rounded-lg border border-line bg-surface hover:border-accent focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent focus:bg-accent-soft/20 transition flex items-center justify-between gap-4"
    >
      <div className="min-w-0">
        <div className="text-xs font-bold text-fg">{tr(label)}</div>
        <div className="text-xs text-fg-muted mt-0.5">{tr(description)}</div>
      </div>
      <span
        className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded border shrink-0 ${
          checked ? 'bg-accent text-accent-fg border-accent' : 'bg-app text-fg-muted border-line'
        }`}
      >
        {tr(checked ? 'Yes' : 'No')}
      </span>
    </button>
  );
};

interface ConfigurePrintingSectionProps {
  pluginSettings: PluginSettings;
  onUpdate: (patch: Partial<PluginSettings>, toast: string) => void;
  onToggle: (key: keyof PluginSettings, label: string) => void;
}

export const ConfigurePrintingSection: React.FC<ConfigurePrintingSectionProps> = ({
  pluginSettings,
  onUpdate,
  onToggle
}) => {
  const { tr } = useTranslation();
  const paperWidth: '80mm' | '58mm' = pluginSettings.thermalPaperWidth === '58mm' ? '58mm' : '80mm';

  return (
    <>
      <section className="space-y-1.5">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-subtle border-l-4 border-accent text-xs font-bold uppercase tracking-wider text-accent">
          <Printer className="w-3.5 h-3.5" />
          <span>{tr('Printing & Invoice Options')}</span>
        </div>

        <div className="space-y-1.5">
          <OptionRow<'80mm' | '58mm'>
            label="Thermal POS Paper Width"
            hint="Width used when printing counter POS receipts"
            value={paperWidth}
            options={[
              { value: '80mm', label: '80mm' },
              { value: '58mm', label: '58mm' }
            ]}
            onChange={(w) => onUpdate({ thermalPaperWidth: w }, `Thermal width set to ${w}`)}
          />

          <ConfigureToggleRow
            label="Show Bank Details on Sales Invoice"
            description="Print company NEFT / RTGS bank account details on A4 Tax Invoices"
            checked={pluginSettings.showBankOnInvoice !== false}
            onToggle={() => onToggle('showBankOnInvoice', 'Bank details on invoice')}
          />

          <OptionRow<'WARN' | 'BLOCK'>
            label="Missing IRN on Mandatory e-Invoice"
            hint="Warn before printing or block final printing/PDF when IRN is not yet generated"
            value={((pluginSettings as any).irnMissingPrintMode === 'BLOCK' ? 'BLOCK' : 'WARN') as 'WARN' | 'BLOCK'}
            options={[
              { value: 'WARN', label: 'Warn (Allow Print)' },
              { value: 'BLOCK', label: 'Block Print / PDF' }
            ]}
            onChange={(mode) => {
              onUpdate({ ...(pluginSettings as any), irnMissingPrintMode: mode }, `Missing IRN print mode set to ${mode}`);
              void saveInvoicePrintPrefs({
                preset: 'standard_gst',
                templateStyle: 'classic_gst',
                pageSize: 'a4_standard',
                showConsignee: true,
                showEmptyDispatchBoxes: false,
                showHsnSummary: true,
                showTaxRateColumns: true,
                showBankAndQr: pluginSettings.showBankOnInvoice !== false,
                showPreviousBalance: false,
                showDeclarationAndSignatory: true,
                irnMissingPrintMode: mode
              });
            }}
          />

          <ConfigureToggleRow
            label="Thermal POS Receipt Option"
            description="Allow compact 58mm/80mm POS receipt printing on Sales bills"
            checked={pluginSettings.thermalReceipt}
            onToggle={() => onToggle('thermalReceipt', 'Thermal POS receipt option')}
          />

          <ConfigureToggleRow
            label="WhatsApp Invoice Share"
            description="Show WhatsApp & Email share buttons on Tax Invoice preview"
            checked={pluginSettings.whatsappShare}
            onToggle={() => onToggle('whatsappShare', 'WhatsApp share')}
          />

          <div className="px-3 py-2.5 rounded-lg border border-line bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold text-fg">{tr('Company UPI ID (VPA)')}</div>
              <div className="text-xs text-fg-muted mt-0.5">
                {tr('Used to print a dynamic exact-amount UPI QR code on Sales invoices (e.g. shop@okaxis)')}
              </div>
            </div>
            <input
              type="text"
              aria-label="Company UPI ID (VPA)"
              value={pluginSettings.companyUpiId || ''}
              onChange={(e) => onUpdate({ companyUpiId: e.target.value }, 'Company UPI ID updated')}
              placeholder="business@okaxis"
              className="w-full sm:w-56 bg-app border border-line focus:border-accent rounded px-2.5 py-1.5 text-xs font-mono text-fg focus:outline-none"
            />
          </div>
        </div>
      </section>

      <section className="space-y-1.5">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-subtle border-l-4 border-accent text-xs font-bold uppercase tracking-wider text-accent">
          <FileText className="w-3.5 h-3.5" />
          <span>{tr('Additional Voucher Columns')}</span>
        </div>

        <div className="space-y-1.5">
          <ConfigureToggleRow
            label="GST & HSN Tax Breakup"
            description="Show HSN, CGST/SGST/IGST columns in Sales & Purchase entries"
            checked={pluginSettings.showGstBreakup !== false}
            onToggle={() => onToggle('showGstBreakup', 'GST & HSN breakup')}
          />

          <ConfigureToggleRow
            label="Weight & Dimension Columns"
            description="Enable gross/net weight and packing dimension fields on items"
            checked={pluginSettings.customWeightDimensions}
            onToggle={() => onToggle('customWeightDimensions', 'Weight & dimension columns')}
          />

          <ConfigureToggleRow
            label="E-Way Bill Details on Invoice"
            description="Show transporter, vehicle number & distance fields on invoices"
            checked={pluginSettings.eWayBillFields}
            onToggle={() => onToggle('eWayBillFields', 'E-Way Bill fields')}
          />

          <ConfigureToggleRow
            label="Multi-Currency Support"
            description="Show foreign currency & exchange rate fields on vouchers"
            checked={pluginSettings.multiCurrency}
            onToggle={() => onToggle('multiCurrency', 'Multi-currency support')}
          />
        </div>
      </section>
    </>
  );
};
