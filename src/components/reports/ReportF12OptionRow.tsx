import React, { useEffect, useRef } from 'react';
import { useTranslation } from '../../i18n/LanguageContext';

export interface OptionChoice<T extends string> {
  value: T;
  label: string;
}

interface OptionRowProps<T extends string> {
  label: string;
  hint?: string;
  value: T;
  options: Array<OptionChoice<T>>;
  onChange: (next: T) => void;
}

/**
 * Tally-style keyboard & mouse option picker row:
 * ArrowLeft / ArrowRight / Space (or mouse click) switches options;
 * Enter confirms & advances to the next row; ArrowUp/ArrowDown moves rows;
 * Backspace returns to the previous row.
 */
export function OptionRow<T extends string>({
  label,
  hint,
  value,
  options,
  onChange
}: OptionRowProps<T>): React.ReactElement {
  const { tr } = useTranslation();
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const handler = (e: Event) => {
      const delta = (e as CustomEvent<{ delta: number }>).detail?.delta ?? 1;
      const curIdx = Math.max(0, options.findIndex((o) => o.value === value));
      const nextIdx = (curIdx + delta + options.length) % options.length;
      onChange(options[nextIdx].value);
    };
    el.addEventListener('lekhapro_cycle_option', handler);
    return () => el.removeEventListener('lekhapro_cycle_option', handler);
  }, [options, value, onChange]);

  return (
    <div
      ref={rowRef}
      tabIndex={0}
      role="radiogroup"
      aria-label={label}
      data-config-option="true"
      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-line bg-app hover:border-accent focus:border-accent focus:bg-accent-soft/20 focus:outline-none focus:ring-2 focus:ring-accent text-xs transition"
    >
      <div className="min-w-0">
        <div className="font-semibold text-fg">{tr(label)}</div>
        {hint && <div className="text-[11px] text-fg-muted">{tr(hint)}</div>}
      </div>
      <div className="flex flex-wrap items-center gap-1 rounded-md border border-line bg-surface p-0.5 shrink-0">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              tabIndex={-1}
              aria-pressed={active}
              onClick={(e) => {
                e.stopPropagation();
                onChange(opt.value);
                rowRef.current?.focus();
              }}
              className={`px-2 py-0.5 rounded font-mono text-[11px] font-semibold transition ${
                active
                  ? 'bg-accent text-accent-fg shadow-sm'
                  : 'text-fg-secondary hover:text-fg hover:bg-app'
              }`}
            >
              {tr(opt.label)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
