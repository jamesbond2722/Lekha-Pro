import React, { useRef, useState } from 'react';
import { Upload, ShieldCheck, AlertTriangle, CheckCircle2, Copy } from 'lucide-react';
import {
  MAX_PLUGIN_BYTES,
  type ValidationIssue,
  type ValidationResult,
} from '../../shared/pluginTypes';

export interface PluginInstallTabProps {
  busy?: boolean;
  onValidate: (rawPayload: string) => Promise<ValidationResult>;
  onInstall: (rawPayload: string) => Promise<{ ok: boolean; pluginId?: string; issues?: ValidationIssue[]; error?: string }>;
  onCopyToAi: (rawPayload: string, issues: ValidationIssue[]) => void;
}

export const PluginInstallTab: React.FC<PluginInstallTabProps> = ({
  busy, onValidate, onInstall, onCopyToAi,
}) => {
  const [rawJson, setRawJson] = useState('');
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [installMsg, setInstallMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const byteLen = new Blob([rawJson]).size;
  const overCap = byteLen > MAX_PLUGIN_BYTES;

  const handleFile = async (file: File) => {
    setError(null);
    setInstallMsg(null);
    setValidation(null);
    if (file.size > MAX_PLUGIN_BYTES) {
      setError(`File is ${file.size} bytes, exceeding the ${MAX_PLUGIN_BYTES}-byte cap.`);
      return;
    }
    try {
      setRawJson(await file.text());
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const validate = async () => {
    setError(null);
    setInstallMsg(null);
    try {
      const result = await onValidate(rawJson);
      setValidation(result);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const install = async () => {
    setError(null);
    setInstallMsg(null);
    try {
      const result = await onInstall(rawJson);
      if (result.ok) {
        setInstallMsg(`Enabled "${validation?.manifest?.name || 'Plugin'}". Switch to Installed or Report Runner to run it.`);
        setRawJson('');
        setValidation(null);
      } else {
        setValidation({
          ok: false,
          issues: result.issues ?? [],
          manifest: null,
          payloadHash: '',
          byteLength: byteLen,
        });
        setError(result.error ?? 'Install failed.');
      }
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const canInstall = validation?.ok === true && !overCap && !busy;

  return (
    <div className="space-y-3 text-xs">
      <div className="border border-line rounded-lg bg-surface p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm text-fg font-semibold">1. Paste or Drop Plugin JSON (.lekhaplugin.json)</div>
            <div className="text-fg-muted">Paste the JSON reply from your AI chatbot, then run Check &amp; Review.</div>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".json,.lekhaplugin.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              tabIndex={-1}
              onClick={() => fileRef.current?.click()}
              className="px-2.5 py-1 rounded border border-line bg-app hover:border-accent inline-flex items-center gap-1"
            >
              <Upload className="w-3.5 h-3.5" /> Choose File
            </button>
          </div>
        </div>

        <textarea
          rows={8}
          value={rawJson}
          onChange={(e) => {
            setRawJson(e.target.value);
            setValidation(null);
            setInstallMsg(null);
          }}
          placeholder='Paste {"schemaVersion": "1.1", ...} here'
          className="w-full rounded border border-line bg-app p-2 font-mono text-xs"
        />

        <div className="flex items-center justify-between">
          <span className={overCap ? 'text-danger font-semibold' : 'text-fg-muted'}>
            Size: {byteLen} / {MAX_PLUGIN_BYTES} bytes
          </span>
          <button
            type="button"
            disabled={busy || !rawJson.trim() || overCap}
            onClick={() => void validate()}
            className="px-3 py-1 rounded bg-accent text-accent-fg font-semibold disabled:opacity-50"
          >
            2. Check &amp; Review
          </button>
        </div>
      </div>

      {error && <div className="p-2.5 rounded bg-danger/10 text-danger">{error}</div>}
      {installMsg && <div className="p-2.5 rounded bg-success/10 text-success">{installMsg}</div>}

      {validation && !validation.ok && (
        <div className="border border-danger/40 rounded-lg bg-surface p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="font-bold text-danger flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              <span>Plugin Check Failed ({validation.issues.length} issue{validation.issues.length === 1 ? '' : 's'})</span>
            </div>
            <button
              type="button"
              onClick={() => onCopyToAi(rawJson, validation.issues)}
              className="px-2.5 py-1 rounded bg-accent text-accent-fg font-semibold inline-flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" /> Copy a fix request for my AI
            </button>
          </div>
          <ul className="list-disc list-inside space-y-1 text-fg-muted">
            {validation.issues.map((iss, idx) => (
              <li key={idx}>
                <strong className="text-fg">{iss.path}:</strong> {iss.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {validation && validation.ok && validation.manifest && (
        <div className="border border-success/40 rounded-lg bg-surface p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
            <div className="font-bold text-fg flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-success" />
              <span>3. Security &amp; Plain-English Review: {validation.manifest.name}</span>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-success/10 text-success text-[11px] font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" /> It cannot change your books
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-app p-2.5 rounded border border-line">
            <div>
              <div className="text-fg-muted">What this plugin does</div>
              <div className="font-medium text-fg">
                {validation.manifest.whatItDoes || validation.manifest.description || validation.manifest.name}
              </div>
            </div>
            <div>
              <div className="text-fg-muted">Data it reads</div>
              <div className="font-medium text-fg">
                {validation.manifest.dataItReads || `Read-only (${validation.manifest.capability})`}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!canInstall}
              onClick={() => void install()}
              className="px-4 py-1.5 rounded bg-accent text-accent-fg font-semibold disabled:opacity-50"
            >
              4. Enable Plugin
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
