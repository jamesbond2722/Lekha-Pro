import React, { useEffect, useState } from 'react';

export interface KeycapProps {
  keys: string;
  onAccent?: boolean;
  revealOnAlt?: boolean;
  className?: string;
}

/**
 * Phase 2A Shared UI Primitive:
 * Crisp keyboard shortcut badge that adapts to button contrast and optionally
 * emphasizes when the user holds the Alt key (PL4).
 */
export const Keycap: React.FC<KeycapProps> = ({
  keys,
  onAccent = false,
  revealOnAlt = false,
  className = '',
}) => {
  const [altHeld, setAltHeld] = useState(false);

  useEffect(() => {
    if (!revealOnAlt || typeof window === 'undefined') return;
    const onDown = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setAltHeld(true);
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setAltHeld(false);
    };
    const onBlur = () => setAltHeld(false);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [revealOnAlt]);

  if (revealOnAlt && !altHeld) return null;

  const baseTone = onAccent
    ? 'bg-accent-fg/15 text-accent-fg border-accent-fg/30'
    : 'bg-app text-fg-secondary border-line';

  return (
    <kbd
      aria-hidden="true"
      className={`inline-flex items-center px-1.5 py-0.5 rounded border text-2xs font-mono font-semibold leading-none tracking-tight select-none shrink-0 ${baseTone} ${className}`}
    >
      {keys}
    </kbd>
  );
};
