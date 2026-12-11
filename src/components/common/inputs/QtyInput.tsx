import React, { forwardRef, useEffect, useState } from 'react';
import {
  formatQtyMilliForInput,
  guardNumericKeyDown,
  guardNumericWheel,
  parseQtyToMilli,
  sanitizeDecimalText
} from './numericInputHelpers';

export interface QtyInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'defaultValue' | 'onChange'> {
  valueMilli: number;
  onChangeMilli: (qtyMilli: number) => void;
  blankWhenZero?: boolean;
}

/** Integer-thousandths (qty_milli) quantity input. 2.5 kg = 2500. */
export const QtyInput = forwardRef<HTMLInputElement, QtyInputProps>(
  (
    {
      valueMilli,
      onChangeMilli,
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
    const [text, setText] = useState(() => formatQtyMilliForInput(valueMilli, blankWhenZero));

    useEffect(() => {
      if (!focused) {
        setText(formatQtyMilliForInput(valueMilli, blankWhenZero));
      }
    }, [valueMilli, blankWhenZero, focused]);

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
          setText(formatQtyMilliForInput(valueMilli, blankWhenZero));
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          const milli = parseQtyToMilli(e.currentTarget.value);
          onChangeMilli(milli);
          setText(formatQtyMilliForInput(milli, blankWhenZero));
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
          const cleaned = sanitizeDecimalText(e.target.value, 3, false);
          setText(cleaned);
          onChangeMilli(parseQtyToMilli(cleaned));
        }}
      />
    );
  }
);

QtyInput.displayName = 'QtyInput';
