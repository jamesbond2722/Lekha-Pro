import React, { useState } from 'react';
import { formatPaise } from '../../utils/formatters';
import { formatDualSection, type ResolvedTaxAct } from '../../shared/incomeTaxActMap';
import { Calculator, Percent } from 'lucide-react';
import { IncomeTaxAndPresumptiveCard } from './IncomeTaxAndPresumptiveCard';

export interface DepreciationBlockRow {
  block: string;
  rate: number;
  openingPaise: number;
  additionsPaise: number;
  depPaise: number;
}

interface AdvanceTaxSectionProps {
  estimatedProfitPaise: number;
  depreciationBlocks?: DepreciationBlockRow[];
  fyStartYear?: number;
  fyId?: string;
  actMode?: ResolvedTaxAct;
}

export const AdvanceTaxSection: React.FC<AdvanceTaxSectionProps> = ({
  estimatedProfitPaise,
  depreciationBlocks = [],
  fyStartYear,
  fyId = 'fy_2026_27',
  actMode = 'both'
}) => {
  const startYr = fyStartYear || new Date().getFullYear();
  const fyLabel = `${startYr}-${String(startYr + 1).slice(-2)}`;
  const [taxRatePercent, setTaxRatePercent] = useState<number>(25); // default corporate/firm rate 25% or 30%
  const [cessPercent] = useState<number>(4); // Health & Education cess 4%

  const baseTaxPaise = Math.round((estimatedProfitPaise * taxRatePercent) / 100);
  const cessPaise = Math.round((baseTaxPaise * cessPercent) / 100);
  const totalTaxLiabilityPaise = baseTaxPaise + cessPaise;

  const instalments = [
    { label: '1st Instalment (15%)', dueDate: `15-Jun-${startYr}`, percent: 15, paise: Math.round((totalTaxLiabilityPaise * 15) / 100) },
    { label: '2nd Instalment (45% cumulative)', dueDate: `15-Sep-${startYr}`, percent: 30, paise: Math.round((totalTaxLiabilityPaise * 30) / 100) },
    { label: '3rd Instalment (75% cumulative)', dueDate: `15-Dec-${startYr}`, percent: 30, paise: Math.round((totalTaxLiabilityPaise * 30) / 100) },
    { label: '4th Instalment (100% cumulative)', dueDate: `15-Mar-${startYr + 1}`, percent: 25, paise: Math.round((totalTaxLiabilityPaise * 25) / 100) },
  ];

  return (
    <div className="space-y-4">
      {/* Advance Tax Estimator Card */}
      <div className="bg-surface border border-line rounded p-4 shadow">
        <div className="flex justify-between items-center border-b border-line pb-2 mb-3">
          <div className="flex items-center space-x-2">
            <Calculator className="w-5 h-5 text-accent" />
            <h4 className="text-xs font-bold text-fg font-mono uppercase">
              Advance Tax Estimator & Payment Schedule ({formatDualSection('208-211', actMode)})
            </h4>
          </div>
          <div className="flex items-center space-x-2 text-xs">
            <span className="text-fg-muted">Assumed Tax Rate:</span>
            <select
              value={taxRatePercent}
              onChange={(e) => setTaxRatePercent(parseInt(e.target.value))}
              className="bg-app border border-line text-accent font-mono px-2 py-0.5 rounded"
            >
              <option value={22}>22% (Sec 115BAA New Regime)</option>
              <option value={25}>25% (Base Corporate Rate)</option>
              <option value={30}>30% (Firm / Standard Rate)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs mb-4">
          <div className="bg-app p-2.5 rounded border border-line">
            <span className="text-fg-muted">Estimated Annual PBT:</span>
            <div className="text-base font-bold font-num text-fg mt-1">{formatPaise(estimatedProfitPaise)}</div>
          </div>
          <div className="bg-app p-2.5 rounded border border-line">
            <span className="text-fg-muted">Base Tax ({taxRatePercent}%):</span>
            <div className="text-base font-bold font-num text-fg mt-1">{formatPaise(baseTaxPaise)}</div>
          </div>
          <div className="bg-app p-2.5 rounded border border-line">
            <span className="text-fg-muted">Health & Edu Cess (4%):</span>
            <div className="text-base font-bold font-num text-fg mt-1">{formatPaise(cessPaise)}</div>
          </div>
          <div className="bg-surface p-2.5 rounded border border-accent">
            <span className="text-accent font-bold font-mono">Total Estimated Tax:</span>
            <div className="text-base font-bold font-num text-accent mt-1">{formatPaise(totalTaxLiabilityPaise)}</div>
          </div>
        </div>

        {/* Schedule Table */}
        <div className="bg-app rounded border border-line overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-app text-fg-muted font-mono border-b border-line">
              <tr>
                <th className="p-2 border-r border-line">Instalment</th>
                <th className="p-2 border-r border-line">Statutory Due Date</th>
                <th className="p-2 border-r border-line text-center">Share</th>
                <th className="p-2 text-right">Amount Payable (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-fg-muted font-mono">
              {instalments.map((inst, i) => (
                <tr key={i} className="hover:bg-surface">
                  <td className="p-2 border-r border-line font-semibold text-fg">{inst.label}</td>
                  <td className="p-2 border-r border-line text-accent font-bold">{inst.dueDate}</td>
                  <td className="p-2 border-r border-line text-center">{inst.percent}%</td>
                  <td className="p-2 text-right font-num font-bold text-success">{formatPaise(inst.paise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Income Tax Depreciation Block (Sec 32) */}
      <div className="bg-surface border border-line rounded p-4 shadow">
        <div className="flex items-center space-x-2 border-b border-line pb-2 mb-3">
          <Percent className="w-5 h-5 text-success" />
          <h4 className="text-xs font-bold text-fg font-mono uppercase">
            Income Tax Act Depreciation Schedule (WDV Method - {formatDualSection('32', actMode)})
          </h4>
        </div>
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-app text-fg-muted font-mono border-b border-line">
            <tr>
              <th className="p-2 border-r border-line">Asset Block</th>
              <th className="p-2 border-r border-line text-center">IT Rate</th>
              <th className="p-2 border-r border-line text-right">Opening WDV</th>
              <th className="p-2 border-r border-line text-right">Depreciation</th>
              <th className="p-2 text-right">Closing WDV</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line text-fg">
            {depreciationBlocks.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-fg-muted">
                  Asset block schedule appears once fixed-asset blocks are entered.
                </td>
              </tr>
            ) : (
              depreciationBlocks.map((b, i) => (
                <tr key={i} className="hover:bg-surface transition">
                  <td className="p-2 border-r border-line font-semibold">{b.block}</td>
                  <td className="p-2 border-r border-line text-center font-mono text-accent">{b.rate}%</td>
                  <td className="p-2 border-r border-line text-right font-num">{formatPaise(b.openingPaise)}</td>
                  <td className="p-2 border-r border-line text-right font-num text-danger">{formatPaise(b.depPaise)}</td>
                  <td className="p-2 text-right font-num font-bold text-fg">{formatPaise(b.openingPaise - b.depPaise)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <IncomeTaxAndPresumptiveCard netProfitPaise={estimatedProfitPaise} fyId={fyId} fyLabel={fyLabel} />
    </div>
  );
};
