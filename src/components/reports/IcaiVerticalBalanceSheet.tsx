import React from 'react';
import { IcaiReportLine } from '../../../electron/engine/reports/icaiReports';
import { formatPaise } from '../../utils/formatters';
import { ChevronRight, ChevronDown } from 'lucide-react';

interface Props {
  lines: IcaiReportLine[];
  expandedLines: Set<string>;
  toggleExpand: (lineCode: string) => void;
  onDrillDown?: (name: string) => void;
}

export const IcaiVerticalBalanceSheet: React.FC<Props> = ({
  lines,
  expandedLines,
  toggleExpand,
  onDrillDown
}) => {
  return (
    <div className="bg-[#10243C] border border-[#23456C] rounded-lg overflow-hidden shadow-sm">
      <div className="bg-[#183556] px-4 py-2.5 border-b border-[#23456C] flex items-center justify-between">
        <span className="text-xs font-bold uppercase font-mono text-white">
          ICAI Non-Corporate Guidance Note Format (Vertical Presentation)
        </span>
        <span className="text-xs font-mono text-amber-300">Amounts in INR (₹)</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#0B1A2C] text-slate-300 font-mono uppercase text-[11px] border-b border-[#23456C]">
            <tr>
              <th className="py-2.5 px-4 w-3/5">Particulars</th>
              <th className="py-2.5 px-3 w-16 text-center">Note No.</th>
              <th className="py-2.5 px-4 text-right">Current Period</th>
              <th className="py-2.5 px-4 text-right">Previous Period</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1C3E60]/60">
            {lines.map((line) => {
              const hasLedgers = (line.ledgers && line.ledgers.length > 0);
              const isExpanded = expandedLines.has(line.lineCode);
              const isSubItem = Boolean(line.parentLineCode);
              const isGrandTotal = line.isTotal;

              return (
                <React.Fragment key={line.lineCode}>
                  <tr
                    onClick={() => hasLedgers && toggleExpand(line.lineCode)}
                    className={`transition ${
                      isGrandTotal
                        ? 'bg-[#0E1F33] font-bold text-amber-300 border-t-2 border-[#F7B500]'
                        : line.isHeader
                        ? 'bg-[#142C48] font-bold text-white'
                        : hasLedgers
                        ? 'hover:bg-[#153254] cursor-pointer text-slate-200'
                        : 'text-slate-300'
                    }`}
                  >
                    <td className={`py-2 px-4 flex items-center space-x-1.5 ${isSubItem ? 'pl-8' : ''}`}>
                      {hasLedgers && (
                        <span className="text-slate-400">
                          {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        </span>
                      )}
                      <span className={line.isHeader || isGrandTotal ? 'font-bold' : ''}>{line.label}</span>
                    </td>
                    <td className="py-2 px-3 text-center font-mono text-slate-400">{line.noteNo || '—'}</td>
                    <td className={`py-2 px-4 text-right font-mono ${isGrandTotal ? 'text-amber-300 text-sm' : ''}`}>
                      {line.currentAmountPaise < 0
                        ? `(${formatPaise(Math.abs(line.currentAmountPaise))})`
                        : formatPaise(line.currentAmountPaise)}
                    </td>
                    <td className="py-2 px-4 text-right font-mono text-slate-500">
                      {line.previousAmountPaise > 0 ? formatPaise(line.previousAmountPaise) : '—'}
                    </td>
                  </tr>

                  {/* Drill-down rows for mapped ledgers */}
                  {isExpanded && line.ledgers && line.ledgers.map((l, lIdx) => (
                    <tr
                      key={lIdx}
                      onClick={() => onDrillDown && onDrillDown(l.name)}
                      className="bg-[#0B1A2C]/80 hover:bg-[#16365C] cursor-pointer text-[11px] text-slate-300"
                    >
                      <td className="py-1.5 px-4 pl-14 flex items-center justify-between text-slate-400">
                        <span>• {l.name}</span>
                        {l.isOppositeBalance && (
                          <span className="text-[10px] text-amber-400 font-mono bg-amber-950/50 px-1 rounded">
                            Opposite Balance
                          </span>
                        )}
                      </td>
                      <td className="py-1.5 px-3 text-center text-slate-600">—</td>
                      <td className="py-1.5 px-4 text-right font-mono text-slate-300">
                        {formatPaise(l.amountPaise)}
                      </td>
                      <td className="py-1.5 px-4 text-right text-slate-600 font-mono">—</td>
                    </tr>
                  ))}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
