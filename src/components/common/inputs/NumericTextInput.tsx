import React, { forwardRef } from 'react';
import { guardNumericWheel, sanitizeDecimalText } from './numericInputHelpers';

export interface NumericTextInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  allowDecimal?: boolean;
  allowNegative?: boolean;
  maxDecimals?: number;
}

/**
 * Drop-in safe numeric input using text + decimal/numeric keypad.
 * Eliminates browser number-spinner quirks (wheel/arrow stepping, scientific
 * notation e/E/+) while preserving existing string/number controlled state
 * and grid ArrowUp/ArrowDown navigation handlers.
 */
export const NumericTextInput = forwardRef<HTMLInputElement, NumericTextInputProps>(
  (
    {
      allowDecimal = true,
      allowNegative = false,
      maxDecimals = 4,
      className = '',
      onKeyDown,
      onWheel,
      onChange,
      step: _step,
      min: _min,
      max: _max,
      ...rest
    },
    ref
  ) => {
    const decimals = allowDecimal ? maxDecimals : 0;

    return (
      <input
        {...rest}
        ref={ref}
        type="text"
        inputMode={allowDecimal ? 'decimal' : 'numeric'}
        className={`tabular-nums ${className}`.trim()}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (e.defaultPrevented) return;
          if (e.ctrlKey || e.metaKey || e.altKey || e.key.length > 1) return;
          if (e.key >= '0' && e.key <= '9') return;
          if (allowDecimal && e.key === '.' && !e.currentTarget.value.includes('.')) return;
          if (allowNegative && e.key === '-' && e.currentTarget.selectionStart === 0 && !e.currentTarget.value.includes('-')) {
            return;
          }
          e.preventDefault();
        }}
        onWheel={(e) => {
          guardNumericWheel(e);
          onWheel?.(e);
        }}
        onChange={(e) => {
          const cleaned = sanitizeDecimalText(e.target.value, decimals, allowNegative);
          if (cleaned !== e.target.value) {
            e.target.value = cleaned;
          }
          onChange?.(e);
        }}
      />
    );
  }
);

NumericTextInput.displayName = 'NumericTextInput';
