import React from 'react';
import { copyText } from '../../utils/copyText';
import { AlertTriangle, RefreshCw, Copy, Check } from 'lucide-react';
import { ModalShell } from './ModalShell';

interface BackendErrorProps {
  errorMessage?: string;
  onRetry?: () => void;
}

export const BackendError: React.FC<BackendErrorProps> = ({
  errorMessage = 'Could not establish connection to the local SQLite database engine.',
  onRetry,
}) => {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = () => {
    copyText(errorMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <ModalShell
      isOpen={true}
      priority="critical"
      role="alertdialog"
      ariaLabel="Database Connection Failed"
      onDismiss={() => onRetry?.()}
      maxWidthClass="max-w-xl"
      overlayClassName="bg-app p-6 font-sans"
      panelClassName="bg-app border-danger rounded-lg"
    >
      <div className="p-8 space-y-6">
        <div className="flex items-center space-x-4 border-b border-danger pb-4">
          <div className="p-3 bg-app rounded-full border border-danger text-danger">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-fg tracking-wide">
              Database Connection Failed
            </h1>
            <p className="text-sm text-danger">
              LekhaPro could not initialize the local accounting engine.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-xs text-fg-muted font-semibold uppercase tracking-wider">
            Technical Details:
          </p>
          <div className="bg-app p-4 rounded border border-line font-mono text-xs text-danger break-all select-all">
            {errorMessage}
          </div>
        </div>

        <div className="text-xs text-fg-muted space-y-1">
          <p>• Data security guarantee: No data was lost or overwritten.</p>
          <p>• Check if another instance of LekhaPro or a file lock is active.</p>
        </div>

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center space-x-2 px-4 py-2 bg-surface hover:bg-surface text-fg text-sm rounded border border-line transition"
          >
            {copied ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied Details' : 'Copy Error Details'}</span>
          </button>

          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="flex items-center space-x-2 px-5 py-2 bg-success hover:bg-success text-accent-fg font-semibold text-sm rounded shadow transition"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry Connection</span>
            </button>
          )}
        </div>
      </div>
    </ModalShell>
  );
};
