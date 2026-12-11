import React, { useState, useEffect } from 'react';
import { Partner, AllocationSummary } from '../../types/partner';
import { rupeesToPaise } from '../../utils/formatters';
import { getLekhaDb } from '../../services/storage';
import { AllocationSummaryView } from './AllocationSummaryView';
import { ModalShell } from '../common/ModalShell';
import { NumericTextInput } from '../common/inputs';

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
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      ariaLabel="YEAR-END PROFIT ALLOCATION WIZARD"
      maxWidthClass="max-w-3xl"
      panelClassName="bg-app border-2 border-line rounded-lg font-sans"
      header={
        <div className="bg-surface px-5 py-3 flex items-center justify-between text-fg font-bold text-sm tracking-wide">
          <span>YEAR-END PROFIT ALLOCATION WIZARD</span>
          <span className="text-xs text-accent">Step {step} of 2</span>
        </div>
      }
    >
      {/* Content */}
      <div className="p-5 space-y-4 text-xs text-fg">
          {error && (
            <div className="p-3 bg-app border border-danger text-danger rounded font-semibold">
              {error}
            </div>
          )}

          {step === 1 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 bg-app p-4 rounded border border-line">
                <div>
                  <label className="block text-fg-muted font-bold mb-1 uppercase tracking-wider">
                    Allocation Date
                  </label>
                  <input
                    type="date"
                    value={allocationDate}
                    onChange={(e) => setAllocationDate(e.target.value)}
                    className="w-full bg-app border border-line focus:border-accent focus:outline-none px-3 py-1.5 rounded text-fg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-fg-muted font-bold mb-1 uppercase tracking-wider">
                    Net Profit Before Partner Items (₹)
                  </label>
                  <NumericTextInput
                    maxDecimals={2}
                    allowNegative
                    value={netProfitInput}
                    onChange={(e) => setNetProfitInput(e.target.value)}
                    className="w-full bg-app border border-line focus:border-accent focus:outline-none px-3 py-1.5 rounded text-fg font-mono font-bold text-sm"
                  />
                </div>
              </div>

              <div>
                <h4 className="text-accent font-bold uppercase tracking-wider mb-2">
                  Partner Terms & Adjustments
                </h4>
                <div className="border border-line rounded overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-surface text-fg-muted font-bold border-b border-line">
                      <tr>
                        <th className="p-2">Partner</th>
                        <th className="p-2 text-right">Profit Ratio</th>
                        <th className="p-2 text-right">Interest Rate (% p.a.)</th>
                        <th className="p-2 text-right">Remuneration (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line bg-app">
                      {partners.map((p) => (
                        <tr key={p.id}>
                          <td className="p-2 font-semibold text-fg">{p.name}</td>
                          <td className="p-2 text-right font-mono">{(p.profit_share_bp / 100).toFixed(2)}%</td>
                          <td className="p-2 text-right">
                            <NumericTextInput
                              maxDecimals={2}
                              value={interestRates[p.id] || '0'}
                              onChange={(e) => setInterestRates({ ...interestRates, [p.id]: e.target.value })}
                              className="w-24 text-right bg-app border border-line px-2 py-1 rounded text-fg font-mono"
                            />
                          </td>
                          <td className="p-2 text-right">
                            <NumericTextInput
                              maxDecimals={2}
                              value={remunerations[p.id] || '0'}
                              onChange={(e) => setRemunerations({ ...remunerations, [p.id]: e.target.value })}
                              className="w-32 text-right bg-app border border-line px-2 py-1 rounded text-fg font-mono"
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
        <div className="bg-app px-5 py-3 flex items-center justify-between border-t border-line">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs text-fg-muted hover:text-fg hover:bg-surface rounded font-semibold"
          >
            {postSuccess ? 'Close' : 'Cancel'}
          </button>
          <div className="space-x-2">
            {step === 2 && !postSuccess && (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-1.5 text-xs text-fg-muted hover:text-fg hover:bg-surface rounded font-semibold"
              >
                Back to Inputs
              </button>
            )}
            {step === 1 ? (
              <button
                type="button"
                onClick={handleCalculate}
                disabled={loading}
                className="px-5 py-1.5 text-xs bg-accent hover:bg-accent text-accent-fg font-bold rounded shadow transition"
              >
                {loading ? 'Calculating...' : 'Preview Allocation →'}
              </button>
            ) : !postSuccess ? (
                <button
                type="button"
                onClick={handlePostVouchers}
                disabled={posting}
                className="px-5 py-1.5 text-xs bg-accent hover:opacity-90 text-accent-fg font-semibold rounded-md shadow-sm transition"
              >
                {posting ? 'Posting Vouchers...' : 'Post Allocation Vouchers'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-1.5 text-xs bg-accent hover:bg-accent text-accent-fg font-bold rounded shadow transition"
              >
                Done
              </button>
            )}
          </div>
        </div>
    </ModalShell>
  );
};
