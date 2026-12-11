import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  fetchActiveFinancialYear,
  syncFinancialYears,
  preCheckYearEnd,
  executeYearEnd,
  reopenYear,
  FinancialYear,
  YearEndCheckResult
} from '../../services/financialYearService';
import { getDbBridge } from '../../services/dbBridge';
import { Calendar, Lock, Scissors } from 'lucide-react';
import { YearEndPreCheckStep } from './YearEndPreCheckStep';
import { YearEndSuggestedEntriesStep } from './YearEndSuggestedEntriesStep';
import { YearEndNextFyStep } from './YearEndNextFyStep';
import { SplitCompanySection } from './SplitCompanySection';
import { FinancialYearsBar } from './FinancialYearsBar';
import type { SuggestedEntry } from '../../../electron/engine/yearEnd/suggestionEngine';
import type { DepreciationComparisonSummary } from '../../../electron/engine/yearEnd/depreciationSuggestionProvider';

export const YearEndClosingWizard: React.FC = () => {
  const { setActiveView, ledgers, setPeriod, switchCompany, currentDate } = useApp();
  const [mode, setMode] = useState<'closing' | 'split'>('closing');
  const [allFys, setAllFys] = useState<FinancialYear[]>([]);
  const [activeFy, setActiveFy] = useState<FinancialYear | null>(null);
  const [preCheck, setPreCheck] = useState<YearEndCheckResult | null>(null);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [depBasis, setDepBasis] = useState<'books' | 'income_tax'>('books');
  const [suggestions, setSuggestions] = useState<SuggestedEntry[]>([]);
  const [depComparison, setDepComparison] = useState<DepreciationComparisonSummary | null>(null);
  const [postingSuggestionId, setPostingSuggestionId] = useState<string | null>(null);
  const [selectedCapitalLedger, setSelectedCapitalLedger] = useState<string>('');
  const [closingReason, setClosingReason] = useState<string>('Standard financial year-end rollover');
  const [reopenReason, setReopenReason] = useState<string>('');
  const [showReopenPrompt, setShowReopenPrompt] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const loadSuggestionsForFy = async (fyId: string, basis: 'books' | 'income_tax') => {
    const db = getDbBridge();
    if (!db) return;
    try {
      const res = await db.query('fy:getSuggestions', { fyId, preferredBasis: basis });
      if (res?.suggestions) setSuggestions(res.suggestions);
      if (res?.comparison) setDepComparison(res.comparison);
    } catch {
      setSuggestions([]);
    }
  };

  const loadData = async () => {
    try {
      const [fyList, fy] = await Promise.all([syncFinancialYears(), fetchActiveFinancialYear()]);
      setAllFys(fyList);
      const target = fy || fyList[0] || null;
      setActiveFy(target);
      if (target) {
        const [checkRes] = await Promise.all([
          preCheckYearEnd(target.id),
          loadSuggestionsForFy(target.id, depBasis)
        ]);
        setPreCheck(checkRes);
      }
      const capLedger = ledgers.find((l) => l.name.toLowerCase().includes('capital') || l.name.toLowerCase().includes('reserves'));
      if (capLedger) setSelectedCapitalLedger(capLedger.id);
    } catch (err: any) {
      console.error(err);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handlePostSuggestion = async (suggestion: SuggestedEntry) => {
    if (!activeFy) return;
    const db = getDbBridge();
    if (!db) return;
    setPostingSuggestionId(suggestion.id);
    setMessage(null);
    try {
      const res = await db.query('fy:postDepreciationSuggestion', { fyId: activeFy.id, basis: depBasis });
      if (res?.success) {
        setMessage({ text: `Posted depreciation voucher ${res.voucherNumber || ''}.`, type: 'success' });
        await loadData();
      } else {
        setMessage({ text: res?.error || 'Could not post suggested entry.', type: 'error' });
      }
    } catch (err: any) {
      setMessage({ text: err?.message || 'Failed to post suggested entry.', type: 'error' });
    } finally {
      setPostingSuggestionId(null);
    }
  };

  const handleExecuteClosing = async () => {
    if (!activeFy) return;
    setExecuting(true);
    setMessage(null);
    try {
      const nextStartYear = parseInt(activeFy.start_date.slice(0, 4), 10) + 1;
      const nextEndYear = parseInt(activeFy.end_date.slice(0, 4), 10) + 1;
      const nextFyId = `fy_${nextStartYear}_${String(nextEndYear).slice(2)}`;
      const nextFyLabel = `FY ${nextStartYear}-${String(nextEndYear).slice(2)}`;
      const result = await executeYearEnd({
        currentFyId: activeFy.id,
        nextFyId,
        nextFyLabel,
        nextFyStartDate: `${nextStartYear}-04-01`,
        nextFyEndDate: `${nextEndYear}-03-31`,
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
    <div className="flex-1 bg-app text-fg p-6 overflow-y-auto">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between border-b border-line pb-4 gap-3">
          <div className="flex items-center space-x-3">
            <Calendar className="w-7 h-7 text-accent" />
            <div>
              <h1 className="text-xl font-bold tracking-wide">Financial Years, Closing &amp; Split</h1>
              <p className="text-xs text-fg-muted">Continue multi-year Running Books, review year-end entries, or close a Financial Year</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setMode('closing')} className={`px-3 py-1.5 rounded text-xs font-bold border ${mode === 'closing' ? 'bg-accent text-accent-fg border-accent' : 'bg-surface border-line text-fg-muted'}`}>Running Years &amp; Closing</button>
            <button type="button" onClick={() => setMode('split')} className={`px-3 py-1.5 rounded text-xs font-bold border flex items-center gap-1.5 ${mode === 'split' ? 'bg-accent text-accent-fg border-accent' : 'bg-surface border-line text-fg-muted'}`}><Scissors className="w-3.5 h-3.5" /><span>Split Books</span></button>
            <button type="button" onClick={() => setActiveView('dashboard')} className="px-3 py-1.5 rounded bg-surface border border-line text-fg-muted text-xs">Esc Home</button>
          </div>
        </div>

        {message && (
          <div className={`p-4 rounded-lg text-sm border ${message.type === 'success' ? 'bg-app border-success text-success' : 'bg-app border-danger text-danger'}`}>{message.text}</div>
        )}

        <FinancialYearsBar allFys={allFys} activeFy={mode === 'split' ? null : activeFy} showReopenPrompt={mode === 'closing' && showReopenPrompt} reopenReason={reopenReason} executing={executing} onSelectFy={(fy) => { setActiveFy(fy); void preCheckYearEnd(fy.id).then(setPreCheck); void loadSuggestionsForFy(fy.id, depBasis); }} onViewFy={(fy) => { setPeriod(fy.start_date, fy.end_date); setActiveView('daybook'); }} onToggleReopen={setShowReopenPrompt} onChangeReopenReason={setReopenReason} onConfirmReopen={handleReopen} />

        {mode === 'split' ? (
          <SplitCompanySection financialYears={allFys} ledgers={ledgers} currentDate={currentDate} onOpenSplitCompany={switchCompany} />
        ) : activeFy && activeFy.status === 'open' ? (
          <div className="bg-surface border border-line rounded-xl overflow-hidden">
            <div className="flex border-b border-line bg-app">
              {(['1. Health Checks', '2. Year-End Entries', '3. Capital & Settings', '4. Final Review & Close'] as const).map((label, idx) => {
                const sNum = (idx + 1) as 1 | 2 | 3 | 4;
                return (
                  <button key={label} type="button" onClick={() => setStep(sNum)} className={`flex-1 py-3 px-4 text-xs font-bold text-left ${step === sNum ? 'bg-surface text-accent border-b-2 border-accent' : 'text-fg-muted hover:text-fg'}`}>{label}</button>
                );
              })}
            </div>
            <div className="p-6">
              {step === 1 && <YearEndPreCheckStep preCheck={preCheck} onRefresh={loadData} onNext={() => setStep(2)} />}
              {step === 2 && <YearEndSuggestedEntriesStep suggestions={suggestions} comparison={depComparison} selectedBasis={depBasis} onChangeBasis={(b) => { setDepBasis(b); if (activeFy) void loadSuggestionsForFy(activeFy.id, b); }} postingId={postingSuggestionId} onPostSuggestion={handlePostSuggestion} onBack={() => setStep(1)} onNext={() => setStep(3)} />}
              {step === 3 && <YearEndNextFyStep ledgers={ledgers} selectedCapitalLedger={selectedCapitalLedger} onSelectCapitalLedger={setSelectedCapitalLedger} closingReason={closingReason} onChangeClosingReason={setClosingReason} onBack={() => setStep(2)} onNext={() => setStep(4)} />}
              {step === 4 && (
                <div className="space-y-5">
                  <div className="p-4 rounded-lg bg-app border border-accent text-accent text-xs space-y-2">
                    <div className="font-bold flex items-center space-x-2"><Lock className="w-4 h-4" /><span>Ready to lock {activeFy.label} and rollover accounts</span></div>
                    <ul className="list-disc pl-5 space-y-1 text-fg-muted">
                      <li>Balance Sheet ledger closing balances carry forward as new FY openings.</li>
                      <li>Revenue and expense accounts close out; Net Profit carries into Capital.</li>
                      <li>Item godown closing quantities become new opening stock.</li>
                    </ul>
                  </div>
                  <div className="flex justify-between pt-4">
                    <button type="button" onClick={() => setStep(3)} className="px-4 py-2 rounded bg-surface border border-line text-fg-muted text-xs">Back</button>
                    <button type="button" onClick={handleExecuteClosing} disabled={executing} className="px-6 py-2.5 rounded bg-accent text-accent-fg text-xs font-bold flex items-center space-x-2"><Lock className="w-4 h-4" /><span>{executing ? 'Closing Financial Year...' : 'Execute Year-End Closing'}</span></button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
