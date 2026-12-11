import React from 'react';
import { History, Printer, Scale, Share2, ToggleLeft, ToggleRight, Truck } from 'lucide-react';
import { Button } from '../ui/Button';

interface PluginAddonsTabProps {
  pluginSettings: Record<string, any>;
  onToggleSetting: (key: string) => void;
  onUpdateSettings: (patch: Record<string, any>) => void;
  onOpenEditLog: () => void;
}

/**
 * Extracted from PluginsView.tsx (F8.1) to keep PluginsView strictly < 300 lines.
 * Renders built-in LekhaPro modular features and links activity logs cleanly to
 * the Audit Trail (Edit Log) rather than duplicating an audit table here (V5).
 */
export const PluginAddonsTab: React.FC<PluginAddonsTabProps> = ({
  pluginSettings,
  onToggleSetting,
  onUpdateSettings,
  onOpenEditLog,
}) => {
  const addons = [
    {
      key: 'thermalReceipt',
      title: 'Thermal POS Receipts',
      tag: 'Retail & Counter Billing',
      desc: 'Prints compact 58mm or 80mm thermal receipts with itemized GST, business header, and UPI QR.',
      icon: Printer,
    },
    {
      key: 'whatsappShare',
      title: 'WhatsApp Invoice & Reminder Share',
      tag: 'Party Communication',
      desc: 'Prepares formatted invoice summaries and overdue payment reminders for one-click sharing.',
      icon: Share2,
    },
    {
      key: 'customWeightDimensions',
      title: 'Weight & Dimension Billing Columns',
      tag: 'Manufacturing & Logistics',
      desc: 'Adds Gross/Net Weight (Kg) and packing dimensions on invoice lines for metals, grains, and freight.',
      icon: Scale,
    },
    {
      key: 'eWayBillFields',
      title: 'E-Way Bill & Transporter Details',
      tag: 'GST Logistics',
      desc: 'Captures Transporter ID, Vehicle Number, Distance (Km), and E-Way Bill number on outward invoices.',
      icon: Truck,
    },
    {
      key: 'auditTrail',
      title: 'MCA Audit Trail (Edit Log)',
      tag: 'Statutory Compliance',
      desc: 'Maintains a tamper-evident SHA-256 history of every created, altered, or cancelled voucher.',
      icon: History,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {addons.map((item) => {
          const Icon = item.icon;
          const enabled = Boolean(pluginSettings?.[item.key]);
          return (
            <div
              key={item.key}
              className={`p-4 rounded-lg border transition flex flex-col justify-between ${
                enabled ? 'bg-surface border-accent/60' : 'bg-app border-line opacity-80'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="p-2 rounded-md bg-accent-soft text-accent">
                      <Icon className="w-4 h-4" />
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-fg">{item.title}</h3>
                      <span className="text-2xs font-mono text-fg-muted">{item.tag}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Toggle ${item.title}`}
                    onClick={() => onToggleSetting(item.key)}
                    className={enabled ? 'text-accent' : 'text-fg-muted'}
                  >
                    {enabled ? <ToggleRight className="w-7 h-7" /> : <ToggleLeft className="w-7 h-7" />}
                  </button>
                </div>

                <p className="text-xs text-fg-secondary mt-2.5 leading-relaxed">{item.desc}</p>
              </div>

              {item.key === 'thermalReceipt' && enabled && (
                <div className="mt-3 pt-2 border-t border-line flex items-center justify-between text-xs">
                  <span className="text-fg-muted">Paper Width:</span>
                  <div className="flex gap-1">
                    {(['58mm', '80mm'] as const).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => onUpdateSettings({ thermalPaperWidth: w })}
                        className={`px-2 py-0.5 rounded font-mono ${
                          pluginSettings.thermalPaperWidth === w
                            ? 'bg-accent text-accent-fg font-semibold'
                            : 'bg-app text-fg-secondary border border-line'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {item.key === 'auditTrail' && enabled && (
                <div className="mt-3 pt-2 border-t border-line flex justify-end">
                  <Button variant="secondary" size="sm" onClick={onOpenEditLog}>
                    Open Audit Trail →
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
