import React, { useEffect, useRef, useState } from 'react';
import { copyText } from '../../utils/copyText';
import { ArrowDownLeft, Calculator, Copy, X } from 'lucide-react';
import { evaluateCalculatorExpression } from '../../shared/calculatorEngine';
import { useTranslation } from '../../i18n/LanguageContext';

interface CalcHistoryRow {
  expr: string;
  result: string;
}

interface Props {
  isOpen: boolean;
  lastFocusedInput: HTMLInputElement | null;
  onClose: () => void;
}

export const CalculatorBar: React.FC<Props> = ({ isOpen, lastFocusedInput, onClose }) => {
  const { tr } = useTranslation();
  const [expr, setExpr] = useState('');
  const [output, setOutput] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [history, setHistory] = useState<CalcHistoryRow[]>([]);
  const [histIdx, setHistIdx] = useState<number>(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const evaluateCurrent = (): string | null => {
    const res = evaluateCalculatorExpression(expr);
    if (!res.ok) {
      setError(res.error);
      setOutput('');
      return null;
    }
    setError('');
    setOutput(res.formatted);
    setHistory((prev) => [{ expr: expr.trim(), result: res.formatted }, ...prev.slice(0, 14)]);
    setHistIdx(-1);
    return res.formatted;
  };

  const handleInsertIntoField = () => {
    const val = output || evaluateCurrent();
    if (!val) return;
    if (lastFocusedInput && document.body.contains(lastFocusedInput)) {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(lastFocusedInput, val);
      lastFocusedInput.dispatchEvent(new Event('input', { bubbles: true }));
      lastFocusedInput.dispatchEvent(new Event('change', { bubbles: true }));
      lastFocusedInput.focus();
      onClose();
      return;
    }
    void copyText(val);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key === 'Enter' && e.altKey) {
      e.preventDefault();
      handleInsertIntoField();
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      evaluateCurrent();
      return;
    }
    if (e.key === 'ArrowUp' && history.length > 0) {
      e.preventDefault();
      const next = Math.min(histIdx + 1, history.length - 1);
      setHistIdx(next);
      setExpr(history[next].expr);
      setOutput(history[next].result);
      return;
    }
    if (e.key === 'ArrowDown' && histIdx >= 0) {
      e.preventDefault();
      const next = histIdx - 1;
      setHistIdx(next);
      setExpr(next >= 0 ? history[next].expr : '');
      setOutput(next >= 0 ? history[next].result : '');
    }
  };

  return (
    <div
      role="region"
      aria-label="Smart Calculator"
      className="bg-surface border-t-2 border-accent px-4 py-2 text-xs text-fg shrink-0 shadow-lg z-30"
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 font-bold text-accent shrink-0">
          <Calculator className="w-4 h-4" />
          <span>{tr('Calculator (Ctrl+N)')}</span>
        </div>

        <input
          ref={inputRef}
          type="text"
          aria-label="Calculator expression"
          value={expr}
          onChange={(e) => {
            setExpr(e.target.value);
            if (error) setError('');
          }}
          onKeyDown={handleKeyDown}
          placeholder={tr('Type math or GST: e.g. 25000+18%, 118000/1.18, (450*12)-100')}
          className="flex-1 min-w-[240px] bg-app border border-line focus:border-accent rounded px-2.5 py-1.5 font-mono text-xs text-fg focus:outline-none"
        />

        <button
          type="button"
          onClick={() => evaluateCurrent()}
          className="px-3 py-1.5 rounded bg-accent text-accent-fg font-bold"
        >
          = {tr('Calculate')}
        </button>

        {output && (
          <div className="flex items-center gap-2 bg-app border border-success/50 rounded px-2.5 py-1 font-mono font-bold text-success">
            <span>= ₹{output}</span>
            <button
              type="button"
              onClick={handleInsertIntoField}
              title={tr('Insert value into active field (Alt+Enter)')}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-accent/15 text-accent hover:bg-accent/25 text-[11px]"
            >
              <ArrowDownLeft className="w-3 h-3" /> {tr('Insert')}
            </button>
            <button
              type="button"
              onClick={() => copyText(output)}
              title="Copy result"
              className="text-fg-muted hover:text-fg"
            >
              <Copy className="w-3 h-3" />
            </button>
          </div>
        )}

        {error && <span className="text-danger font-semibold">{error}</span>}

        <button
          type="button"
          onClick={onClose}
          title="Close Calculator (Esc or Ctrl+N)"
          className="ml-auto text-fg-muted hover:text-fg p-1"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {history.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] font-mono text-fg-muted">
          <span>{tr('History (↑↓):')}</span>
          {history.slice(0, 5).map((h, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                setExpr(h.expr);
                setOutput(h.result);
              }}
              className="rounded border border-line bg-app px-1.5 py-0.5 hover:border-accent text-fg"
            >
              {h.expr} = {h.result}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
