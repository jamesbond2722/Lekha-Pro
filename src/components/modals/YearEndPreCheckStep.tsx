import React from 'react';
import { YearEndCheckResult } from '../../services/financialYearService';
import { CheckCircle2, AlertTriangle, ArrowRight, RefreshCw } from 'lucide-react';

interface YearEndPreCheckStepProps {
  preCheck: YearEndCheckResult | null;
  onRefresh: () => void;
  onNext: () => void;
}

export const YearEndPreCheckStep: React.FC<YearEndPreCheckStepProps> = ({
  preCheck,
  onRefresh,
  onNext
}) => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold font-mono uppercase tracking-wider text-slate-300">
          Pre-Closing Health Verifications
        </h3>
        <button
          onClick={onRefresh}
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
                <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                  c.status === 'PASS'
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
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
          onClick={onNext}
          className="px-5 py-2 rounded bg-[#107C41] hover:bg-[#149950] text-white text-xs font-mono font-bold flex items-center space-x-2"
        >
          <span>Proceed to Next FY Settings</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
