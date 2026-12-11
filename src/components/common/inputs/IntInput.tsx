import React, { forwardRef, useEffect, useState } from 'react';
import {
  guardNumericKeyDown,
  guardNumericWheel,
  sanitizeDecimalText
} from './numericInputHelpers';

export interface IntInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'defaultValue' | 'onChange'> {
  value: number;
  onChangeValue: (val: number) => void;
  min?: number;
  max?: number;
  blankWhenZero?: boolean;
}

function clampInt(val: number, min?: number, max?: number): number {
  let out = Math.trunc(val);
  if (typeof min === 'number') out = Math.max(min, out);
  if (typeof max === 'number') out = Math.min(max, out);
  return out;
}

function formatInt(val: number, blankWhenZero: boolean): string {
  if (!Number.isFinite(val) || val === 0) return blankWhenZero ? '' : '0';
  return String(Math.trunc(val));
}

/** Whole-number integer input (credit days, counts, invoice sequence, etc.). */
export const IntInput = forwardRef<HTMLInputElement, IntInputProps>(
  (
    {
      value,
      onChangeValue,
      min = 0,
      max,
      blankWhenZero = false,
      className = '',
      onFocus,
      onBlur,
      onKeyDown,
      onWheel,
      ...rest
    },
    ref
  ) => {
    const allowNegative = typeof min === 'number' && min < 0;
    const [focused, setFocused] = useState(false);
    const [text, setText] = useState(() => formatInt(value, blankWhenZero));

    useEffect(() => {
      if (!focused) setText(formatInt(value, blankWhenZero));
    }, [value, blankWhenZero, focused]);

    return (
      <input
        {...rest}
        ref={ref}
        type="text"
        inputMode="numeric"
        value={text}
        className={`tabular-nums text-right ${className}`.trim()}
        onFocus={(e) => {
          setFocused(true);
          setText(formatInt(value, blankWhenZero));
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          const parsed = e.currentTarget.value.trim() === '' ? 0 : Number.parseInt(e.currentTarget.value, 10);
          const next = clampInt(Number.isFinite(parsed) ? parsed : 0, min, max);
          onChangeValue(next);
          setText(formatInt(next, blankWhenZero));
          onBlur?.(e);
        }}
        onKeyDown={(e) => {
          guardNumericKeyDown(e, { allowDecimal: false, allowNegative });
          if (!e.defaultPrevented) onKeyDown?.(e);
        }}
        onWheel={(e) => {
          guardNumericWheel(e);
          onWheel?.(e);
        }}
        onChange={(e) => {
          const cleaned = sanitizeDecimalText(e.target.value, 0, allowNegative);
          setText(cleaned);
          const parsed = cleaned === '' || cleaned === '-' ? 0 : Number.parseInt(cleaned, 10);
          onChangeValue(clampInt(Number.isFinite(parsed) ? parsed : 0, min, max));
        }}
      />
    );
  }
);

IntInput.displayName = 'IntInput';
