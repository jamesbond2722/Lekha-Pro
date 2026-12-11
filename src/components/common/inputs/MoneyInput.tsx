import React, { forwardRef, useEffect, useState } from 'react';
import {
  formatPaiseForDisplay,
  formatPaiseForEdit,
  guardNumericKeyDown,
  guardNumericWheel,
  parseMoneyToPaise,
  sanitizeDecimalText
} from './numericInputHelpers';

export interface MoneyInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'defaultValue' | 'onChange'> {
  valuePaise: number;
  onChangePaise: (paise: number) => void;
  blankWhenZero?: boolean;
  allowNegative?: boolean;
}

/**
 * Integer-paise currency input. Uses text + decimal keypad (never browser numeric spinners),
 * blocks e/+/-/wheel/arrow mutation, and formats with Indian grouping on blur.
 */
export const MoneyInput = forwardRef<HTMLInputElement, MoneyInputProps>(
  (
    {
      valuePaise,
      onChangePaise,
      blankWhenZero = false,
      allowNegative = false,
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
    const [text, setText] = useState(() => formatPaiseForDisplay(valuePaise, blankWhenZero));

    useEffect(() => {
      if (!focused) {
        setText(formatPaiseForDisplay(valuePaise, blankWhenZero));
      }
    }, [valuePaise, blankWhenZero, focused]);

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
          setText(formatPaiseForEdit(valuePaise, blankWhenZero));
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          const paise = parseMoneyToPaise(e.currentTarget.value, allowNegative);
          onChangePaise(paise);
          setText(formatPaiseForDisplay(paise, blankWhenZero));
          onBlur?.(e);
        }}
        onKeyDown={(e) => {
          guardNumericKeyDown(e, { allowDecimal: true, allowNegative });
          if (!e.defaultPrevented) onKeyDown?.(e);
        }}
        onWheel={(e) => {
          guardNumericWheel(e);
          onWheel?.(e);
        }}
        onChange={(e) => {
          const cleaned = sanitizeDecimalText(e.target.value, 2, allowNegative);
          setText(cleaned);
          onChangePaise(parseMoneyToPaise(cleaned, allowNegative));
        }}
      />
    );
  }
);

MoneyInput.displayName = 'MoneyInput';
