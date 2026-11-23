import React, { useState, useEffect } from 'react';
import { Partner, AllocationSummary } from '../../types/partner';
import { rupeesToPaise } from '../../utils/formatters';
import { getLekhaDb } from '../../services/storage';
import { AllocationSummaryView } from './AllocationSummaryView';

interface ProfitAllocationWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onAllocated: () => void;
}

export const ProfitAllocationWizard: React.FC<ProfitAllocationWizardProps> = ({
  isOpen,
  onClose,
  onAllocated
}) => {
  const [allocationDate, setAllocationDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [netProfitInput, setNetProfitInput] = useState<string>('0');
  const [partners, setPartners] = useState<Partner[]>([]);
  const [interestRates, setInterestRates] = useState<Record<string, string>>({});
  const [remunerations, setRemunerations] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState<AllocationSummary | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [posting, setPosting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [postSuccess, setPostSuccess] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setPostSuccess(false);
    setError(null);

    const init = async () => {
      setLoading(true);
      try {
        const db = getLekhaDb();
        if (!db) return;

        const parts = await db.query('partner:getAll');
        setPartners(parts || []);

        const rates: Record<string, string> = {};
        const rems: Record<string, string> = {};
        for (const p of parts || []) {
          rates[p.id] = (p.interest_rate_bp / 100).toFixed(2);
          rems[p.id] = '0';
        }
        setInterestRates(rates);
        setRemunerations(rems);

        // Fetch current net profit from P&L report
        const pnl = await db.reports.icaiPnl({ toDate: allocationDate });
        if (pnl?.netProfitPaise) {
          setNetProfitInput((pnl.netProfitPaise / 100).toString());
        }
      } catch (err: any) {
        setError(err?.message || 'Failed to initialize allocation wizard');
      } finally {
        setLoading(false);
      }
    };

    init();
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCalculate = async () => {
    setError(null);
    setLoading(true);
    try {
      const db = getLekhaDb();
      if (!db) throw new Error('Database not connected.');

      const profitPaise = rupeesToPaise(netProfitInput || '0');
      const ratesBp: Record<string, number> = {};
      const remPaise: Record<string, number> = {};

      for (const p of partners) {
        ratesBp[p.id] = Math.round(parseFloat(interestRates[p.id] || '0') * 100);
        remPaise[p.id] = rupeesToPaise(remunerations[p.id] || '0');
      }

      const res = await db.calculateProfitAllocation({
        netProfitPaise: profitPaise,
        interestRatesBp: ratesBp,
        remunerationPaise: remPaise
      });

      if (res.success && res.data) {
        setSummary(res.data);
        setStep(2);
      } else {
        throw new Error(res.error || 'Calculation failed');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to calculate profit allocation');
    } finally {
      setLoading(false);
    }
  };

  const handlePostVouchers = async () => {
    if (!summary) return;
    setPosting(true);
    setError(null);
    try {
      const db = getLekhaDb();
      if (!db) throw new Error('Database not connected.');

      const postRes = await db.postProfitAllocation({
        date: allocationDate,
        netProfitPaise: summary.netProfitPaise,
        allocations: summary.allocations.map(a => ({
          partnerId: a.partnerId,
          interestPaise: a.interestPaise,
          remunerationPaise: a.remunerationPaise,
          profitSharePaise: a.profitSharePaise
        }))
      });

      if (postRes.success) {
        setPostSuccess(true);
        onAllocated();
      } else {
        throw new Error(postRes.error || 'Posting failed.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to post allocation vouchers');
    } finally {
      setPosting(false);
    }
  };

  return (
    <div data-modal-root="true" className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
      <div className="bg-[#0B1E3B] border-2 border-[#1E3A8A] rounded-lg shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col font-sans max-h-[90vh]">
        {/* Header */}
        <div className="bg-[#1E3A8A] px-5 py-3 flex items-center justify-between text-white font-bold text-sm tracking-wide">
          <span>YEAR-END PROFIT ALLOCATION WIZARD</span>
          <span className="text-xs text-blue-200">Step {step} of 2</span>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-200 flex-1">
          {error && (
            <div className="p-3 bg-red-950/80 border border-red-500 text-red-200 rounded font-semibold">
              {error}
            </div>
          )}

          {step === 1 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 bg-[#071326] p-4 rounded border border-slate-700">
                <div>
                  <label className="block text-slate-400 font-bold mb-1 uppercase tracking-wider">
                    Allocation Date
                  </label>
                  <input
                    type="date"
                    value={allocationDate}
                    onChange={(e) => setAllocationDate(e.target.value)}
                    className="w-full bg-[#0B1E3B] border border-slate-600 focus:border-amber-400 focus:outline-none px-3 py-1.5 rounded text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-bold mb-1 uppercase tracking-wider">
                    Net Profit Before Partner Items (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={netProfitInput}
                    onChange={(e) => setNetProfitInput(e.target.value)}
                    className="w-full bg-[#0B1E3B] border border-slate-600 focus:border-amber-400 focus:outline-none px-3 py-1.5 rounded text-white font-mono font-bold text-sm"
                  />
                </div>
              </div>

              <div>
                <h4 className="text-amber-400 font-bold uppercase tracking-wider mb-2">
                  Partner Terms & Adjustments
                </h4>
                <div className="border border-slate-700 rounded overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-slate-800 text-slate-300 font-bold border-b border-slate-700">
                      <tr>
                        <th className="p-2">Partner</th>
                        <th className="p-2 text-right">Profit Ratio</th>
                        <th className="p-2 text-right">Interest Rate (% p.a.)</th>
                        <th className="p-2 text-right">Remuneration (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 bg-[#071326]">
                      {partners.map((p) => (
                        <tr key={p.id}>
                          <td className="p-2 font-semibold text-white">{p.name}</td>
                          <td className="p-2 text-right font-mono">{(p.profit_share_bp / 100).toFixed(2)}%</td>
                          <td className="p-2 text-right">
                            <input
                              type="number"
                              step="0.1"
                              value={interestRates[p.id] || '0'}
                              onChange={(e) => setInterestRates({ ...interestRates, [p.id]: e.target.value })}
                              className="w-24 text-right bg-[#0B1E3B] border border-slate-600 px-2 py-1 rounded text-white font-mono"
                            />
                          </td>
                          <td className="p-2 text-right">
                            <input
                              type="number"
                              step="100"
                              value={remunerations[p.id] || '0'}
                              onChange={(e) => setRemunerations({ ...remunerations, [p.id]: e.target.value })}
                              className="w-32 text-right bg-[#0B1E3B] border border-slate-600 px-2 py-1 rounded text-white font-mono"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            summary && (
              <AllocationSummaryView summary={summary} postSuccess={postSuccess} />
            )
          )}
        </div>

        {/* Footer */}
        <div className="bg-[#071326] px-5 py-3 flex items-center justify-between border-t border-slate-700">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs text-slate-300 hover:text-white hover:bg-slate-800 rounded font-semibold"
          >
            {postSuccess ? 'Close' : 'Cancel'}
          </button>
          <div className="space-x-2">
            {step === 2 && !postSuccess && (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-1.5 text-xs text-slate-300 hover:text-white hover:bg-slate-800 rounded font-semibold"
              >
                Back to Inputs
              </button>
            )}
            {step === 1 ? (
              <button
                type="button"
                onClick={handleCalculate}
                disabled={loading}
                className="px-5 py-1.5 text-xs bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded shadow transition"
              >
                {loading ? 'Calculating...' : 'Preview Allocation →'}
              </button>
            ) : !postSuccess ? (
              <button
                type="button"
                onClick={handlePostVouchers}
                disabled={posting}
                className="px-5 py-1.5 text-xs bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded shadow transition"
              >
                {posting ? 'Posting Vouchers...' : 'Post Allocation Vouchers'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-1.5 text-xs bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded shadow transition"
              >
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
