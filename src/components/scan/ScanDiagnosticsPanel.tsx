import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, Stethoscope, XCircle } from 'lucide-react';
import type { ScanDiagnosticsReport } from './scanDiagnostics';

interface Props {
  report: ScanDiagnosticsReport | null;
}

export const ScanDiagnosticsPanel: React.FC<Props> = ({ report }) => {
  const [open, setOpen] = useState(Boolean(report?.failedStage));
  if (!report || report.stages.length === 0) return null;

  return (
    <div className="lp-card overflow-hidden text-xs">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3 py-2 bg-surface-subtle hover:bg-row-hover flex items-center justify-between gap-2 text-left"
      >
        <div className="flex items-center gap-1.5 font-semibold text-fg">
          {open ? <ChevronDown className="w-3.5 h-3.5 text-accent" /> : <ChevronRight className="w-3.5 h-3.5 text-fg-muted" />}
          <Stethoscope className="w-3.5 h-3.5 text-accent" />
          <span>Scan Pipeline Diagnostics ({report.fileName})</span>
        </div>
        <span className={report.failedStage ? 'text-danger font-semibold' : 'text-success font-semibold'}>
          {report.failedStage ? `Failed at ${report.failedStage.label}` : `${report.stages.length} stages passed`}
        </span>
      </button>

      {open && (
        <div className="p-3 border-t border-line space-y-1.5">
          {report.stages.map((s, idx) => (
            <div key={`${s.stage}_${idx}`} className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                {s.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-danger shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-semibold text-fg">{s.label}:</span>{' '}
                  <span className="text-fg-secondary">{s.detail}</span>
                </div>
              </div>
              {typeof s.ms === 'number' && <span className="font-mono text-fg-muted shrink-0">{s.ms}ms</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
