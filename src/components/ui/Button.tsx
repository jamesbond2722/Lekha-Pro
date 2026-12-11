import React from 'react';
import { Keycap } from './Keycap';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  shortcut?: string;
  revealShortcutOnAlt?: boolean;
  leftIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-accent text-accent-fg border border-transparent font-semibold hover:opacity-90',
  secondary:
    'bg-surface text-fg border border-line font-medium hover:bg-surface-subtle',
  ghost:
    'bg-transparent text-fg-secondary border border-transparent font-medium hover:bg-surface-subtle hover:text-fg',
  danger:
    'bg-danger text-accent-fg border border-transparent font-semibold hover:opacity-90',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-7 px-2.5 text-xs gap-1.5',
  md: 'h-8 px-3 text-sm gap-2',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      shortcut,
      revealShortcutOnAlt = false,
      leftIcon,
      children,
      className = '',
      type = 'button',
      ...rest
    },
    ref,
  ) => {
    const isSolidDark = variant === 'primary' || variant === 'danger';
    return (
      <button
        ref={ref}
        type={type}
        className={`inline-flex items-center justify-center rounded-md transition whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-accent ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
        {...rest}
      >
        {leftIcon && <span className="shrink-0 inline-flex items-center">{leftIcon}</span>}
        <span>{children}</span>
        {shortcut && (
          <Keycap
            keys={shortcut}
            onAccent={isSolidDark}
            revealOnAlt={revealShortcutOnAlt}
          />
        )}
      </button>
    );
  },
);

Button.displayName = 'Button';
