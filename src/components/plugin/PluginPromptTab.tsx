import { saveTextFileWithPicker } from '../../utils/fileSaveHelper';
import { copyText } from '../../utils/copyText';
import React, { useMemo, useState } from 'react';
import { Copy, Download, Save } from 'lucide-react';
import type { PluginRow, PromptKind } from '../../shared/pluginTypes';
import { buildPluginPrompt } from '../../shared/pluginPromptBuilder';
import { useApp } from '../../context/AppContext';

export interface PluginPromptTabProps {
  plugins: PluginRow[];
  busy?: boolean;
  onBuildPrompt?: (args: {
    kind: PromptKind;
    userIdea?: string;
    manifestJson?: string;
    errorMessage?: string;
  }) => Promise<string>;
  onSavePrompt: (promptText: string, kind: PromptKind, pluginId?: string) => Promise<void>;
}

const KIND_LABELS: Record<PromptKind, string> = {
  scaffold: 'Create new plugin',
  fix_error: 'Fix an error',
  extend: 'Change existing plugin',
};

export const PluginPromptTab: React.FC<PluginPromptTabProps> = ({
  plugins, onSavePrompt,
}) => {
  const { ledgers = [] } = useApp();
  const [kind, setKind] = useState<PromptKind>('scaffold');
  const [idea, setIdea] = useState('');
  const [pluginId, setPluginId] = useState<string>('');
  const [manifestJson, setManifestJson] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [includeStructureHints, setIncludeStructureHints] = useState(true);
  const [includeLedgerNames, setIncludeLedgerNames] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  const selectedManifestJson =
    (kind === 'fix_error' || kind === 'extend') && pluginId
      ? plugins.find((p) => p.id === pluginId)?.payloadJson
      : manifestJson.trim() || undefined;

  const fullBrief = useMemo(
    () =>
      buildPluginPrompt({
        kind,
        userIdea: idea,
        rawJson: selectedManifestJson,
        errorMessage: errorMessage.trim() || undefined,
        includeStructureHints,
        ledgerNamesOptIn: includeLedgerNames ? ledgers.map((l) => l.name) : undefined,
      }),
    [kind, idea, selectedManifestJson, errorMessage, includeStructureHints, includeLedgerNames, ledgers]
  );

  const handleCopy = async () => {
    try {
      await copyText(fullBrief);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadMd = () => {
    void saveTextFileWithPicker({
      suggestedFileName: 'LekhaPro_AI_Brief.md',
      content: fullBrief,
      category: 'general',
      mimeType: 'text/markdown;charset=utf-8',
      title: 'Save AI Plugin Brief',
      filters: [{ name: 'Markdown Files (*.md)', extensions: ['md'] }],
    });
  };

  const handleSave = async () => {
    await onSavePrompt(fullBrief, kind, pluginId || undefined);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1500);
  };

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {(Object.keys(KIND_LABELS) as PromptKind[]).map((k) => (
            <button
              key={k}
              type="button"
              tabIndex={-1}
              onClick={() => { setKind(k); setCopied(false); setSaved(false); }}
              className={
                kind === k
                  ? 'px-2.5 py-1 rounded bg-accent text-accent-fg font-semibold'
                  : 'px-2.5 py-1 rounded bg-surface border border-line text-fg-muted hover:text-fg'
              }
            >
              {KIND_LABELS[k]}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="px-3 py-1 rounded bg-accent text-accent-fg font-semibold inline-flex items-center gap-1"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{copied ? 'Copied AI Brief!' : 'Copy AI Brief'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadMd}
            className="px-2.5 py-1 rounded border border-line bg-surface hover:border-accent inline-flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" /> Save as .md file
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            className="px-2.5 py-1 rounded border border-line bg-surface hover:border-accent inline-flex items-center gap-1"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saved ? 'Saved' : 'Save History'}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 p-2 rounded border border-line bg-surface">
        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={includeStructureHints}
            onChange={(e) => setIncludeStructureHints(e.target.checked)}
          />
          <span>Include voucher types &amp; account group names (structure only, zero company numbers)</span>
        </label>
        <label className="inline-flex items-center gap-1.5 cursor-pointer text-warning">
          <input
            type="checkbox"
            checked={includeLedgerNames}
            onChange={(e) => setIncludeLedgerNames(e.target.checked)}
          />
          <span>Include my ledger names (sends party/account names to the external AI)</span>
        </label>
      </div>

      {(kind === 'fix_error' || kind === 'extend') && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <select
            value={pluginId}
            onChange={(e) => setPluginId(e.target.value)}
            aria-label="Select installed plugin"
            className="rounded border border-line bg-surface px-2.5 py-1.5"
          >
            <option value="">-- Choose installed plugin (or paste JSON below) --</option>
            {plugins.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({p.version})</option>
            ))}
          </select>
          {kind === 'fix_error' && (
            <input
              type="text"
              value={errorMessage}
              onChange={(e) => setErrorMessage(e.target.value)}
              placeholder="Paste the error message shown by LekhaPro..."
              className="rounded border border-line bg-surface px-2.5 py-1.5"
            />
          )}
          {!pluginId && (
            <textarea
              rows={4}
              value={manifestJson}
              onChange={(e) => setManifestJson(e.target.value)}
              placeholder="Or paste plugin JSON here..."
              className="md:col-span-2 rounded border border-line bg-surface p-2 font-mono"
            />
          )}
        </div>
      )}

      <div className="bg-surface border border-line rounded-lg p-3 space-y-1.5">
        <label className="font-semibold text-fg block">
          Part 2 — Describe what you want (in English, Hindi, or any language)
        </label>
        <textarea
          rows={3}
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          placeholder='e.g. "Show me month-wise sales for each customer with GST total" or "Warn if a Sales invoice has discount > 10%"'
          className="w-full rounded border border-line bg-app p-2"
        />
      </div>

      <div className="bg-surface border border-line rounded-lg p-3 space-y-1.5">
        <div className="flex items-center justify-between text-fg-muted">
          <span className="font-semibold text-fg">Combined AI Brief Preview (Part 1 + Part 2)</span>
          <span>{fullBrief.length} characters</span>
        </div>
        <pre className="max-h-64 overflow-auto p-2.5 rounded bg-app border border-line text-[11px] font-mono whitespace-pre-wrap">
          {fullBrief}
        </pre>
      </div>
    </div>
  );
};
