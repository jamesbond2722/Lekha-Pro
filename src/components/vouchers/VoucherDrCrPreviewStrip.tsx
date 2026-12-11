import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Scale } from 'lucide-react';
import type { Ledger, VoucherEntry, VoucherType } from '../../types';
import { formatPaise } from '../../utils/formatters';

interface VoucherDrCrPreviewStripProps {
  voucherType: VoucherType;
  entries: VoucherEntry[];
  ledgers: Ledger[];
}

const OUTPUT_TAX_TYPES = new Set<VoucherType>([
  'Sales',
  'Credit Note',
  'Sales Order',
  'Delivery Note',
  'Quotation',
  'Proforma Invoice'
]);

function getGstTag(ledgerName: string, isOutput: boolean): { text: string; tone: string } | null {
  if (!/cgst|sgst|utgst|igst|gst/i.test(ledgerName)) return null;
  if (/input/i.test(ledgerName) || (!isOutput && !/output/i.test(ledgerName))) {
    return { text: 'ITC Credit (Asset)', tone: 'bg-accent-soft text-accent border-accent/30' };
  }
  return { text: 'GST Payable (Liability)', tone: 'bg-warning/10 text-warning border-warning/30' };
}

/**
 * Collapsible Dr/Cr accounting breakdown for GST stock vouchers so accountants can
 * verify Party, Revenue/Purchase, Output/Input GST, and Round-Off postings at a glance.
 */
export const VoucherDrCrPreviewStrip: React.FC<VoucherDrCrPreviewStripProps> = ({
  voucherType,
  entries,
  ledgers
}) => {
  const [expanded, setExpanded] = useState(false);
  if (!entries || entries.length === 0) return null;

  const isOutput = OUTPUT_TAX_TYPES.has(voucherType);
  const totalDr = entries.filter((e) => e.type === 'Dr').reduce((s, e) => s + (e.amountPaise || 0), 0);
  const totalCr = entries.filter((e) => e.type === 'Cr').reduce((s, e) => s + (e.amountPaise || 0), 0);

  return (
    <div className="bg-surface rounded-xl border border-line px-4 py-2 shadow-sm text-xs">
      <button
        type="button"
        tabIndex={-1}
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between gap-2 text-left"
      >
        <span className="inline-flex items-center gap-1.5 font-semibold text-fg-secondary">
          {expanded ? <ChevronDown className="w-3.5 h-3.5 text-accent" /> : <ChevronRight className="w-3.5 h-3.5 text-fg-muted" />}
          <Scale className="w-3.5 h-3.5 text-accent" />
          <span>Accounting Entries (Dr / Cr Preview)</span>
          <span className="text-[11px] font-mono text-fg-muted">({entries.length} lines)</span>
        </span>
        <span className="font-mono text-[11px] text-success font-semibold tabular-nums">
          Dr {formatPaise(totalDr)} = Cr {formatPaise(totalCr)}
        </span>
      </button>

      {expanded && (
        <div className="mt-2 pt-2 border-t border-line overflow-x-auto">
          <table className="w-full text-xs border-collapse tabular-nums">
            <thead>
              <tr className="text-[11px] text-fg-muted border-b border-line">
                <th className="py-1 px-2 text-left w-14">Dr/Cr</th>
                <th className="py-1 px-2 text-left">Ledger Account</th>
                <th className="py-1 px-2 text-right w-28">Debit (₹)</th>
                <th className="py-1 px-2 text-right w-28">Credit (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {entries.map((entry) => {
                const led = ledgers.find((l) => l.id === entry.ledgerId);
                const name = entry.ledgerName || led?.name || 'Unselected Ledger';
                const gstTag = led?.isTaxLedger || /cgst|sgst|utgst|igst/i.test(name) ? getGstTag(name, isOutput) : null;
                return (
                  <tr key={entry.id}>
                    <td className={`py-1 px-2 font-mono font-bold ${entry.type === 'Dr' ? 'text-fg' : 'text-accent'}`}>
                      {entry.type}
                    </td>
                    <td className="py-1 px-2 text-fg">
                      <span>{name}</span>
                      {gstTag && (
                        <span className={`ml-2 text-[10px] px-1.5 py-0.5 rounded border font-mono ${gstTag.tone}`}>
                          {gstTag.text}
                        </span>
                      )}
                    </td>
                    <td className="py-1 px-2 text-right font-mono">
                      {entry.type === 'Dr' ? formatPaise(entry.amountPaise, false) : ''}
                    </td>
                    <td className="py-1 px-2 text-right font-mono">
                      {entry.type === 'Cr' ? formatPaise(entry.amountPaise, false) : ''}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
