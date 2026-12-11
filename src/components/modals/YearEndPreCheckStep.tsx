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
        <h3 className="text-sm font-bold font-mono uppercase tracking-wider text-fg-muted">
          Pre-Closing Health Verifications
        </h3>
        <button
          onClick={onRefresh}
          className="px-3 py-1 rounded bg-surface hover:bg-surface text-xs font-mono text-accent flex items-center space-x-1"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Re-check</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {preCheck?.checks.map((c) => (
          <div key={c.code} className="flex items-start justify-between p-3.5 rounded-lg bg-app border border-line">
            <div className="space-y-1">
              <div className="text-xs font-bold font-mono text-fg flex items-center space-x-2">
                <span>{c.title}</span>
                <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                  c.status === 'PASS'
                    ? 'bg-success text-success border border-success'
                    : 'bg-accent/20 text-accent border border-accent'
                }`}>
                  {c.status}
                </span>
              </div>
              <div className="text-xs text-fg-muted font-mono">{c.message}</div>
            </div>
            {c.status === 'PASS' ? (
              <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-accent shrink-0" />
            )}
          </div>
        ))}
      </div>

      <div className="flex justify-end pt-4">
        <button
          onClick={onNext}
          className="px-5 py-2 rounded bg-surface hover:bg-surface text-fg text-xs font-mono font-bold flex items-center space-x-2"
        >
          <span>Proceed to Next FY Settings</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
