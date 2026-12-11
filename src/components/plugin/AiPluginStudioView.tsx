/**
 * AiPluginStudioView.tsx
 * ---------------------------------------------------------------------------
 * Top-level AI & User Plugins Studio. Composes the four tabs:
 *   List     -  installed plugins with enable toggle + uninstall + run
 *   Install  -  paste/upload a .lekhaplugin.json, validate, install
 *   Prompt   -  build a deterministic scaffold / fix_error / extend prompt
 *   Runner   -  run a custom_report plugin and export CSV
 *
 * Owns the current plugin list state. Delegates every mutation through the
 * `api` prop (from `usePluginApi`). No direct IPC, no direct DB.
 *
 * Semantic tokens only; non-data buttons tabIndex={-1}.
 * ---------------------------------------------------------------------------
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { PluginListTab } from './PluginListTab';
import { PluginLibraryTab } from './PluginLibraryTab';
import { PluginInstallTab } from './PluginInstallTab';
import { PluginPromptTab } from './PluginPromptTab';
import { PluginReportRunnerView } from './PluginReportRunnerView';
import { PluginSandboxSplitView } from './PluginSandboxSplitView';
import { FullBooksAuditScorecard } from './FullBooksAuditScorecard';
import type { PluginApi } from './usePluginApi';
import type { PluginRow, PluginRunResult } from '../../shared/pluginTypes';

export type TabId = 'list' | 'library' | 'install' | 'prompt' | 'runner' | 'sandbox' | 'audit';

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'list',    label: 'Installed' },
  { id: 'library', label: 'Starter Library (10)' },
  { id: 'install', label: 'Install' },
  { id: 'prompt',  label: 'AI Prompt' },
  { id: 'runner',  label: 'Report Runner' },
  { id: 'sandbox', label: 'Impact Sandbox' },
  { id: 'audit',   label: 'Books Audit' },
];

export interface AiPluginStudioViewProps {
  api: PluginApi;
  formatPaise: (paise: number) => string;
  forcedTab?: TabId;
}

export const AiPluginStudioView: React.FC<AiPluginStudioViewProps> = ({
  api, formatPaise, forcedTab,
}) => {
  const [tab, setTab] = useState<TabId>(forcedTab ?? 'list');
  const activeTab = forcedTab ?? tab;
  const [plugins, setPlugins] = useState<PluginRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyPluginId, setHistoryPluginId] = useState<string | null>(null);
  const [history, setHistory] = useState<Array<Record<string, unknown>>>([]);
  const [selectedRunnerId, setSelectedRunnerId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      setPlugins(await api.list());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [api]);

  useEffect(() => { void reload(); }, [reload]);

  const handleToggle = useCallback(async (pluginId: string, isEnabled: boolean) => {
    await api.toggle(pluginId, isEnabled);
    await reload();
  }, [api, reload]);

  const handleUninstall = useCallback(async (pluginId: string) => {
    await api.uninstall(pluginId);
    if (selectedRunnerId === pluginId) setSelectedRunnerId(null);
    await reload();
  }, [api, reload, selectedRunnerId]);

  const handleRun = useCallback(async (pluginId: string): Promise<PluginRunResult> => {
    setSelectedRunnerId(pluginId);
    const result = await api.run(pluginId);
    // Refresh list so the last-run status updates on the list tab.
    void reload();
    return result;
  }, [api, reload]);

  const handleInstall = useCallback(async (rawPayload: string) => {
    const result = await api.install(rawPayload);
    if (result.ok) await reload();
    return result;
  }, [api, reload]);

  const handleValidate = useCallback(
    (rawPayload: string) => api.validate(rawPayload),
    [api],
  );

  const handleOpenHistory = useCallback(async (pluginId: string) => {
    setHistoryPluginId(pluginId);
    try {
      setHistory(await api.runHistory(pluginId, 20));
    } catch {
      setHistory([]);
    }
  }, [api]);

  const handleCopyError = useCallback(
    (pluginId: string, error: string) => {
      void api.copyErrorPrompt(pluginId, error);
    },
    [api],
  );

  const runnerPlugin = useMemo(
    () => plugins.find((p) => p.id === selectedRunnerId) ?? null,
    [plugins, selectedRunnerId],
  );

  const customReportPlugins = useMemo(
    () => plugins.filter((p) => p.capability === 'custom_report' && p.isEnabled),
    [plugins],
  );

  return (
    <div className={forcedTab ? 'space-y-3' : 'p-3 space-y-3'}>
      {!forcedTab && (
        <>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-base text-fg font-medium">AI &amp; User Plugins Studio</div>
              <div className="text-[11px] text-fg-muted">
                Declarative JSON plugins only. Nothing executable. No network calls.
              </div>
            </div>
            <div className="flex items-center gap-2">
              {error && (
                <span className="text-[11px] text-danger bg-danger/10 px-2 py-0.5 rounded">{error}</span>
              )}
              <button
                type="button"
                tabIndex={-1}
                onClick={reload}
                disabled={busy}
                className="px-2 py-1 text-xs text-fg-muted hover:text-accent disabled:opacity-50"
              >
                Refresh
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 border-b border-line">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                tabIndex={-1}
                onClick={() => setTab(t.id)}
                className={
                  activeTab === t.id
                    ? 'px-2 py-1 text-xs text-fg bg-surface-muted border-b-2 border-accent'
                    : 'px-2 py-1 text-xs text-fg-muted hover:text-fg'
                }
              >
                {t.label}
              </button>
            ))}
          </div>
        </>
      )}

      {forcedTab && error && (
        <div className="text-[11px] text-danger bg-danger/10 px-2 py-1 rounded">{error}</div>
      )}

      {activeTab === 'list' && (
        <>
          <PluginListTab
            plugins={plugins}
            busy={busy}
            onToggle={handleToggle}
            onUninstall={handleUninstall}
            onRun={handleRun}
            onCopyErrorPrompt={handleCopyError}
            onOpenHistory={handleOpenHistory}
          />
          {runnerPlugin && (
            <div className="border-t border-line pt-3">
              <PluginReportRunnerView
                plugin={runnerPlugin}
                formatPaise={formatPaise}
                busy={busy}
                onRun={async (id, params) => api.run(id, params)}
                onCopyErrorPrompt={handleCopyError}
              />
            </div>
          )}
        </>
      )}

      {activeTab === 'library' && (
        <PluginLibraryTab installedPlugins={plugins} onInstallManifest={handleInstall} />
      )}
      {activeTab === 'install' && (
        <PluginInstallTab
          busy={busy}
          onValidate={handleValidate}
          onInstall={handleInstall}
          onCopyToAi={(rawPayload, _issues) => {
            void api.buildPrompt({ kind: 'fix_error', manifestJson: rawPayload });
          }}
        />
      )}

      {activeTab === 'prompt' && (
        <PluginPromptTab
          plugins={plugins}
          busy={busy}
          onBuildPrompt={(args) => api.buildPrompt(args)}
          onSavePrompt={async (text, kind, pluginId) => {
            await api.savePrompt(text, kind, pluginId);
          }}
        />
      )}

      {activeTab === 'audit' && (
        <FullBooksAuditScorecard
          onRunCheck={async (pluginId) => {
            const res = await api.run(pluginId);
            return Array.isArray(res.rows) ? res.rows.length : 0;
          }}
        />
      )}

      {activeTab === 'sandbox' && (
        runnerPlugin ? (
          <PluginSandboxSplitView
            plugin={runnerPlugin}
            onRun={(id) => api.run(id)}
          />
        ) : (
          <div className="p-4 text-xs text-fg-muted">No enabled report/proposer add-on selected.</div>
        )
      )}

      {activeTab === 'runner' && (
        <div className="space-y-2">
          {customReportPlugins.length === 0 ? (
            <div className="p-3 text-fg-muted text-sm bg-surface-muted rounded">
              No enabled <span className="text-accent">custom_report</span> plugins.
              Install one or enable an existing one from the Installed tab.
            </div>
          ) : (
            <>
              <label className="block text-xs text-fg-muted">
                Report plugin
                <select
                  value={selectedRunnerId ?? ''}
                  onChange={(e) => setSelectedRunnerId(e.target.value || null)}
                  className="mt-0.5 w-full px-2 py-1 text-sm text-fg bg-surface border border-line rounded"
                >
                  <option value=""> -  choose  - </option>
                  {customReportPlugins.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} - v{p.version}
                    </option>
                  ))}
                </select>
              </label>
              {runnerPlugin && (
                <PluginReportRunnerView
                  plugin={runnerPlugin}
                  formatPaise={formatPaise}
                  busy={busy}
                  onRun={async (id, params) => api.run(id, params)}
                  onCopyErrorPrompt={handleCopyError}
                />
              )}
            </>
          )}
        </div>
      )}

      {historyPluginId && history.length > 0 && (
        <div className="border border-line rounded bg-surface p-2">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-fg-muted">Run history</span>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => { setHistoryPluginId(null); setHistory([]); }}
              className="text-[11px] text-fg-muted hover:text-fg"
            >
              Close
            </button>
          </div>
          <div className="max-h-48 overflow-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 z-10 bg-surface">
                <tr className="text-fg-muted border-b border-line">
                  <th className="px-1 py-1 text-left">Started</th>
                  <th className="px-1 py-1 text-right">Duration</th>
                  <th className="px-1 py-1 text-right">Rows</th>
                  <th className="px-1 py-1 text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h, i) => (
                  <tr key={i} className="border-b border-line">
                    <td className="px-1 py-1 text-fg-muted">{String(h.started_at ?? '').slice(0, 16).replace('T', ' ')}</td>
                    <td className="px-1 py-1 text-right tabular-nums">{String(h.duration_ms ?? '')} ms</td>
                    <td className="px-1 py-1 text-right tabular-nums">{String(h.row_count ?? '')}</td>
                    <td className="px-1 py-1 text-fg-muted">{String(h.status ?? '')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
