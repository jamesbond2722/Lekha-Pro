/**
 * PluginPromptTab.tsx
 * ---------------------------------------------------------------------------
 * UI for generating deterministic prompts to paste into an AI chat:
 *   - scaffold: describe an idea, get a scaffold prompt
 *   - fix_error: pick a failing plugin (or paste JSON) + issues, get a fix prompt
 *   - extend: pick an existing plugin + describe an extension
 *
 * The prompt builder itself is pure and lives in pluginPromptBuilder.ts.
 * This component only collects inputs, calls `onBuildPrompt`, and shows the
 * result with a "Copy to clipboard" button + a save-to-history option.
 *
 * Semantic tokens only; non-data buttons tabIndex={-1}.
 * ---------------------------------------------------------------------------
 */
import React, { useState } from 'react';
import { Copy, Save, RefreshCw } from 'lucide-react';
import type { PluginRow, PromptKind } from '../../../shared/pluginTypes';

export interface PluginPromptTabProps {
  plugins: PluginRow[];
  busy?: boolean;
  onBuildPrompt: (args: {
    kind: PromptKind;
    userIdea?: string;
    manifestJson?: string;
    errorMessage?: string;
  }) => Promise<string>;
  onSavePrompt: (promptText: string, kind: PromptKind, pluginId?: string) => Promise<void>;
}

const KIND_LABELS: Record<PromptKind, string> = {
  scaffold: 'Scaffold a new plugin',
  fix_error: 'Fix a failing plugin',
  extend: 'Extend an existing plugin',
};

export const PluginPromptTab: React.FC<PluginPromptTabProps> = ({
  plugins, busy, onBuildPrompt, onSavePrompt,
}) => {
  const [kind, setKind] = useState<PromptKind>('scaffold');
  const [idea, setIdea] = useState('');
  const [pluginId, setPluginId] = useState<string>('');
  const [manifestJson, setManifestJson] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [promptText, setPromptText] = useState('');
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  const build = async () => {
    setPromptText('');
    setCopied(false);
    setSaved(false);
    const manifestForKind =
      (kind === 'fix_error' || kind === 'extend') && pluginId
        ? plugins.find((p) => p.id === pluginId)?.payloadJson
        : manifestJson.trim() || undefined;
    const text = await onBuildPrompt({
      kind,
      userIdea: idea.trim() || undefined,
      manifestJson: manifestForKind,
      errorMessage: errorMessage.trim() || undefined,
    });
    setPromptText(text);
  };

  const copy = async () => {
    if (!promptText) return;
    try {
      await navigator.clipboard.writeText(promptText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const save = async () => {
    if (!promptText) return;
    await onSavePrompt(promptText, kind, pluginId || undefined);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1500);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        {(Object.keys(KIND_LABELS) as PromptKind[]).map((k) => (
          <button
            key={k}
            type="button"
            tabIndex={-1}
            onClick={() => { setKind(k); setPromptText(''); setCopied(false); setSaved(false); }}
            className={
              kind === k
                ? 'px-2 py-1 text-xs text-fg bg-surface-muted border border-line rounded'
                : 'px-2 py-1 text-xs text-fg-muted bg-surface border border-line rounded hover:bg-surface-muted'
            }
          >
            {KIND_LABELS[k]}
          </button>
        ))}
      </div>

      <div className="border border-line rounded bg-surface p-3 space-y-2">
        {kind === 'scaffold' && (
          <label className="block text-xs text-fg-muted">
            Describe the plugin idea
            <textarea
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              rows={4}
              placeholder="e.g. A KPI that shows total GST paid this quarter by tax head"
              className="mt-1 w-full px-2 py-1 text-sm text-fg bg-surface border border-line rounded resize-none"
            />
          </label>
        )}

        {(kind === 'fix_error' || kind === 'extend') && (
          <>
            <label className="block text-xs text-fg-muted">
              Pick a plugin
              <select
                value={pluginId}
                onChange={(e) => { setPluginId(e.target.value); setManifestJson(''); }}
                className="mt-1 w-full px-2 py-1 text-sm text-fg bg-surface border border-line rounded"
              >
                <option value="">â€” select or paste JSON below â€”</option>
                {plugins.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} Â· v{p.version} Â· {p.capability}
                  </option>
                ))}
              </select>
            </label>
            {!pluginId && (
              <label className="block text-xs text-fg-muted">
                Or paste the plugin JSON
                <textarea
                  value={manifestJson}
                  onChange={(e) => setManifestJson(e.target.value)}
                  rows={6}
                  placeholder='{ "schemaVersion": "1.0", ... }'
                  className="mt-1 w-full px-2 py-1 text-xs text-fg bg-surface border border-line rounded resize-none font-mono"
                />
              </label>
            )}
          </>
        )}

        {kind === 'fix_error' && (
          <label className="block text-xs text-fg-muted">
            Error message (optional)
            <textarea
              value={errorMessage}
              onChange={(e) => setErrorMessage(e.target.value)}
              rows={3}
              placeholder="Paste the validator or runtime error here"
              className="mt-1 w-full px-2 py-1 text-xs text-fg bg-surface border border-line rounded resize-none font-mono"
            />
          </label>
        )}

        {kind === 'extend' && (
          <label className="block text-xs text-fg-muted">
            What do you want to add or change?
            <textarea
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              rows={3}
              placeholder="e.g. Add a parameter for fiscal year"
              className="mt-1 w-full px-2 py-1 text-sm text-fg bg-surface border border-line rounded resize-none"
            />
          </label>
        )}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            tabIndex={-1}
            onClick={build}
            disabled={busy}
            className="flex items-center gap-1 px-2 py-1 text-xs text-accent bg-accent/10 rounded hover:bg-accent/20 disabled:opacity-50"
          >
            <RefreshCw size={12} /> Build prompt
          </button>
        </div>
      </div>

      {promptText && (
        <div className="border border-line rounded bg-surface p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-sm text-fg font-medium">Generated prompt</div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                tabIndex={-1}
                onClick={copy}
                className="flex items-center gap-1 px-2 py-0.5 text-[11px] text-accent bg-accent/10 rounded hover:bg-accent/20"
              >
                <Copy size={11} /> {copied ? 'Copied!' : 'Copy to clipboard'}
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={save}
                className="flex items-center gap-1 px-2 py-0.5 text-[11px] text-fg-muted hover:text-accent"
              >
                <Save size={11} /> {saved ? 'Saved' : 'Save to history'}
              </button>
            </div>
          </div>
          <pre className="text-[11px] text-fg bg-surface-muted p-2 rounded overflow-auto max-h-72 whitespace-pre-wrap">
{promptText}
          </pre>
          <div className="text-[10px] text-fg-muted">
            Prompts are deterministic. The same inputs produce the same output â€”
            you can diff two prompts safely, and save a version to compare later.
          </div>
        </div>
      )}
    </div>
  );
};
