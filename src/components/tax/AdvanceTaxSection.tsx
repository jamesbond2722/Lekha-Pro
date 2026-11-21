import React, { useState } from 'react';
import { formatPaise } from '../../utils/formatters';
import { Calculator, Calendar, Percent } from 'lucide-react';

interface AdvanceTaxSectionProps {
  estimatedProfitPaise: number;
}

export const AdvanceTaxSection: React.FC<AdvanceTaxSectionProps> = ({ estimatedProfitPaise }) => {
  const [taxRatePercent, setTaxRatePercent] = useState<number>(25); // default corporate/firm rate 25% or 30%
  const [cessPercent] = useState<number>(4); // Health & Education cess 4%

  const baseTaxPaise = Math.round((estimatedProfitPaise * taxRatePercent) / 100);
  const cessPaise = Math.round((baseTaxPaise * cessPercent) / 100);
  const totalTaxLiabilityPaise = baseTaxPaise + cessPaise;

  const instalments = [
    { label: '1st Instalment (15%)', dueDate: '15-Jun-2026', percent: 15, paise: Math.round((totalTaxLiabilityPaise * 15) / 100) },
    { label: '2nd Instalment (45% cumulative)', dueDate: '15-Sep-2026', percent: 30, paise: Math.round((totalTaxLiabilityPaise * 30) / 100) },
    { label: '3rd Instalment (75% cumulative)', dueDate: '15-Dec-2026', percent: 30, paise: Math.round((totalTaxLiabilityPaise * 30) / 100) },
    { label: '4th Instalment (100% cumulative)', dueDate: '15-Mar-2027', percent: 25, paise: Math.round((totalTaxLiabilityPaise * 25) / 100) },
  ];

  const depreciationBlocks = [
    { block: 'Buildings (Residential)', rate: 5, openingPaise: 0, additionsPaise: 0, depPaise: 0 },
    { block: 'Buildings (Factory/Commercial)', rate: 10, openingPaise: 250000000, additionsPaise: 0, depPaise: 25000000 },
    { block: 'Plant & Machinery (General)', rate: 15, openingPaise: 150000000, additionsPaise: 0, depPaise: 22500000 },
    { block: 'Computers & Software', rate: 40, openingPaise: 50000000, additionsPaise: 0, depPaise: 20000000 },
    { block: 'Furniture & Fixtures', rate: 10, openingPaise: 30000000, additionsPaise: 0, depPaise: 3000000 },
  ];

  return (
    <div className="space-y-4">
      {/* Advance Tax Estimator Card */}
      <div className="bg-[#102A45] border border-[#234E70] rounded p-4 shadow">
        <div className="flex justify-between items-center border-b border-[#234E70] pb-2 mb-3">
          <div className="flex items-center space-x-2">
            <Calculator className="w-5 h-5 text-amber-400" />
            <h4 className="text-xs font-bold text-slate-100 font-mono uppercase">
              Advance Tax Estimator & Payment Schedule (Sec 208 - 211)
            </h4>
          </div>
          <div className="flex items-center space-x-2 text-xs">
            <span className="text-slate-400">Assumed Tax Rate:</span>
            <select
              value={taxRatePercent}
              onChange={(e) => setTaxRatePercent(parseInt(e.target.value))}
              className="bg-[#0B1E32] border border-[#2A5580] text-amber-300 font-mono px-2 py-0.5 rounded"
            >
              <option value={22}>22% (Sec 115BAA New Regime)</option>
              <option value={25}>25% (Base Corporate Rate)</option>
              <option value={30}>30% (Firm / Standard Rate)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs mb-4">
          <div className="bg-[#0C2238] p-2.5 rounded border border-[#1D4064]">
            <span className="text-slate-400">Estimated Annual PBT:</span>
            <div className="text-base font-bold font-num text-white mt-1">{formatPaise(estimatedProfitPaise)}</div>
          </div>
          <div className="bg-[#0C2238] p-2.5 rounded border border-[#1D4064]">
            <span className="text-slate-400">Base Tax ({taxRatePercent}%):</span>
            <div className="text-base font-bold font-num text-slate-200 mt-1">{formatPaise(baseTaxPaise)}</div>
          </div>
          <div className="bg-[#0C2238] p-2.5 rounded border border-[#1D4064]">
            <span className="text-slate-400">Health & Edu Cess (4%):</span>
            <div className="text-base font-bold font-num text-slate-200 mt-1">{formatPaise(cessPaise)}</div>
          </div>
          <div className="bg-[#143A5E] p-2.5 rounded border border-amber-500/50">
            <span className="text-amber-300 font-bold font-mono">Total Estimated Tax:</span>
            <div className="text-base font-bold font-num text-amber-300 mt-1">{formatPaise(totalTaxLiabilityPaise)}</div>
          </div>
        </div>

        {/* Schedule Table */}
        <div className="bg-[#0C2238] rounded border border-[#1D4064] overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#081829] text-slate-400 font-mono border-b border-[#1D4064]">
              <tr>
                <th className="p-2 border-r border-[#1D4064]">Instalment</th>
                <th className="p-2 border-r border-[#1D4064]">Statutory Due Date</th>
                <th className="p-2 border-r border-[#1D4064] text-center">Share</th>
                <th className="p-2 text-right">Amount Payable (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D4064] text-slate-300 font-mono">
              {instalments.map((inst, i) => (
                <tr key={i} className="hover:bg-[#122A42]">
                  <td className="p-2 border-r border-[#1D4064] font-semibold text-slate-200">{inst.label}</td>
                  <td className="p-2 border-r border-[#1D4064] text-amber-300 font-bold">{inst.dueDate}</td>
                  <td className="p-2 border-r border-[#1D4064] text-center">{inst.percent}%</td>
                  <td className="p-2 text-right font-num font-bold text-emerald-400">{formatPaise(inst.paise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Income Tax Depreciation Block (Sec 32) */}
      <div className="bg-[#102A45] border border-[#234E70] rounded p-4 shadow">
        <div className="flex items-center space-x-2 border-b border-[#234E70] pb-2 mb-3">
          <Percent className="w-5 h-5 text-emerald-400" />
          <h4 className="text-xs font-bold text-slate-100 font-mono uppercase">
            Income Tax Act Depreciation Schedule (WDV Method - Sec 32)
          </h4>
        </div>
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-[#0C2238] text-slate-300 font-mono border-b border-[#234E70]">
            <tr>
              <th className="p-2 border-r border-[#234E70]">Asset Block</th>
              <th className="p-2 border-r border-[#234E70] text-center">IT Rate</th>
              <th className="p-2 border-r border-[#234E70] text-right">Opening WDV</th>
              <th className="p-2 border-r border-[#234E70] text-right">Depreciation</th>
              <th className="p-2 text-right">Closing WDV</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1D4064] text-slate-200">
            {depreciationBlocks.map((b, i) => (
              <tr key={i} className="hover:bg-[#16385B] transition">
                <td className="p-2 border-r border-[#1D4064] font-semibold">{b.block}</td>
                <td className="p-2 border-r border-[#1D4064] text-center font-mono text-amber-300">{b.rate}%</td>
                <td className="p-2 border-r border-[#1D4064] text-right font-num">{formatPaise(b.openingPaise)}</td>
                <td className="p-2 border-r border-[#1D4064] text-right font-num text-rose-300">{formatPaise(b.depPaise)}</td>
                <td className="p-2 text-right font-num font-bold text-white">{formatPaise(b.openingPaise - b.depPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
