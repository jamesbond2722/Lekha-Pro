/**
 * PluginListTab.tsx
 * ---------------------------------------------------------------------------
 * Installed plugins list. Shows name / version / capability / last-run status.
 * Actions: enable toggle, uninstall (via ModalShell confirm), run history
 * drawer, "Copy error back to AI" for failed runs.
 *
 * Semantic tokens only; non-data buttons tabIndex={-1}.
 * ---------------------------------------------------------------------------
 */
import React, { useMemo, useState } from 'react';
import { Play, Trash2, Power, Copy, Clock, AlertTriangle } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import type { PluginRow, PluginRunResult } from '../../shared/pluginTypes';

export interface PluginListTabProps {
  plugins: PluginRow[];
  busy?: boolean;
  onToggle: (pluginId: string, isEnabled: boolean) => Promise<void>;
  onUninstall: (pluginId: string) => Promise<void>;
  onRun: (pluginId: string) => Promise<PluginRunResult>;
  onCopyErrorPrompt: (pluginId: string, error: string) => void;
  onOpenHistory: (pluginId: string) => void;
}

const CAPABILITY_LABEL: Record<PluginRow['capability'], string> = {
  custom_report: 'Custom report',
  voucher_rule: 'Voucher rule',
  dashboard_kpi: 'Dashboard KPI',
  export_template: 'Export template',
  reminder_rule: 'Reminder rule',
  import_mapper: 'Import mapper',
  gst_check: 'GST check',
};

function statusTone(status: PluginRow['lastRunStatus']): string {
  switch (status) {
    case 'ok':        return 'text-success bg-success/10';
    case 'truncated': return 'text-warning bg-warning/10';
    case 'timed_out': return 'text-warning bg-warning/10';
    case 'error':     return 'text-danger bg-danger/10';
    case null:        return 'text-fg-muted bg-surface-muted';
    default:          return 'text-fg-muted bg-surface-muted';
  }
}

