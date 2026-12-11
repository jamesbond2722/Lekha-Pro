import React, { forwardRef, useEffect, useState } from 'react';
import {
  formatBpsForInput,
  guardNumericKeyDown,
  guardNumericWheel,
  parsePercentToBps,
  sanitizeDecimalText
} from './numericInputHelpers';

export interface PercentInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'defaultValue' | 'onChange'> {
  valueBps: number;
  onChangeBps: (bps: number) => void;
  maxBps?: number;
  blankWhenZero?: boolean;
}

/** Integer basis-points percentage input (18% = 1800, 12.5% = 1250). */
export const PercentInput = forwardRef<HTMLInputElement, PercentInputProps>(
  (
    {
      valueBps,
      onChangeBps,
      maxBps = 10000,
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
    const [focused, setFocused] = useState(false);
    const [text, setText] = useState(() => formatBpsForInput(valueBps, blankWhenZero));

    useEffect(() => {
      if (!focused) {
        setText(formatBpsForInput(valueBps, blankWhenZero));
      }
    }, [valueBps, blankWhenZero, focused]);

    return (
      <input
        {...rest}
        ref={ref}
        type="text"
        inputMode="decimal"
        value={text}
        className={`tabular-nums text-right ${className}`.trim()}
        onFocus={(e) => {
          setFocused(true);
          setText(formatBpsForInput(valueBps, blankWhenZero));
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          const bps = parsePercentToBps(e.currentTarget.value, maxBps);
          onChangeBps(bps);
          setText(formatBpsForInput(bps, blankWhenZero));
          onBlur?.(e);
        }}
        onKeyDown={(e) => {
          guardNumericKeyDown(e, { allowDecimal: true, allowNegative: false });
          if (!e.defaultPrevented) onKeyDown?.(e);
        }}
        onWheel={(e) => {
          guardNumericWheel(e);
          onWheel?.(e);
        }}
        onChange={(e) => {
          const cleaned = sanitizeDecimalText(e.target.value, 2, false);
          setText(cleaned);
          onChangeBps(parsePercentToBps(cleaned, maxBps));
        }}
      />
    );
  }
);

PercentInput.displayName = 'PercentInput';
