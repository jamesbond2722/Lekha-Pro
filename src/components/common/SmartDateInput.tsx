import React, { useEffect, useState } from 'react';
import { formatIsoForDisplay, parseSmartDate, parseSmartPeriodPair } from '../../shared/dateParser';
import { getTodayIsoString } from '../../utils/formatters';

interface SmartDateInputProps {
  value: string;
  onChange: (isoDate: string) => void;
  referenceDate?: string;
  edge?: 'start' | 'end';
  onRangeShortcut?: (fromIso: string, toIso: string) => void;
  inputRef?: React.RefObject<HTMLInputElement>;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  autoFocus?: boolean;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
  id?: string;
  disabled?: boolean;
}

/**
 * Keyboard-first Indian date input accepting shortcuts like "5", "05-06",
 * "05062026", or "05-06-2026" and resolving them on Enter or blur.
 */
export const SmartDateInput: React.FC<SmartDateInputProps> = ({
  value,
  onChange,
  referenceDate,
  edge = 'start',
  onRangeShortcut,
  inputRef,
  onKeyDown,
  autoFocus = false,
  placeholder = 'dd-mm-yyyy (or A23, 05-06, +7)',
  className = '',
  ariaLabel,
  id,
  disabled = false
}) => {
  const [text, setText] = useState(() => formatIsoForDisplay(value));
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setText(formatIsoForDisplay(value));
    setInvalid(false);
  }, [value]);

  const commit = (): boolean => {
    const refIso = referenceDate || value || getTodayIsoString();
    if (onRangeShortcut) {
      const pair = parseSmartPeriodPair(text, refIso);
      if (pair) {
        setInvalid(false);
        setText(formatIsoForDisplay(pair.from));
        onRangeShortcut(pair.from, pair.to);
        return true;
      }
    }
    const parsed = parseSmartDate(text, refIso, edge);
    if (!parsed) {
      setInvalid(true);
      return false;
    }
    setInvalid(false);
    setText(formatIsoForDisplay(parsed));
    if (parsed !== value) {
      onChange(parsed);
    }
    return true;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!disabled && (e.key === '+' || e.key === '-') && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const stepped = parseSmartDate(e.key, value || referenceDate || getTodayIsoString(), edge);
      if (stepped) {
        e.preventDefault();
        setInvalid(false);
        setText(formatIsoForDisplay(stepped));
        onChange(stepped);
        return;
      }
    }
    if (e.key === 'Enter') {
      const ok = commit();
      if (!ok) {
        e.preventDefault();
        return;
      }
    }
    onKeyDown?.(e);
  };

  return (
    <div className="w-full">
      <input
        id={id}
        ref={inputRef}
        type="text"
        inputMode="text"
        autoFocus={autoFocus}
        disabled={disabled}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (invalid) setInvalid(false);
        }}
        onBlur={() => {
          if (!text.trim()) {
            setInvalid(false);
            setText(formatIsoForDisplay(value));
            return;
          }
          commit();
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        className={`${className} ${invalid ? 'border-danger text-danger' : ''}`.trim()}
      />
      {invalid && (
        <p className="mt-1 text-xs text-danger font-sans" role="status">
          Enter a valid date (e.g. 5, 05-06, or 05062026).
        </p>
      )}
    </div>
  );
};
