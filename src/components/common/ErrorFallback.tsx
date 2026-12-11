import React, { useState } from 'react';
import { copyText } from '../../utils/copyText';
import { AlertTriangle, ArrowLeft, Check, Copy, FileDown } from 'lucide-react';

export interface ErrorFallbackProps {
  scope: 'app' | 'tab';
  screenTitle?: string;
  errorMessage: string;
  componentStack?: string;
  onGoBack: () => void;
}

export const ErrorFallback: React.FC<ErrorFallbackProps> = ({
  scope,
  screenTitle,
  errorMessage,
  componentStack,
  onGoBack,
}) => {
  const [copied, setCopied] = useState(false);
  const [supportStatus, setSupportStatus] = useState<string | null>(null);

  const diagnosticText = [
    `LekhaPro Screen Error (${scope})`,
    screenTitle ? `Screen: ${screenTitle}` : null,
    `Time: ${new Date().toISOString()}`,
    `Message: ${errorMessage}`,
    componentStack ? `Trace:
${componentStack.trim()}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const handleCopyDetails = async () => {
    try {
      await copyText(diagnosticText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleCreateSupportFile = async () => {
    const api = (
      window as {
        electronAPI?: {
          createSupportBundle?: (payload: { reason: string; errorDetail: string }) => Promise<{ filePath?: string }>;
          showInFolder?: (p: string) => Promise<void>;
        };
      }
    ).electronAPI;
    if (!api?.createSupportBundle) {
      setSupportStatus('Support file creator is available in the desktop app.');
      return;
    }
    try {
      const res = await api.createSupportBundle({
        reason: `Screen crash in ${screenTitle || scope}`,
        errorDetail: diagnosticText,
      });
      if (res?.filePath) {
        setSupportStatus(`Support file saved (no accounting data included): ${res.filePath}`);
        void api.showInFolder?.(res.filePath);
      }
    } catch {
      setSupportStatus('Could not create support file. Please copy details instead.');
    }
  };

  return (
    <div
      role="alert"
      className="h-full w-full flex items-center justify-center p-6 bg-app text-fg"
    >
      <div className="max-w-lg w-full rounded-xl border border-line bg-surface p-6 space-y-4">
        <div className="flex items-start gap-3">
          <span className="p-2 rounded-lg bg-[var(--danger-soft,rgba(220,38,38,0.12))] text-danger shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </span>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-fg">
              Something went wrong on this screen. Your data is safe.
            </h2>
            <p className="text-xs text-fg-secondary">
              {scope === 'tab'
                ? 'Other open tabs are unaffected. You can go back or copy the error details for support.'
                : 'Your company database is safely saved on disk. Click Go back to reload the workspace.'}
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-line bg-surface-subtle px-3 py-2 text-xs text-fg-muted font-mono break-words">
          {errorMessage || 'Unexpected display error'}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onGoBack}
            className="h-9 px-4 rounded-lg bg-accent text-accent-fg text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 focus:ring-2 focus:ring-accent focus:outline-none"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Go back</span>
          </button>

          <button
            type="button"
            onClick={handleCopyDetails}
            className="h-9 px-3.5 rounded-lg border border-line bg-surface text-fg text-xs font-medium inline-flex items-center gap-1.5 hover:bg-app focus:ring-2 focus:ring-accent focus:outline-none"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Details copied' : 'Copy details'}</span>
          </button>

          <button
            type="button"
            onClick={handleCreateSupportFile}
            className="h-9 px-3.5 rounded-lg border border-line bg-surface text-fg text-xs font-medium inline-flex items-center gap-1.5 hover:bg-app focus:ring-2 focus:ring-accent focus:outline-none"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Create support file</span>
          </button>
        </div>

        {supportStatus && (
          <p className="text-xs text-fg-secondary border-t border-line pt-2">{supportStatus}</p>
        )}
      </div>
    </div>
  );
};
