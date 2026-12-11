import React, { useState } from 'react';
import { Calculator, Scale } from 'lucide-react';
import { taxService } from '../../services/taxService';
import { formatPaise, rupeesToPaise } from '../../utils/formatters';
import type { IncomeTaxComputation } from '../../../electron/engine/tax/types';
import { NumericTextInput } from '../common/inputs';

interface Props {
  netProfitPaise: number;
  fyId: string;
  fyLabel: string;
}

export const IncomeTaxAndPresumptiveCard: React.FC<Props> = ({ netProfitPaise, fyId, fyLabel }) => {
  const [entityType, setEntityType] = useState<'proprietorship' | 'partnership' | 'company'>('proprietorship');
  const [taxRegime, setTaxRegime] = useState('NEW_2025');
  const [disallowRupees, setDisallowRupees] = useState('0');
  const [computation, setComputation] = useState<IncomeTaxComputation | null>(null);

  const [scheme, setScheme] = useState<'44AD' | '44ADA'>('44AD');
  const [cashTurnRupees, setCashTurnRupees] = useState('500000');
  const [digitalTurnRupees, setDigitalTurnRupees] = useState('2500000');
  const [presumptiveRes, setPresumptiveRes] = useState<{ deemedProfitPaise: number; minimumRateBp: number; scheme: string } | null>(null);

  const handleComputeTax = async () => {
    const res = await taxService.computeIncomeTax({
      entityType,
      financialYear: fyLabel,
      fyId,
      netProfitAsPerBooksPaise: netProfitPaise,
      disallowancesPaise: rupeesToPaise(disallowRupees || '0'),
      taxRegime
    });
    setComputation(res);
  };

  const handleComputePresumptive = async () => {
    const res = await taxService.computePresumptiveTax(
      rupeesToPaise(cashTurnRupees || '0'),
      rupeesToPaise(digitalTurnRupees || '0'),
      scheme
    );
    setPresumptiveRes(res);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
      {/* Full Income Tax Slab Computation */}
      <div className="bg-surface border border-line rounded p-4 space-y-3 shadow">
        <div className="flex items-center gap-2 border-b border-line pb-2">
          <Scale className="w-4 h-4 text-accent" />
          <h4 className="font-bold font-mono uppercase text-fg">
            Income Tax Computation (Slabs + Sec 32 Dep + Cess)
          </h4>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <select
            aria-label="Entity Tax Type"
            value={entityType}
            onChange={(e) => {
              const next = e.target.value as any;
              setEntityType(next);
              setTaxRegime(next === 'proprietorship' ? 'NEW_2025' : 'STANDARD');
            }}
            className="bg-app border border-line rounded px-2 py-1.5 text-fg"
          >
            <option value="proprietorship">Proprietor / Individual</option>
            <option value="partnership">Partnership Firm (30%)</option>
            <option value="company">Domestic Company</option>
          </select>
          <select
            aria-label="Tax Regime"
            value={taxRegime}
            onChange={(e) => setTaxRegime(e.target.value)}
            className="bg-app border border-line rounded px-2 py-1.5 text-fg"
          >
            {entityType === 'proprietorship' ? (
              <>
                <option value="NEW_2025">FY 2025-26 New Regime (₹12L 87A)</option>
                <option value="NEW_2024">FY 2024-25 New Regime (₹7L 87A)</option>
                <option value="OLD">Old Tax Regime</option>
              </>
            ) : entityType === 'company' ? (
              <>
                <option value="STANDARD">Standard (25%)</option>
                <option value="SEC_115BAA">Section 115BAA (22%)</option>
              </>
            ) : (
              <option value="STANDARD">Flat 30%</option>
            )}
          </select>
          <NumericTextInput
            maxDecimals={2}
            aria-label="Disallowances rupees"
            value={disallowRupees}
            onChange={(e) => setDisallowRupees(e.target.value)}
            placeholder="Disallowances (₹)"
            className="bg-app border border-line rounded px-2 py-1.5 font-mono text-fg"
          />
          <button
            type="button"
            onClick={() => void handleComputeTax()}
            className="px-3 py-1.5 rounded bg-accent text-accent-fg font-bold"
          >
            Compute Tax
          </button>
        </div>

        {computation && (
          <div className="bg-app border border-line rounded p-3 space-y-1 font-mono">
            <div className="flex justify-between"><span>Book Net Profit:</span><span>{formatPaise(computation.netProfitAsPerBooksPaise)}</span></div>
            <div className="flex justify-between"><span>Less IT Act Sec 32 Dep:</span><span className="text-danger">-{formatPaise(computation.deductIncomeTaxDepreciationPaise)}</span></div>
            <div className="flex justify-between font-bold border-t border-line pt-1"><span>Taxable Income:</span><span>{formatPaise(computation.taxableIncomePaise)}</span></div>
            <div className="flex justify-between"><span>Base Tax + 4% Cess:</span><span>{formatPaise(computation.grossTaxPaise)} + {formatPaise(computation.cessPaise)}</span></div>
            <div className="flex justify-between font-bold text-accent border-t border-line pt-1">
              <span>Net Tax Liability:</span>
              <span>{formatPaise(computation.netTaxPayableOrRefundPaise)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Presumptive Tax 44AD / 44ADA */}
      <div className="bg-surface border border-line rounded p-4 space-y-3 shadow">
        <div className="flex items-center gap-2 border-b border-line pb-2">
          <Calculator className="w-4 h-4 text-accent" />
          <h4 className="font-bold font-mono uppercase text-fg">
            Presumptive Taxation (Sec 44AD / Sec 44ADA)
          </h4>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <select aria-label="Presumptive Scheme" value={scheme} onChange={(e) => setScheme(e.target.value as any)} className="bg-app border border-line rounded px-2 py-1.5 font-mono text-fg">
            <option value="44AD">Sec 44AD (Business 8%/6%)</option>
            <option value="44ADA">Sec 44ADA (Prof 50%)</option>
          </select>
          <NumericTextInput maxDecimals={2} aria-label="Cash turnover rupees" value={cashTurnRupees} onChange={(e) => setCashTurnRupees(e.target.value)} placeholder="Cash Receipt (₹)" className="bg-app border border-line rounded px-2 py-1.5 font-mono text-fg" />
          <NumericTextInput maxDecimals={2} aria-label="Digital turnover rupees" value={digitalTurnRupees} onChange={(e) => setDigitalTurnRupees(e.target.value)} placeholder="Digital Receipt (₹)" className="bg-app border border-line rounded px-2 py-1.5 font-mono text-fg" />
          <button type="button" onClick={() => void handleComputePresumptive()} className="px-3 py-1.5 rounded bg-app border border-accent text-accent font-bold">
            Calculate 44AD
          </button>
        </div>
        {presumptiveRes && (
          <div className="bg-app border border-line rounded p-3 flex justify-between items-center font-mono">
            <span>Minimum Presumptive Profit ({presumptiveRes.scheme} @ {(presumptiveRes.minimumRateBp / 100).toFixed(0)}%+):</span>
            <strong className="text-accent text-sm">{formatPaise(presumptiveRes.deemedProfitPaise)}</strong>
          </div>
        )}
      </div>
    </div>
  );
};
