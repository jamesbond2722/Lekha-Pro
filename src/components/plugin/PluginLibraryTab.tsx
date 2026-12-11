import React, { useState } from 'react';
import { Download, CheckCircle2, ShieldCheck } from 'lucide-react';
import { STARTER_PLUGIN_LIBRARY } from '../../shared/starterPluginLibrary';
import type { PluginRow } from '../../shared/pluginTypes';

interface PluginLibraryTabProps {
  installedPlugins: PluginRow[];
  onInstallManifest: (rawJson: string) => Promise<{ ok: boolean; error?: string }>;
}

export const PluginLibraryTab: React.FC<PluginLibraryTabProps> = ({
  installedPlugins,
  onInstallManifest,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const installedNames = new Set(installedPlugins.map((p) => p.name.toLowerCase()));

  const handleInstall = async (id: string, name: string, manifest: unknown) => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      const res = await onInstallManifest(JSON.stringify(manifest, null, 2));
      if (res.ok) {
        setNotice(`Installed "${name}". Open Installed or Report Runner to use it.`);
      } else {
        setError(res.error || `Could not install "${name}".`);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-bold text-fg">Ready-Made Offline Plugin Library (10 Templates)</div>
          <div className="text-fg-muted">
            One-click validated reports, reminders, GST checks, and templates. Read-only and 100% offline.
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-success/10 text-success text-[11px] font-semibold">
          <ShieldCheck className="w-3.5 h-3.5" /> Cannot modify or delete books
        </span>
      </div>

      {notice && <div className="p-2 rounded bg-success/10 text-success">{notice}</div>}
      {error && <div className="p-2 rounded bg-danger/10 text-danger">{error}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {STARTER_PLUGIN_LIBRARY.map((entry) => {
          const already = installedNames.has(entry.manifest.name.toLowerCase());
          return (
            <div key={entry.id} className="border border-line rounded-lg bg-surface p-3 flex flex-col justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-fg">{entry.manifest.name}</span>
                  <span className="px-1.5 py-0.5 rounded bg-surface-subtle text-[10px] text-fg-muted">
                    {entry.category}
                  </span>
                </div>
                <p className="text-fg-muted">{entry.manifest.description}</p>
                {entry.manifest.dataItReads && (
                  <div className="text-[11px] text-fg-secondary">
                    Reads: <span className="text-fg-muted">{entry.manifest.dataItReads}</span>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-line flex items-center justify-between">
                <span className="text-[10px] font-mono text-fg-muted">{entry.manifest.capability}</span>
                {already ? (
                  <span className="inline-flex items-center gap-1 text-success font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Installed
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === entry.id}
                    onClick={() => void handleInstall(entry.id, entry.manifest.name, entry.manifest)}
                    className="px-2.5 py-1 rounded bg-accent text-accent-fg font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{busyId === entry.id ? 'Installing...' : 'Install'}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
