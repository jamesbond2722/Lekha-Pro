import React, { useEffect, useState } from 'react';
import { Wifi, RefreshCw, Download, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { getDbBridge } from '../../services/dbBridge';
import { mergeTallyXmlDocuments } from '../../services/tallyXmlParser';
import { formatHumanSyncError } from '../../utils/liveSyncErrorHelper';
import type { TallyParsedBundle } from '../../shared/tallyImportTypes';
import { useTranslation } from '../../i18n/LanguageContext';
import { NumericTextInput } from '../common/inputs';

interface LiveCompanyDetail { name: string; fromDate?: string; toDate?: string }
interface LiveProgressState { step: number; totalSteps: number; stage: string; detail: string; vouchersPulled?: number }

interface LiveConnectorPanelProps {
  defaultFromDate?: string;
  defaultToDate?: string;
  onBundleReady: (bundle: TallyParsedBundle, sourceLabel: string) => void;
  onError: (msg: string) => void;
}

export const LiveConnectorPanel: React.FC<LiveConnectorPanelProps> = ({
  defaultFromDate: _defaultFromDate = '',
  defaultToDate: _defaultToDate = '',
  onBundleReady,
  onError
}) => {
  const { tr } = useTranslation();
  const [port, setPort] = useState(9000);
  const [companyName, setCompanyName] = useState('');
  const [companies, setCompanies] = useState<string[]>([]);
  const [companyDetails, setCompanyDetails] = useState<LiveCompanyDetail[]>([]);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [chunkDays, setChunkDays] = useState<number>(0);
  const [status, setStatus] = useState<{ connected?: boolean; message: string; canRetrySmaller?: boolean } | null>(null);
  const [progress, setProgress] = useState<LiveProgressState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => () => setProgress(null), []);

  const applyCompanyDates = (name: string, details: LiveCompanyDetail[]) => {
    const match = details.find((d) => d.name.toLowerCase() === name.toLowerCase());
    if (match?.fromDate) setFromDate(match.fromDate);
    if (match?.toDate) setToDate(match.toDate);
  };

  const handleTestConnection = async () => {
    const bridge = getDbBridge();
    if (!bridge?.pingLiveImport) {
      setStatus({ connected: false, message: 'Live desktop connection requires running the Windows desktop app (Electron).' });
      return;
    }
    setBusy(true);
    try {
      const res = await bridge.pingLiveImport(port);
      const list = Array.isArray(res?.companies) ? res.companies : [];
      const details: LiveCompanyDetail[] = Array.isArray(res?.companyDetails) ? res.companyDetails : [];
      setCompanies(list);
      setCompanyDetails(details);

      const selected = companyName && list.includes(companyName) ? companyName : list[0] || '';
      if (selected) {
        setCompanyName(selected);
        applyCompanyDates(selected, details);
      }

      const matched = details.find((d) => d.name.toLowerCase() === selected.toLowerCase());
      const dateNote = matched?.fromDate && matched?.toDate ? ` Period set to ${matched.fromDate} → ${matched.toDate}.` : '';
      setStatus({ connected: Boolean(res?.connected), message: `${res?.message || 'Connection checked.'}${dateNote}` });
    } catch (err: any) {
      setStatus({ connected: false, message: formatHumanSyncError(err).message });
    } finally {
      setBusy(false);
    }
  };

  const handleCompanySelect = (nextName: string) => {
    setCompanyName(nextName);
    applyCompanyDates(nextName, companyDetails);
  };

  const handlePullLive = async (overrideChunkDays?: number) => {
    const bridge = getDbBridge();
    if (!bridge?.fetchLiveImport) {
      onError('Live desktop import requires running the Windows desktop app.');
      return;
    }
    const effectiveChunkDays = overrideChunkDays ?? (chunkDays > 0 ? chunkDays : undefined);
    setBusy(true);
    setStatus(null);
    setProgress({
      step: 1,
      totalSteps: 7,
      stage: 'connect',
      detail: effectiveChunkDays
        ? `Connecting to localhost:${port} (${effectiveChunkDays}-day safe batches)...`
        : `Connecting to localhost:${port}...`
    });
    const unsubscribe = bridge.onLiveImportProgress
      ? bridge.onLiveImportProgress((p: LiveProgressState) => setProgress(p))
      : undefined;

    try {
      const res = await bridge.fetchLiveImport({
        port,
        companyName: companyName.trim() || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        chunkDays: effectiveChunkDays
      });
      if (!res?.success) {
        const parsedErr = formatHumanSyncError(res?.error);
        const canRetry = Boolean(res?.canRetrySmallerBatches || parsedErr.canRetrySmaller);
        setStatus({ connected: false, message: parsedErr.message, canRetrySmaller: canRetry });
        onError(parsedErr.message);
        return;
      }

      if (res.detectedFromDate && !fromDate) setFromDate(res.detectedFromDate);
      if (res.detectedToDate && !toDate) setToDate(res.detectedToDate);

      if (res.parsedBundle) {
        const merged = res.parsedBundle as TallyParsedBundle;
        merged.logs = [
          ...(merged.logs || []),
          `Pulled live data via localhost:${port}${res.companyName || companyName ? ` (${res.companyName || companyName})` : ''}.`
        ];
        onBundleReady(merged, `Live Sync (Port ${port})`);
        return;
      }

      const docs: Array<{ label: string; xml: string }> =
        Array.isArray(res.xmlDocuments) && res.xmlDocuments.length > 0
          ? res.xmlDocuments
          : [
              ...(res.mastersXml?.trim() ? [{ label: 'Live Masters', xml: res.mastersXml }] : []),
              ...(res.vouchersXml?.trim() ? [{ label: 'Live Daybook', xml: res.vouchersXml }] : [])
            ];

      const merged = mergeTallyXmlDocuments(docs);
      if (!merged) {
        onError('Local desktop server responded, but no masters or voucher records were returned.');
        return;
      }
      merged.logs = [
        ...merged.logs,
        `Pulled live data via localhost:${port}${res.companyName || companyName ? ` (${res.companyName || companyName})` : ''}.`
      ];
      onBundleReady(merged, `Live Sync (Port ${port})`);
    } catch (err: any) {
      const parsedErr = formatHumanSyncError(err);
      setStatus({ connected: false, message: parsedErr.message, canRetrySmaller: parsedErr.canRetrySmaller });
      onError(parsedErr.message);
    } finally {
      unsubscribe?.();
      setProgress(null);
      setBusy(false);
    }
  };

  const progressPct =
    progress && progress.totalSteps > 0
      ? Math.min(100, Math.max(8, Math.round((progress.step / progress.totalSteps) * 100)))
      : 0;

  return (
    <div className="bg-surface border border-line rounded-xl p-5 shadow-sm space-y-4">
      <div className="flex items-center gap-3">
        <span className="p-2 rounded-xl bg-accent-soft text-accent shrink-0"><Wifi className="w-5 h-5" /></span>
        <div>
          <h3 className="text-base font-bold text-fg">{tr('Direct Live Sync (Zero XML File Hunting)')}</h3>
          <p className="text-xs text-fg-muted">
            {tr('Connect straight to your open desktop accounting software on this PC (default port 9000) and pull masters & vouchers safely in batches')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[128px_1fr_130px_130px_1.5fr] items-end gap-3 text-xs">
        <div>
          <label htmlFor="live-sync-port" className="block font-medium text-fg-secondary mb-1 whitespace-nowrap">{tr('Local Server Port')}</label>
          <NumericTextInput id="live-sync-port" allowDecimal={false} value={port} onChange={(e) => setPort(Number(e.target.value) || 9000)}
            className="w-full rounded-lg border border-line bg-app px-2.5 py-1.5 text-fg tabular-nums" />
        </div>
        <div>
          <label htmlFor="live-sync-company" className="block font-medium text-fg-secondary mb-1">{tr('Company Name (Optional)')}</label>
          {companies.length > 0 ? (
            <select id="live-sync-company" value={companyName} onChange={(e) => handleCompanySelect(e.target.value)}
              className="w-full rounded-lg border border-line bg-app px-2.5 py-1.5 text-fg">
              {companies.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          ) : (
            <input id="live-sync-company" type="text" placeholder={tr('Active open company')} value={companyName}
              onChange={(e) => setCompanyName(e.target.value)} className="w-full rounded-lg border border-line bg-app px-2.5 py-1.5 text-fg" />
          )}
        </div>
        <div>
          <label htmlFor="live-sync-from" className="block font-medium text-fg-secondary mb-1">{tr('From Date (Optional)')}</label>
          <input id="live-sync-from" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)}
            className="w-full rounded-lg border border-line bg-app px-2.5 py-1.5 text-fg" />
        </div>
        <div>
          <label htmlFor="live-sync-to" className="block font-medium text-fg-secondary mb-1">{tr('To Date (Optional)')}</label>
          <input id="live-sync-to" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)}
            className="w-full rounded-lg border border-line bg-app px-2.5 py-1.5 text-fg" />
        </div>
        <div>
          <label htmlFor="live-sync-batch" className="block font-medium text-fg-secondary mb-1">{tr('Batch Size')}</label>
          <select id="live-sync-batch" value={chunkDays} onChange={(e) => setChunkDays(Number(e.target.value))}
            className="w-full rounded-lg border border-line bg-app px-2.5 py-1.5 text-fg">
            <option value={0}>{tr('Monthly (Smooth — 12 Steps)')}</option>
            <option value={15}>{tr('Half-Month (15-Day Batches)')}</option>
            <option value={7}>{tr('Weekly (Very Heavy Months)')}</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button type="button" disabled={busy} onClick={() => void handleTestConnection()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface-subtle hover:bg-app border border-line hover:border-accent text-xs font-medium text-fg transition">
          <RefreshCw className={`w-3.5 h-3.5 text-accent ${busy ? 'animate-spin' : ''}`} />
          <span>{tr('Test Connection (Port {port})', { port })}</span>
        </button>

        <button type="button" disabled={busy} onClick={() => void handlePullLive()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent text-accent-fg text-xs font-semibold hover:opacity-95 transition shadow-sm">
          <Download className="w-3.5 h-3.5" />
          <span>{tr(busy ? 'Pulling Data...' : 'Pull Live Data & Preview →')}</span>
        </button>

        {busy && (
          <button
            type="button"
            onClick={() => void getDbBridge()?.cancelLiveImport?.()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface border border-danger/50 text-danger text-xs font-semibold hover:bg-[var(--danger-soft)] transition"
          >
            <X className="w-3.5 h-3.5" />
            <span>{tr('Cancel Sync')}</span>
          </button>
        )}

        {status?.canRetrySmaller && !busy && (
          <button
            type="button"
            onClick={() => {
              const nextSize = chunkDays === 7 ? 1 : 7;
              setChunkDays(nextSize);
              void handlePullLive(nextSize);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface border border-accent text-accent text-xs font-semibold hover:bg-accent-soft transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{tr(chunkDays === 7 ? 'Retry in Smaller Batches (Daily)' : 'Retry in Smaller Batches (Weekly)')}</span>
          </button>
        )}
      </div>

      {busy && progress && (
        <div className="p-3 rounded-xl border border-accent/30 bg-accent-soft/30 space-y-1.5 text-xs">
          <div className="flex items-center justify-between text-fg font-medium">
            <span>{progress.detail}</span>
            {typeof progress.vouchersPulled === 'number' && (
              <span className="text-fg-muted tabular-nums">{progress.vouchersPulled} vouchers loaded</span>
            )}
          </div>
          <div className="w-full h-1.5 rounded-full bg-surface-subtle overflow-hidden">
            <div className="h-full bg-accent transition-all duration-300" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      )}

      {status && (
        <div className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
          status.connected ? 'bg-[var(--success-soft)] border-success/40 text-fg' : 'bg-[var(--warning-soft)] border-warning/40 text-fg'
        }`}>
          {status.connected
            ? <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
            : <AlertCircle className="w-4 h-4 text-warning shrink-0 mt-0.5" />}
          <span>{status.message}</span>
        </div>
      )}
    </div>
  );
};
