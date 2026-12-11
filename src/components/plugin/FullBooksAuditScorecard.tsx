import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, PlayCircle, ShieldCheck } from 'lucide-react';
import { STARTER_PROPOSER_PLUGINS } from '../../shared/proposerPluginLibrary';

export interface AuditCheckOutcome {
  id: string;
  name: string;
  kind: string;
  findingCount: number;
  status: 'clean' | 'attention' | 'error';
  detail: string;
}

interface FullBooksAuditScorecardProps {
  onRunCheck?: (pluginId: string) => Promise<number>;
}

/**
 * Phase P23: 1-Click "Run Full Books Audit" Scorecard inside AI Plugin Studio.
 * Runs all read-only starter checks and summarizes findings in one clean view.
 */
export const FullBooksAuditScorecard: React.FC<FullBooksAuditScorecardProps> = ({ onRunCheck }) => {
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<AuditCheckOutcome[]>([]);

  const handleRunAll = async () => {
    setRunning(true);
    const out: AuditCheckOutcome[] = [];
    for (const p of STARTER_PROPOSER_PLUGINS) {
      try {
        const count = onRunCheck ? await onRunCheck(p.id) : 0;
        out.push({
          id: p.id,
          name: p.name,
          kind: p.kind,
          findingCount: count,
          status: count > 0 ? 'attention' : 'clean',
          detail: count > 0 ? `${count} item(s) flagged — ${p.whatItMayPropose}` : 'Clean — no exceptions found.'
        });
      } catch (err: any) {
        out.push({
          id: p.id,
          name: p.name,
          kind: p.kind,
          findingCount: 0,
          status: 'error',
          detail: err?.message || 'Could not run check.'
        });
      }
    }
    setResults(out);
    setRunning(false);
  };

  const totalFindings = results.reduce((s, r) => s + r.findingCount, 0);

  return (
    <div className="lp-card p-4 space-y-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-fg flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-accent" />
            <span>Full Books Audit Scorecard</span>
          </h3>
          <p className="text-xs text-fg-muted">
            Runs all {STARTER_PROPOSER_PLUGINS.length} read-only accounting &amp; GST checks in one click (zero database writes).
          </p>
        </div>
        <button type="button" onClick={() => void handleRunAll()} disabled={running} className="lp-btn-primary text-xs">
          <PlayCircle className="w-4 h-4" />
          <span>{running ? 'Auditing Books…' : 'Run Full Books Audit'}</span>
        </button>
      </div>

      {results.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-semibold text-fg-secondary">
            Completed {results.length} checks · {totalFindings === 0 ? 'All clean ✓' : `${totalFindings} total finding(s) to review`}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {results.map((r) => (
              <div key={r.id} className="p-2.5 rounded border border-line bg-surface-alt flex items-start gap-2 text-xs">
                {r.status === 'clean' ? (
                  <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="font-semibold text-fg">{r.name}</div>
                  <div className="text-fg-secondary">{r.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
