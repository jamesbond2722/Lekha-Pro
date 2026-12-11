import React from 'react';
import { Unlock } from 'lucide-react';
import { FinancialYear } from '../../services/financialYearService';

interface FinancialYearsBarProps {
  allFys: FinancialYear[];
  activeFy: FinancialYear | null;
  showReopenPrompt: boolean;
  reopenReason: string;
  executing: boolean;
  onSelectFy: (fy: FinancialYear) => void;
  onViewFy: (fy: FinancialYear) => void;
  onToggleReopen: (show: boolean) => void;
  onChangeReopenReason: (reason: string) => void;
  onConfirmReopen: () => void;
}

export const FinancialYearsBar: React.FC<FinancialYearsBarProps> = ({
  allFys,
  activeFy,
  showReopenPrompt,
  reopenReason,
  executing,
  onSelectFy,
  onViewFy,
  onToggleReopen,
  onChangeReopenReason,
  onConfirmReopen
}) => (
  <>
    {allFys.length > 0 && (
      <div className="bg-surface border border-line rounded-xl p-4 space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider font-mono text-fg-muted">
          Financial Years in This Company ({allFys.length}) — click to select or view period
        </div>
        <div className="flex flex-wrap gap-2">
          {allFys.map((fy) => (
            <div
              key={fy.id}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-line bg-app text-xs font-mono"
            >
              <button
                type="button"
                onClick={() => onSelectFy(fy)}
                className={`font-bold ${activeFy?.id === fy.id ? 'text-accent' : 'text-fg'}`}
              >
                {fy.label}
              </button>
              <span className={fy.status === 'closed' ? 'text-warning' : 'text-success'}>
                ({fy.status})
              </span>
              <button
                type="button"
                onClick={() => onViewFy(fy)}
                className="text-accent hover:underline font-semibold"
              >
                View
              </button>
            </div>
          ))}
        </div>
      </div>
    )}

    {activeFy && (
      <div className="bg-surface border border-line rounded-xl p-5 flex items-center justify-between">
        <div>
          <div className="text-xs font-semibold text-fg-muted uppercase tracking-wider font-mono">
            Selected Financial Year
          </div>
          <div className="text-2xl font-bold font-mono text-fg mt-1">{activeFy.label}</div>
          <div className="text-xs text-fg-muted font-mono mt-0.5">
            {activeFy.start_date} to {activeFy.end_date}
          </div>
        </div>
        <div className="flex items-center space-x-4">
          <span
            className={`px-3 py-1 rounded text-xs font-bold font-mono uppercase tracking-wider ${
              activeFy.status === 'open'
                ? 'bg-app text-success border border-success'
                : 'bg-app text-accent border border-accent'
            }`}
          >
            {activeFy.status === 'open' ? 'OPEN' : 'CLOSED'}
          </span>
          {activeFy.status === 'closed' && (
            <button
              type="button"
              onClick={() => onToggleReopen(true)}
              className="px-3 py-1.5 rounded bg-accent hover:bg-accent text-accent-fg text-xs font-mono font-bold flex items-center space-x-1"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Reopen Year</span>
            </button>
          )}
        </div>
      </div>
    )}

    {showReopenPrompt && (
      <div className="bg-app border border-accent rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-accent font-mono">Reason for Reopening Financial Year</h3>
        <textarea
          value={reopenReason}
          onChange={(e) => onChangeReopenReason(e.target.value)}
          placeholder="Mandatory statutory audit or reopening justification..."
          rows={2}
          className="w-full bg-app border border-accent rounded p-2 text-xs font-mono text-fg focus:outline-none"
        />
        <div className="flex justify-end space-x-2">
          <button
            type="button"
            onClick={() => onToggleReopen(false)}
            className="px-3 py-1 text-xs font-mono bg-surface rounded"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirmReopen}
            disabled={!reopenReason.trim() || executing}
            className="px-4 py-1 text-xs font-mono font-bold bg-accent hover:bg-accent disabled:opacity-50 text-accent-fg rounded"
          >
            Confirm Reopen
          </button>
        </div>
      </div>
    )}
  </>
);
