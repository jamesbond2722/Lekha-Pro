import React, { useState } from 'react';
import { formatPaise, formatQty } from '../../utils/formatters';
import { KeyboardList } from '../common/KeyboardList';

export interface GstHsnItem {
  hsnCode: string;
  description: string;
  qtyMilli: number;
  unitSymbol: string;
  taxablePaise: number;
  gstRatePercent: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
}

interface Props {
  hsnSummary: GstHsnItem[];
  onBack: () => void;
}

export const GstHsnTable: React.FC<Props> = ({ hsnSummary, onBack }) => {
  const [selectedIdx, setSelectedIdx] = useState(0);

  return (
    <div className="bg-surface border border-line rounded-lg overflow-hidden shadow-sm">
      <div className="bg-surface px-4 py-2.5 border-b border-line flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-bold uppercase font-mono text-fg">
          Table 12: HSN-Wise Summary of Outward Supplies (GSTR-1)
        </span>
        <span className="text-[11px] font-mono text-fg-muted hidden md:inline">
          ↑ ↓ Navigate Rows • Esc Back
        </span>
        <span className="text-xs font-mono text-accent">{hsnSummary.length} HSN Codes</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-app border-b border-line text-xs font-mono text-fg-muted uppercase">
              <th className="py-2.5 px-3">HSN Code</th>
              <th className="py-2.5 px-3">Description</th>
              <th className="py-2.5 px-2 text-right">Total Qty</th>
              <th className="py-2.5 px-2 text-center">Unit</th>
              <th className="py-2.5 px-3 text-right">Taxable Value (₹)</th>
              <th className="py-2.5 px-2 text-center">Rate</th>
              <th className="py-2.5 px-2 text-right">CGST (₹)</th>
              <th className="py-2.5 px-2 text-right">SGST (₹)</th>
              <th className="py-2.5 px-2 text-right">IGST (₹)</th>
              <th className="py-2.5 px-3 text-right bg-surface text-accent">Total (₹)</th>
            </tr>
          </thead>
          <KeyboardList
            as="tbody"
            className="divide-y divide-line"
            items={hsnSummary}
            selectedIndex={selectedIdx}
            onSelectIndex={setSelectedIdx}
            getKey={(item, idx) => `${item.hsnCode}_${idx}`}
            getText={(item) => `${item.hsnCode} ${item.description}`}
            onEsc={onBack}
            emptyMessage="No sales recorded for this period yet."
            renderItem={(item, _idx, isSelected) => (
              <tr
                key={`${item.hsnCode}_${_idx}`}
                className={`transition ${
                  isSelected ? 'bg-accent-soft ring-1 ring-inset ring-accent font-semibold' : 'hover:bg-app'
                }`}
              >
                <td className="py-2 px-3 font-mono font-bold text-accent">
                  {isSelected && <span className="mr-1">▶</span>}
                  {item.hsnCode}
                </td>
                <td className="py-2 px-3 font-semibold text-fg">{item.description}</td>
                <td className="py-2 px-2 text-right font-mono text-fg tabular-nums">{formatQty(item.qtyMilli)}</td>
                <td className="py-2 px-2 text-center font-mono text-fg-muted">{item.unitSymbol}</td>
                <td className="py-2 px-3 text-right font-mono text-fg tabular-nums">{formatPaise(item.taxablePaise, false)}</td>
                <td className="py-2 px-2 text-center font-mono text-accent">{item.gstRatePercent}%</td>
                <td className="py-2 px-2 text-right font-mono text-success tabular-nums">{formatPaise(item.cgstPaise, false)}</td>
                <td className="py-2 px-2 text-right font-mono text-success tabular-nums">{formatPaise(item.sgstPaise, false)}</td>
                <td className="py-2 px-2 text-right font-mono text-accent tabular-nums">{formatPaise(item.igstPaise, false)}</td>
                <td className="py-2 px-3 text-right font-mono font-bold text-fg bg-app tabular-nums">{formatPaise(item.totalPaise, false)}</td>
              </tr>
            )}
          />
        </table>
      </div>
    </div>
  );
};
