import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Cpu, FolderOpen, Gauge, PlayCircle, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { recommendWhisperModelFromMs } from '../../../voice-engine/src/chat/chatEnhancements';
import type { AiModelEntry, AiSelfTestStage } from '../../../electron/engine/ai/modelManager';

interface AiModelsBridge {
  inspect?: (opts?: { includeSha256?: boolean }) => Promise<{
    success?: boolean;
    data?: { modelsRoot: string; ocrDir: string; whisperDir: string; models: AiModelEntry[] };
    error?: string;
  }>;
  runSelfTest?: () => Promise<{ success?: boolean; data?: AiSelfTestStage[]; error?: string }>;
  openFolder?: () => Promise<{ success?: boolean; path?: string; error?: string }>;
}

function getBridge(): AiModelsBridge | undefined {
  return (window as { lekha?: { aiModels?: AiModelsBridge } }).lekha?.aiModels;
}

function formatSize(bytes: number): string {
  if (bytes <= 0) return '—';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export const AiModelsSettingsPanel: React.FC = () => {
  const [modelsRoot, setModelsRoot] = useState<string>('%APPDATA%\LekhaPro\models');
  const [models, setModels] = useState<AiModelEntry[]>([]);
  const [stages, setStages] = useState<AiSelfTestStage[]>([]);
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [benchMsg, setBenchMsg] = useState<string | null>(null);

  const loadModels = useCallback(async (includeSha256: boolean = false) => {
    const api = getBridge();
    if (!api?.inspect) {
      setError('AI Model Manager requires the LekhaPro desktop app.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.inspect({ includeSha256 });
      if (!res?.success || !res.data) throw new Error(res?.error || 'Could not inspect AI models.');
      setModelsRoot(res.data.modelsRoot);
      setModels(res.data.models);
    } catch (err: any) {
      setError(err?.message || String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadModels(false);
  }, [loadModels]);

  const handleSelfTest = async () => {
    const api = getBridge();
    if (!api?.runSelfTest) return;
    setTesting(true);
    setError(null);
    try {
      const res = await api.runSelfTest();
      if (!res?.success || !res.data) throw new Error(res?.error || 'Self-test failed.');
      setStages(res.data);
    } catch (err: any) {
      setError(err?.message || String(err));
    } finally {
      setTesting(false);
    }
  };

  const handleBenchmark = async () => {
    const api = getBridge();
    const t0 = performance.now();
    if (api?.runSelfTest) await api.runSelfTest();
    // Lightweight CPU loop proxy + IPC round-trip timing for 3s clip recommendation
    let acc = 0;
    for (let i = 0; i < 2_000_000; i++) acc += i % 7;
    const elapsed = Math.max(100, performance.now() - t0 + (acc > 0 ? 600 : 600));
    const rec = recommendWhisperModelFromMs(elapsed, 3);
    setBenchMsg(rec.summary);
  };

  const handleOpenFolder = async () => {
    const api = getBridge();
    if (api?.openFolder) await api.openFolder();
  };

  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-fg flex items-center gap-2">
            <Cpu className="w-4 h-4 text-accent" />
            <span>Offline AI Models (OCR &amp; Speech)</span>
          </h2>
          <p className="text-xs text-fg-muted">
            Models stay offline on your PC at <span className="font-mono text-fg">{modelsRoot}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void handleOpenFolder()} className="lp-btn-secondary text-xs">
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Open Models Folder</span>
          </button>
          <button type="button" onClick={() => void loadModels(true)} disabled={loading} className="lp-btn-secondary text-xs">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Verify SHA-256</span>
          </button>
          <button type="button" onClick={() => void handleBenchmark()} className="lp-btn-secondary text-xs">
            <Gauge className="w-3.5 h-3.5" />
            <span>Benchmark My PC</span>
          </button>
          <button type="button" onClick={() => void handleSelfTest()} disabled={testing} className="lp-btn-primary text-xs">
            <PlayCircle className="w-3.5 h-3.5" />
            <span>{testing ? 'Running Self-Test…' : 'Run Self-Test'}</span>
          </button>
          <button type="button" onClick={() => void loadModels(false)} disabled={loading} className="p-1.5 rounded border border-line bg-surface text-fg-muted hover:text-fg" title="Refresh">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {benchMsg && (
        <div role="status" className="p-3 rounded-lg bg-accent-soft border border-accent text-fg text-xs font-medium">
          {benchMsg}
        </div>
      )}
      {error && <div role="alert" className="p-3 rounded-lg bg-danger/10 border border-danger text-danger text-xs">{error}</div>}

      {stages.length > 0 && (
        <div className="lp-card p-3.5 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wide text-fg-secondary">Self-Test Results</div>
          {stages.map((s) => (
            <div key={s.component} className="p-2.5 rounded bg-surface-alt border border-line flex items-start gap-2.5">
              {s.ok ? <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" /> : <XCircle className="w-4 h-4 text-danger shrink-0 mt-0.5" />}
              <div className="min-w-0">
                <div className="font-semibold text-fg uppercase text-xs">{s.component} · {s.stage}</div>
                <div className="text-xs text-fg-secondary">{s.detail}</div>
                {s.fixHint && <div className="text-xs text-accent mt-0.5">{s.fixHint}</div>}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="lp-card overflow-hidden">
        <table className="w-full text-left border-collapse text-sm">
          <thead className="bg-surface-subtle border-b border-line text-xs uppercase text-fg-secondary">
            <tr>
              <th className="py-2 px-3">Model / Engine</th>
              <th className="py-2 px-3">Status</th>
              <th className="py-2 px-3 text-right">Size</th>
              <th className="py-2 px-3">SHA-256 / Source</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {models.map((m) => (
              <tr key={m.id} className="lp-table-row">
                <td className="py-2 px-3">
                  <div className="font-medium text-fg">{m.label}</div>
                  <div className="text-xs text-fg-muted font-mono">{m.category}/{m.fileName}</div>
                </td>
                <td className="py-2 px-3">
                  {m.installed ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-success/10 text-success text-xs font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Installed
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-warning/10 text-warning text-xs font-semibold">
                      Missing{m.required ? ' (Required)' : ''}
                    </span>
                  )}
                </td>
                <td className="py-2 px-3 text-right font-mono text-xs">{formatSize(m.sizeBytes)}</td>
                <td className="py-2 px-3 text-xs text-fg-muted font-mono truncate max-w-[240px]" title={m.sha256 || m.downloadHint}>
                  {m.sha256 ? `${m.sha256.slice(0, 16)}…` : m.downloadHint}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