export const PluginListTab: React.FC<PluginListTabProps> = ({
  plugins, busy, onToggle, onUninstall, onRun, onCopyErrorPrompt, onOpenHistory,
}) => {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [runError, setRunError] = useState<{ pluginId: string; error: string } | null>(null);

  const confirmPlugin = useMemo(
    () => plugins.find((p) => p.id === confirmId) ?? null,
    [plugins, confirmId],
  );

  const handleRun = async (p: PluginRow) => {
    try {
      const result = await onRun(p.id);
      if (result.status === 'error' && result.error) {
        setRunError({ pluginId: p.id, error: result.error });
      } else if (result.status === 'timed_out') {
        setRunError({
          pluginId: p.id,
          error: `Query timed out after ${result.durationMs} ms. Narrow the WHERE clause or add an index hint.`,
        });
      } else if (result.status === 'truncated') {
        setRunError({
          pluginId: p.id,
          error: `Result truncated at ${result.rowCount} rows. Add a WHERE or LIMIT.`,
        });
      }
    } catch (e) {
      setRunError({ pluginId: p.id, error: (e as Error).message });
    }
  };

  if (plugins.length === 0) {
    return (
      <div className="p-4 text-fg-muted text-sm bg-surface-muted rounded">
        No plugins installed yet. Switch to the Install tab to add your first
        declarative plugin — nothing executable, just JSON.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="overflow-auto border border-line rounded bg-surface">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10 bg-surface">
            <tr className="text-fg-muted text-xs border-b border-line">
              <th className="px-2 py-1 text-left">Name</th>
              <th className="px-2 py-1 text-left">Version</th>
              <th className="px-2 py-1 text-left">Capability</th>
              <th className="px-2 py-1 text-left">Last run</th>
              <th className="px-2 py-1 text-left">Enabled</th>
              <th className="px-2 py-1 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {plugins.map((p) => (
              <tr key={p.id} className="border-b border-line">
                <td className="px-2 py-1">
                  <div className="text-fg">{p.name}</div>
                  {p.description && (
                    <div className="text-[10px] text-fg-muted truncate max-w-md">{p.description}</div>
                  )}
                  {p.author && (
                    <div className="text-[10px] text-fg-muted">by {p.author}</div>
                  )}
                </td>
                <td className="px-2 py-1 text-fg-muted tabular-nums">{p.version}</td>
                <td className="px-2 py-1 text-fg-muted text-xs">
                  {CAPABILITY_LABEL[p.capability]}
                </td>
                <td className="px-2 py-1">
                  <span className={`px-1.5 py-0.5 text-[10px] rounded ${statusTone(p.lastRunStatus)}`}>
                    {p.lastRunStatus ?? 'never'}
                  </span>
                  {p.lastRunAt && (
                    <span className="ml-1 text-[10px] text-fg-muted">{p.lastRunAt.slice(0, 16).replace('T', ' ')}</span>
                  )}
                </td>
                <td className="px-2 py-1">
                  <button
                    type="button"
                    tabIndex={-1}
                    disabled={busy}
                    onClick={() => void onToggle(p.id, !p.isEnabled)}
                    className={
                      p.isEnabled
                        ? 'flex items-center gap-1 px-1.5 py-0.5 text-[10px] text-success bg-success/10 rounded'
                        : 'flex items-center gap-1 px-1.5 py-0.5 text-[10px] text-fg-muted bg-surface-muted rounded'
                    }
                  >
                    <Power size={10} />
                    {p.isEnabled ? 'On' : 'Off'}
                  </button>
                </td>
                <td className="px-2 py-1 text-right">
                  <div className="inline-flex gap-1">
                    <button
                      type="button"
                      tabIndex={-1}
                      disabled={busy || !p.isEnabled}
                      onClick={() => void handleRun(p)}
                      className="px-1.5 py-0.5 text-[10px] text-accent bg-accent/10 rounded hover:bg-accent/20 disabled:opacity-50"
                      title="Run now"
                    >
                      <Play size={10} className="inline" /> Run
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => onOpenHistory(p.id)}
                      className="px-1.5 py-0.5 text-[10px] text-fg-muted bg-surface-muted rounded hover:bg-surface"
                      title="Run history"
                    >
                      <Clock size={10} className="inline" />
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => setConfirmId(p.id)}
                      className="px-1.5 py-0.5 text-[10px] text-danger bg-danger/10 rounded hover:bg-danger/20"
                      title="Uninstall"
                    >
                      <Trash2 size={10} className="inline" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Error dialog with "Copy back to AI" */}
      {runError && (
        <div className="border border-line rounded bg-danger/10 p-2 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1 text-xs text-danger font-medium">
              <AlertTriangle size={12} /> Run failed
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                tabIndex={-1}
                onClick={() => onCopyErrorPrompt(runError.pluginId, runError.error)}
                className="flex items-center gap-1 px-2 py-0.5 text-[11px] text-accent bg-accent/10 rounded hover:bg-accent/20"
              >
                <Copy size={11} /> Copy error back to AI
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setRunError(null)}
                className="px-2 py-0.5 text-[11px] text-fg-muted hover:text-fg"
              >
                Dismiss
              </button>
            </div>
          </div>
          <pre className="text-[11px] text-fg bg-surface-muted p-2 rounded overflow-auto max-h-40">
{runError.error}
          </pre>
        </div>
      )}

      {/* Uninstall confirm */}
      <ModalShell
        isOpen={Boolean(confirmPlugin)}
        onDismiss={() => setConfirmId(null)}
        onConfirm={async () => {
          if (confirmPlugin) {
            await onUninstall(confirmPlugin.id);
            setConfirmId(null);
          }
        }}
        header={
          <div className="text-fg">
            Uninstall plugin <span className="text-accent">{confirmPlugin?.name}</span>?
          </div>
        }
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setConfirmId(null)}
              className="px-3 py-1 text-sm text-fg bg-surface-muted border border-line rounded hover:bg-surface"
            >
              Cancel
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={async () => {
                if (confirmPlugin) {
                  await onUninstall(confirmPlugin.id);
                  setConfirmId(null);
                }
              }}
              className="px-3 py-1 text-sm text-danger bg-danger/10 border border-line rounded hover:bg-danger/20"
            >
              Uninstall
            </button>
          </div>
        }
        maxWidthClass="max-w-md"
        dataTestId="plugin-uninstall-confirm"
      >
        <div className="p-3 text-sm text-fg-muted">
          This plugin and its run history will be removed. Existing vouchers
          and reports are not affected — plugin rules and reports are
          recomputed at view-time.
        </div>
      </ModalShell>
    </div>
  );
};
