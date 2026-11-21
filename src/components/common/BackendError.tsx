import React from 'react';
import { AlertTriangle, RefreshCw, Copy, Check } from 'lucide-react';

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
    navigator.clipboard.writeText(errorMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#071322] p-6 text-white font-sans">
      <div className="max-w-xl w-full bg-[#0c1e34] border border-red-500/40 rounded-lg shadow-2xl p-8 space-y-6">
        <div className="flex items-center space-x-4 border-b border-red-500/30 pb-4">
          <div className="p-3 bg-red-950/60 rounded-full border border-red-500 text-red-400">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-wide">
              Database Connection Failed
            </h1>
            <p className="text-sm text-red-300">
              LekhaPro could not initialize the local accounting engine.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-xs text-slate-300 font-semibold uppercase tracking-wider">
            Technical Details:
          </p>
          <div className="bg-[#050b14] p-4 rounded border border-slate-700 font-mono text-xs text-red-200 break-all select-all">
            {errorMessage}
          </div>
        </div>

        <div className="text-xs text-slate-400 space-y-1">
          <p>• Data security guarantee: No data was lost or overwritten.</p>
          <p>• Check if another instance of LekhaPro or a file lock is active.</p>
        </div>

        <div className="flex items-center justify-between pt-2">
          <button
            onClick={handleCopy}
            className="flex items-center space-x-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm rounded border border-slate-600 transition"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied Details' : 'Copy Error Details'}</span>
          </button>

          {onRetry && (
            <button
              onClick={onRetry}
              className="flex items-center space-x-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm rounded shadow transition"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry Connection</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
