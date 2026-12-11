import { useCallback, useEffect, useRef, useState } from 'react';
import { copyText, type CopyTextResult } from '../utils/copyText';

export interface UseCopyState {
  copied: boolean;
  error: string | null;
  statusLabel: string | null;
  copy: (text: string) => Promise<CopyTextResult>;
  reset: () => void;
}

export function useCopy(resetAfterMs: number = 2000): UseCopyState {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => clearTimer, []);

  const reset = useCallback(() => {
    clearTimer();
    setCopied(false);
    setError(null);
  }, []);

  const copy = useCallback(
    async (text: string): Promise<CopyTextResult> => {
      clearTimer();
      const res = await copyText(text);
      if (res.ok) {
        setCopied(true);
        setError(null);
        timerRef.current = setTimeout(() => setCopied(false), resetAfterMs);
      } else {
        setCopied(false);
        setError(res.error || 'Could not copy — press Ctrl+C');
      }
      return res;
    },
    [resetAfterMs]
  );

  const statusLabel = copied ? 'Copied ✓' : error;

  return { copied, error, statusLabel, copy, reset };
}
