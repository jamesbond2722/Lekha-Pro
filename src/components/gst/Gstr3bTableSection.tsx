import React from 'react';
import { formatPaise } from '../../utils/formatters';
import { Download } from 'lucide-react';

export interface Gstr3bData {
  outwardTaxablePaise: number;
  outwardCgstPaise: number;
  outwardSgstPaise: number;
  outwardIgstPaise: number;
  itcAvailableCgstPaise: number;
  itcAvailableSgstPaise: number;
  itcAvailableIgstPaise: number;
}

interface Gstr3bTableSectionProps {
  data: Gstr3bData;
  onExportJson: () => void;
}

export const Gstr3bTableSection: React.FC<Gstr3bTableSectionProps> = ({ data, onExportJson }) => {
  const netCgstPayable = Math.max(0, data.outwardCgstPaise - data.itcAvailableCgstPaise);
  const netSgstPayable = Math.max(0, data.outwardSgstPaise - data.itcAvailableSgstPaise);
  const netIgstPayable = Math.max(0, data.outwardIgstPaise - data.itcAvailableIgstPaise);
  const totalTaxPayableInCash = netCgstPayable + netSgstPayable + netIgstPayable;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex justify-between items-center bg-[#13304F] p-3 rounded border border-[#234E70]">
        <div>
          <h3 className="text-sm font-bold text-amber-300 font-mono uppercase">
            GSTR-3B: Monthly Summary Return
          </h3>
          <p className="text-xs text-slate-300">
            Self-assessed summary of outward supplies, input tax credit and tax payable
          </p>
        </div>
        <button
          type="button"
          onClick={onExportJson}
          className="flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs transition shadow"
        >
          <Download className="w-4 h-4" />
          <span>Export GSTR-3B JSON</span>
        </button>
      </div>

      {/* Table 3.1 Outward Supplies */}
      <div className="bg-[#102A45] border border-[#234E70] rounded overflow-hidden shadow">
        <div className="bg-[#173B60] px-4 py-2 border-b border-[#234E70]">
          <span className="text-xs font-bold text-slate-100 font-mono">
            3.1 Details of Outward Supplies and inward supplies liable to reverse charge
          </span>
        </div>
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-[#0C2238] text-slate-300 font-mono border-b border-[#234E70]">
            <tr>
              <th className="p-2.5 border-r border-[#234E70]">Nature of Supplies</th>
              <th className="p-2.5 border-r border-[#234E70] text-right">Total Taxable Value</th>
              <th className="p-2.5 border-r border-[#234E70] text-right">Integrated Tax (IGST)</th>
              <th className="p-2.5 border-r border-[#234E70] text-right">Central Tax (CGST)</th>
              <th className="p-2.5 text-right">State/UT Tax (SGST)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1D4064] text-slate-200">
            <tr className="hover:bg-[#16385B] transition">
              <td className="p-2.5 border-r border-[#1D4064] font-semibold">
                (a) Outward taxable supplies (other than zero rated, nil rated and exempted)
              </td>
              <td className="p-2.5 border-r border-[#1D4064] text-right font-num font-bold text-white">
                {formatPaise(data.outwardTaxablePaise)}
              </td>
              <td className="p-2.5 border-r border-[#1D4064] text-right font-num text-emerald-400">
                {formatPaise(data.outwardIgstPaise)}
              </td>
              <td className="p-2.5 border-r border-[#1D4064] text-right font-num text-emerald-400">
                {formatPaise(data.outwardCgstPaise)}
              </td>
              <td className="p-2.5 text-right font-num text-emerald-400">
                {formatPaise(data.outwardSgstPaise)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Table 4 Eligible ITC */}
      <div className="bg-[#102A45] border border-[#234E70] rounded overflow-hidden shadow">
        <div className="bg-[#173B60] px-4 py-2 border-b border-[#234E70]">
          <span className="text-xs font-bold text-slate-100 font-mono">
            4. Eligible ITC (Input Tax Credit Available)
          </span>
        </div>
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-[#0C2238] text-slate-300 font-mono border-b border-[#234E70]">
            <tr>
              <th className="p-2.5 border-r border-[#234E70]">Details</th>
              <th className="p-2.5 border-r border-[#234E70] text-right">Integrated Tax (IGST)</th>
              <th className="p-2.5 border-r border-[#234E70] text-right">Central Tax (CGST)</th>
              <th className="p-2.5 text-right">State/UT Tax (SGST)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1D4064] text-slate-200">
            <tr className="hover:bg-[#16385B] transition">
              <td className="p-2.5 border-r border-[#1D4064] font-semibold">
                (A)(5) All other ITC (Purchases from Registered Suppliers)
              </td>
              <td className="p-2.5 border-r border-[#1D4064] text-right font-num font-bold text-emerald-400">
                {formatPaise(data.itcAvailableIgstPaise)}
              </td>
              <td className="p-2.5 border-r border-[#1D4064] text-right font-num font-bold text-emerald-400">
                {formatPaise(data.itcAvailableCgstPaise)}
              </td>
              <td className="p-2.5 text-right font-num font-bold text-emerald-400">
                {formatPaise(data.itcAvailableSgstPaise)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Net Tax Payable in Cash */}
      <div className="bg-[#143A5E] border border-amber-500/50 rounded p-4 shadow flex justify-between items-center">
        <div>
          <div className="text-xs font-mono font-bold text-amber-300 uppercase">
            Net Tax Liability (Payable in Cash through Electronic Cash Ledger)
          </div>
          <div className="text-xs text-slate-300 mt-0.5">
            After automatic set-off of available Input Tax Credit (ITC)
          </div>
        </div>
        <div className="text-right">
          <div className="text-lg font-bold font-num text-amber-300">
            {formatPaise(totalTaxPayableInCash)}
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            CGST: {formatPaise(netCgstPayable)} • SGST: {formatPaise(netSgstPayable)} • IGST: {formatPaise(netIgstPayable)}
          </div>
        </div>
      </div>
    </div>
  );
};
