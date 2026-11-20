import React from 'react';
import { IcaiReportLine } from '../../../electron/engine/reports/icaiReports';
import { formatPaise } from '../../utils/formatters';

interface Props {
  lines: IcaiReportLine[];
}

export const IcaiVerticalProfitAndLoss: React.FC<Props> = ({ lines }) => {
  return (
    <div className="bg-[#10243C] border border-[#23456C] rounded-lg overflow-hidden shadow-sm">
      <div className="bg-[#183556] px-4 py-2.5 border-b border-[#23456C] flex items-center justify-between">
        <span className="text-xs font-bold uppercase font-mono text-white">
          ICAI Non-Corporate Guidance Note Format (Statement of Profit & Loss)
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
              const isSubItem = Boolean(line.parentLineCode);
              const isGrandTotal = line.isTotal;

              return (
                <tr
                  key={line.lineCode}
                  className={`transition ${
                    isGrandTotal
                      ? 'bg-[#0E1F33] font-bold text-amber-300 border-t-2 border-[#F7B500]'
                      : line.isHeader
                      ? 'bg-[#142C48] font-bold text-white'
                      : 'text-slate-300 hover:bg-[#153254]'
                  }`}
                >
                  <td className={`py-2 px-4 ${isSubItem ? 'pl-8' : ''}`}>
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
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
