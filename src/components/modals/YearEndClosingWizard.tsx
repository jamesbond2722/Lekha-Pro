import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  fetchActiveFinancialYear, 
  preCheckYearEnd, 
  executeYearEnd, 
  reopenYear,
  FinancialYear, 
  YearEndCheckResult 
} from '../../services/financialYearService';
import { Calendar, CheckCircle2, AlertTriangle, Lock, Unlock, ArrowRight, RefreshCw, X } from 'lucide-react';

export const YearEndClosingWizard: React.FC = () => {
  const { setActiveView, ledgers } = useApp();
  const [activeFy, setActiveFy] = useState<FinancialYear | null>(null);
  const [preCheck, setPreCheck] = useState<YearEndCheckResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedCapitalLedger, setSelectedCapitalLedger] = useState<string>('');
  const [closingReason, setClosingReason] = useState<string>('Standard financial year-end rollover');
  const [reopenReason, setReopenReason] = useState<string>('');
  const [showReopenPrompt, setShowReopenPrompt] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const fy = await fetchActiveFinancialYear();
      setActiveFy(fy);
      if (fy) {
        const checkRes = await preCheckYearEnd(fy.id);
        setPreCheck(checkRes);
      }
      const capLedger = ledgers.find((l) => l.name.toLowerCase().includes('capital') || l.name.toLowerCase().includes('reserves'));
      if (capLedger) setSelectedCapitalLedger(capLedger.id);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleExecuteClosing = async () => {
    if (!activeFy) return;
    setExecuting(true);
    setMessage(null);
    try {
      const nextStartYear = parseInt(activeFy.start_date.slice(0, 4), 10) + 1;
      const nextEndYear = parseInt(activeFy.end_date.slice(0, 4), 10) + 1;
      const nextFyId = `fy_${nextStartYear}_${String(nextEndYear).slice(2)}`;
      const nextFyLabel = `FY ${nextStartYear}-${String(nextEndYear).slice(2)}`;
      const nextFyStartDate = `${nextStartYear}-04-01`;
      const nextFyEndDate = `${nextEndYear}-03-31`;

      const result = await executeYearEnd({
        currentFyId: activeFy.id,
        nextFyId,
        nextFyLabel,
        nextFyStartDate,
        nextFyEndDate,
        capitalLedgerId: selectedCapitalLedger || undefined,
        reason: closingReason
      });

      if (result.success) {
        setMessage({ text: `Financial year closed successfully! Rolled over to ${nextFyLabel}.`, type: 'success' });
        await loadData();
        setStep(1);
      } else {
        setMessage({ text: 'Closing failed. Please review errors.', type: 'error' });
      }
    } catch (err: any) {
      setMessage({ text: err.message || 'Error executing year closing', type: 'error' });
    } finally {
      setExecuting(false);
    }
  };

  const handleReopen = async () => {
    if (!activeFy || !reopenReason.trim()) return;
    setExecuting(true);
    try {
      const success = await reopenYear({ fyId: activeFy.id, reason: reopenReason });
      if (success) {
        setMessage({ text: `Financial year ${activeFy.label} reopened. Audit log updated.`, type: 'success' });
        setShowReopenPrompt(false);
        setReopenReason('');
        await loadData();
      }
    } catch (err: any) {
      setMessage({ text: err.message || 'Error reopening year', type: 'error' });
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div className="flex-1 bg-[#0A1828] text-white p-6 overflow-y-auto">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1C3E60] pb-4">
          <div className="flex items-center space-x-3">
            <Calendar className="w-7 h-7 text-[#F7B500]" />
            <div>
              <h1 className="text-xl font-bold font-mono tracking-wide">Year-End Closing Wizard</h1>
              <p className="text-xs text-slate-400">P&L closing, Balance Sheet rollover, stock carry forward</p>
            </div>
          </div>
          <button
            onClick={() => setActiveView('dashboard')}
            className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono"
          >
            Esc to Dashboard
          </button>
        </div>

        {message && (
          <div className={`p-4 rounded-lg text-sm font-mono border ${
            message.type === 'success' ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300' : 'bg-rose-950/60 border-rose-500/50 text-rose-300'
          }`}>
            {message.text}
          </div>
        )}

        {/* Current FY Card */}
        {activeFy && (
          <div className="bg-[#10243C] border border-[#2C4F76] rounded-xl p-5 flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider font-mono">Current Financial Year</div>
              <div className="text-2xl font-bold font-mono text-white mt-1">{activeFy.label}</div>
              <div className="text-xs text-slate-300 font-mono mt-0.5">{activeFy.start_date} to {activeFy.end_date}</div>
            </div>
            <div className="flex items-center space-x-4">
              <span className={`px-3 py-1 rounded text-xs font-bold font-mono uppercase tracking-wider ${
                activeFy.status === 'open' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
              }`}>
                {activeFy.status === 'open' ? 'OPEN' : 'CLOSED'}
              </span>
              {activeFy.status === 'closed' && (
                <button
                  onClick={() => setShowReopenPrompt(true)}
                  className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-xs font-mono font-bold flex items-center space-x-1"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Reopen Year</span>
                </button>
              )}
            </div>
          </div>
        )}

        {showReopenPrompt && (
          <div className="bg-amber-950/50 border border-amber-500/50 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-amber-300 font-mono">Reason for Reopening Financial Year</h3>
            <textarea
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              placeholder="Mandatory statutory audit or reopening justification..."
              rows={2}
              className="w-full bg-[#0A1828] border border-amber-500/40 rounded p-2 text-xs font-mono text-white focus:outline-none"
            />
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => setShowReopenPrompt(false)}
                className="px-3 py-1 text-xs font-mono bg-slate-800 rounded"
              >
                Cancel
              </button>
              <button
                onClick={handleReopen}
                disabled={!reopenReason.trim() || executing}
                className="px-4 py-1 text-xs font-mono font-bold bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white rounded"
              >
                Confirm Reopen
              </button>
            </div>
          </div>
        )}

        {/* Wizard Steps */}
        {activeFy && activeFy.status === 'open' && (
          <div className="bg-[#10243C] border border-[#2C4F76] rounded-xl overflow-hidden">
            {/* Step Tabs */}
            <div className="flex border-b border-[#2C4F76] bg-[#0E1E32]">
              <button
                onClick={() => setStep(1)}
                className={`flex-1 py-3 px-4 text-xs font-mono font-bold text-left transition-colors ${
                  step === 1 ? 'bg-[#1B3A5B] text-[#F7B500] border-b-2 border-[#F7B500]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                1. Health Checks
              </button>
              <button
                onClick={() => setStep(2)}
                className={`flex-1 py-3 px-4 text-xs font-mono font-bold text-left transition-colors ${
                  step === 2 ? 'bg-[#1B3A5B] text-[#F7B500] border-b-2 border-[#F7B500]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                2. Capital & Configuration
              </button>
              <button
                onClick={() => setStep(3)}
                className={`flex-1 py-3 px-4 text-xs font-mono font-bold text-left transition-colors ${
                  step === 3 ? 'bg-[#1B3A5B] text-[#F7B500] border-b-2 border-[#F7B500]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                3. Final Review & Close
              </button>
            </div>

            <div className="p-6">
              {step === 1 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold font-mono uppercase tracking-wider text-slate-300">Pre-Closing Health Verifications</h3>
                    <button
                      onClick={loadData}
                      className="px-3 py-1 rounded bg-[#1B3A5B] hover:bg-[#2C4F76] text-xs font-mono text-[#F7B500] flex items-center space-x-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Re-check</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-3">
                    {preCheck?.checks.map((c) => (
                      <div key={c.code} className="flex items-start justify-between p-3.5 rounded-lg bg-[#0A1828] border border-[#1C3E60]">
                        <div className="space-y-1">
                          <div className="text-xs font-bold font-mono text-white flex items-center space-x-2">
                            <span>{c.title}</span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              c.status === 'PASS' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                            }`}>
                              {c.status}
                            </span>
                          </div>
                          <div className="text-xs text-slate-400 font-mono">{c.message}</div>
                        </div>
                        {c.status === 'PASS' ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end pt-4">
                    <button
                      onClick={() => setStep(2)}
                      className="px-5 py-2 rounded bg-[#107C41] hover:bg-[#149950] text-white text-xs font-mono font-bold flex items-center space-x-2"
                    >
                      <span>Proceed to Next FY Settings</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold font-mono uppercase tracking-wider text-slate-300">Next Financial Year Settings</h3>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-mono text-slate-400 mb-1">P&L Profit/Loss Target Capital Ledger:</label>
                      <select
                        value={selectedCapitalLedger}
                        onChange={(e) => setSelectedCapitalLedger(e.target.value)}
                        className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#F7B500]"
                      >
                        <option value="">-- Automatic Capital / Reserves Allocation --</option>
                        {ledgers.map((l) => (
                          <option key={l.id} value={l.id}>{l.name} ({l.groupName || l.groupId})</option>
                        ))}
                      </select>
                      <p className="text-[11px] text-slate-400 mt-1">Calculated net profit or loss will be automatically rolled into this ledger's opening balance.</p>
                    </div>
                    <div>
                      <label className="block text-xs font-mono text-slate-400 mb-1">Audit Closing Reason / Note:</label>
                      <input
                        type="text"
                        value={closingReason}
                        onChange={(e) => setClosingReason(e.target.value)}
                        className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#F7B500]"
                      />
                    </div>
                  </div>
                  <div className="flex justify-between pt-4">
                    <button
                      onClick={() => setStep(1)}
                      className="px-4 py-2 rounded bg-slate-800 text-slate-300 text-xs font-mono"
                    >
                      Back
                    </button>
                    <button
                      onClick={() => setStep(3)}
                      className="px-5 py-2 rounded bg-[#107C41] hover:bg-[#149950] text-white text-xs font-mono font-bold flex items-center space-x-2"
                    >
                      <span>Review & Confirm</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-5">
                  <div className="p-4 rounded-lg bg-amber-950/30 border border-amber-500/40 text-amber-200 text-xs font-mono space-y-2">
                    <div className="font-bold flex items-center space-x-2">
                      <Lock className="w-4 h-4 text-amber-400" />
                      <span>Ready to lock {activeFy.label} and rollover accounts</span>
                    </div>
                    <ul className="list-disc pl-5 space-y-1 text-slate-300">
                      <li>Balance Sheet ledger closing balances carry forward as new FY openings.</li>
                      <li>Revenue and expense accounts close out; Net Profit carries into Capital.</li>
                      <li>Item godown closing quantities become new opening stock.</li>
                      <li>Companies Act compliant tamper-evident edit log row with action `LOCK` will be generated.</li>
                    </ul>
                  </div>
                  <div className="flex justify-between pt-4">
                    <button
                      onClick={() => setStep(2)}
                      className="px-4 py-2 rounded bg-slate-800 text-slate-300 text-xs font-mono"
                    >
                      Back
                    </button>
                    <button
                      onClick={handleExecuteClosing}
                      disabled={executing}
                      className="px-6 py-2.5 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-mono font-bold flex items-center space-x-2 shadow-lg"
                    >
                      <Lock className="w-4 h-4" />
                      <span>{executing ? 'Closing Financial Year...' : 'Execute Year-End Closing'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
