/**
 * PluginInstallTab.tsx
 * ---------------------------------------------------------------------------
 * Install flow for a declarative `.lekhaplugin.json` plugin:
 *  1. Paste JSON or upload a file (64 KB cap surfaced early).
 *  2. Validate via the `pluginValidate` IPC (delegates to pluginValidator).
 *  3. Show ValidationResult â€” dangerous issues block install.
 *  4. Install via `pluginInstall` IPC (re-validates inside the router).
 *
 * Semantic tokens only; non-data buttons tabIndex={-1}.
 * ---------------------------------------------------------------------------
 */
import React, { useRef, useState } from 'react';
import { Upload, ShieldCheck, AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  MAX_PLUGIN_BYTES,
  type ValidationIssue,
  type ValidationResult,
} from '../../../shared/pluginTypes';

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
        setInstallMsg(`Installed (id ${result.pluginId?.slice(0, 8) ?? ''}). Switch to the List tab to run it.`);
        setRawJson('');
        setValidation(null);
      } else {
        setValidation({
          ok: false,
          issues: result.issues ?? [],
          manifest: null,
          payloadHash: '',
          byteLength: new Blob([rawJson]).size,
        });
        setError(result.error ?? 'Install failed.');
      }
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const dangerCount = validation?.issues.filter((i) => i.severity === 'danger').length ?? 0;
  const canInstall = validation?.ok === true && !overCap && !busy;

  return (
    <div className="space-y-3">
      <div className="border border-line rounded bg-surface p-3 space-y-2">
        <div className="flex items-center justify-between">
          <div className="text-sm text-fg font-medium">Install a plugin</div>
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
              className="flex items-center gap-1 px-2 py-1 text-xs text-accent bg-accent/10 rounded hover:bg-accent/20"
            >
              <Upload size={12} /> Choose .lekhaplugin.json
            </button>
          </div>
        </div>
        <div className="text-[11px] text-fg-muted">
          Plugins are strictly declarative JSON. No JavaScript, no network calls.
          Maximum size: 64 KB. Four capabilities allowed:
          <span className="text-accent"> custom_report</span>,
          <span className="text-accent"> voucher_rule</span>,
          <span className="text-accent"> dashboard_kpi</span>,
          <span className="text-accent"> export_template</span>.
        </div>
        <textarea
          value={rawJson}
          onChange={(e) => { setRawJson(e.target.value); setValidation(null); setInstallMsg(null); }}
          rows={10}
          placeholder='{ "schemaVersion": "1.0", "name": "My Report", "version": "1.0.0", "capability": "custom_report", "payload": { ... } }'
          className="w-full px-2 py-1 text-xs text-fg bg-surface border border-line rounded resize-none font-mono"
        />
        <div className="flex items-center justify-between">
          <span className={`text-[11px] ${overCap ? 'text-danger' : 'text-fg-muted'}`}>
            {byteLen} / {MAX_PLUGIN_BYTES} bytes
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              tabIndex={-1}
              onClick={validate}
              disabled={busy || rawJson.trim() === ''}
              className="px-2 py-1 text-xs text-fg bg-surface-muted border border-line rounded hover:bg-surface disabled:opacity-50"
            >
              Validate
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={install}
              disabled={!canInstall}
              className="flex items-center gap-1 px-2 py-1 text-xs text-accent bg-accent/10 rounded hover:bg-accent/20 disabled:opacity-50"
            >
              <ShieldCheck size={12} /> Install
            </button>
          </div>
        </div>
        {error && (
          <div className="text-[11px] text-danger bg-danger/10 px-2 py-1 rounded">{error}</div>
        )}
        {installMsg && (
          <div className="text-[11px] text-success bg-success/10 px-2 py-1 rounded">{installMsg}</div>
        )}
      </div>

      {validation && (
        <div className="border border-line rounded bg-surface p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1 text-sm text-fg font-medium">
              {validation.ok ? (
                <><CheckCircle2 size={14} className="text-success" /> Validation passed</>
              ) : (
                <><AlertTriangle size={14} className="text-danger" /> Validation failed ({dangerCount} blocking)</>
              )}
            </div>
            {!validation.ok && (
              <button
                type="button"
                tabIndex={-1}
                onClick={() => onCopyToAi(rawJson, validation.issues)}
                className="px-2 py-0.5 text-[11px] text-accent bg-accent/10 rounded hover:bg-accent/20"
              >
                Copy errors back to AI
              </button>
            )}
          </div>
          <div className="text-[11px] text-fg-muted">
            sha256:{validation.payloadHash.slice(0, 12)} Â· {validation.byteLength} bytes
          </div>
          {validation.issues.length === 0 ? (
            <div className="text-xs text-fg-muted">No issues detected.</div>
          ) : (
            <ul className="space-y-1">
              {validation.issues.map((i, idx) => (
                <li
                  key={`${i.code}-${idx}`}
                  className={
                    i.severity === 'danger'
                      ? 'px-2 py-1 text-xs text-danger bg-danger/10 rounded'
                      : i.severity === 'warning'
                      ? 'px-2 py-1 text-xs text-warning bg-warning/10 rounded'
                      : 'px-2 py-1 text-xs text-accent bg-accent/10 rounded'
                  }
                >
                  <span className="font-medium">{i.code}</span>
                  <span className="ml-1 text-fg-muted">at {i.path}</span>
                  <div className="text-fg-muted mt-0.5">{i.message}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
