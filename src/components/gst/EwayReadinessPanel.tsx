import React from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink } from 'lucide-react';
import type { EwayFixScreen, EwayReadinessResult } from '../../../electron/engine/gst/ewayTypes';

interface EwayReadinessPanelProps {
  result: EwayReadinessResult;
  onFixProblem?: (screen: EwayFixScreen, field: string) => void;
}

export const EwayReadinessPanel: React.FC<EwayReadinessPanelProps> = ({ result, onFixProblem }) => {
  if (result.ready) {
    return (
      <div className="flex items-center gap-2 p-2 rounded-lg bg-app border border-line text-xs text-success">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span className="font-semibold">E-Way Bill Ready:</span>
        <span className="text-fg-secondary">All NIC Form EWB-01 Part-A and transport checks passed.</span>
      </div>
    );
  }

  return (
    <div className="rounded-lg bg-app border border-danger/40 p-2.5 text-xs space-y-1.5">
      <div className="flex items-center gap-2 text-danger font-bold">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        <span>E-Way Bill Export Blocked ({result.problems.length} issue{result.problems.length === 1 ? '' : 's'})</span>
      </div>
      <ul className="space-y-1">
        {result.problems.map((p, idx) => (
          <li key={`${p.code}_${idx}`} className="flex flex-wrap items-center justify-between gap-2 bg-surface border border-line rounded px-2 py-1">
            <span className="text-fg">
              <strong className="font-mono text-fg-secondary mr-1.5">{p.field}:</strong>
              {p.message}
            </span>
            {onFixProblem && (
              <button
                type="button"
                onClick={() => onFixProblem(p.fixLink.screen, p.field)}
                className="inline-flex items-center gap-1 text-accent hover:underline font-semibold shrink-0"
              >
                <span>{p.fixLink.label}</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};
