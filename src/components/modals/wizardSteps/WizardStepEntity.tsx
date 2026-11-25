import React from 'react';
import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { WizardData } from './WizardSteps';
import {
  isEntityCreatable,
  readinessLabel,
  type GroupedEntities
} from '../../../shared/entityReadiness';

interface Props {
  data: WizardData;
  updateData: (fields: Partial<WizardData>) => void;
  grouped: GroupedEntities[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

function ReadinessChip({ status }: { status: string }) {
  const { text, tone } = readinessLabel(status as any);
  const classes =
    tone === 'success'
      ? 'border-success text-success'
      : tone === 'warning'
        ? 'border-warning text-warning'
        : 'border-line text-fg-muted';
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'warning' ? AlertCircle : Clock;

  return (
    <span className={`inline-flex items-center gap-1 border rounded px-1.5 py-0.5 text-xs ${classes}`}>
      <Icon className="w-3 h-3" />
      {text}
    </span>
  );
}

/** Step 1: every organisation type, grouped, each with its proved readiness. */
export const StepEntity: React.FC<Props> = ({
  data,
  updateData,
  grouped,
  loading,
  error,
  onRetry
}) => {
  if (loading) {
    return <div className="text-xs text-fg-muted">Reading the organisation types…</div>;
  }

  if (error) {
    return (
      <div className="border border-danger text-danger rounded p-3 text-xs space-y-2">
        <div className="flex items-center space-x-2">
          <AlertCircle className="w-4 h-4" />
          <span>The organisation types could not be read.</span>
        </div>
        <p>{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="h-8 px-3 rounded bg-accent text-accent-fg font-bold"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-fg-muted">
        The label on each type comes from a real test: a company of that type is created and
        checked. Coming soon types are shown so you know what is planned, but they cannot be
        created yet.
      </p>

      {grouped.map((section) => (
        <div key={section.group.key} className="space-y-2">
          <div className="text-xs font-bold text-fg-secondary">{section.group.title}</div>
          <div className="grid grid-cols-2 gap-2.5">
            {section.entries.map((entry) => {
              const creatable = isEntityCreatable(entry);
              const selected = data.entityType === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  disabled={!creatable}
                  onClick={() => updateData({ entityType: entry.id as WizardData['entityType'] })}
                  title={
                    creatable
                      ? entry.label
                      : `${entry.label} is not ready yet and cannot be created.`
                  }
                  className={`p-2.5 text-left rounded-lg border transition ${
                    selected
                      ? 'border-accent bg-surface text-fg'
                      : creatable
                        ? 'border-line bg-app text-fg hover:border-accent'
                        : 'border-line bg-app text-fg-muted opacity-70 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-xs">{entry.label}</span>
                    <ReadinessChip status={entry.status} />
                  </div>
                  {entry.capitalLabel && (
                    <p className="text-xs text-fg-muted mt-1">{entry.capitalLabel}</p>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};
