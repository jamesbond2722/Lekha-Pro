import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Keycap } from './Keycap';

export interface PopoverMenuItem {
  id: string;
  label: string;
  shortcut?: string;
  disabled?: boolean;
  danger?: boolean;
  onSelect: () => void;
}

export interface PopoverMenuProps {
  label: string;
  shortcut?: string;
  items: PopoverMenuItem[];
  align?: 'left' | 'right';
}

export const PopoverMenu: React.FC<PopoverMenuProps> = ({
  label,
  shortcut,
  items,
  align = 'right',
}) => {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onDocKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => (i + 1) % Math.max(1, items.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => (i - 1 + Math.max(1, items.length)) % Math.max(1, items.length));
      } else if (e.key === 'Enter') {
        const chosen = items[activeIdx];
        if (chosen && !chosen.disabled) {
          e.preventDefault();
          setOpen(false);
          chosen.onSelect();
        }
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    document.addEventListener('keydown', onDocKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      document.removeEventListener('keydown', onDocKeyDown, true);
    };
  }, [open, activeIdx, items]);

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setActiveIdx(0);
          setOpen((v) => !v);
        }}
        className="h-8 px-2.5 rounded-md border border-line bg-surface text-fg text-xs font-medium inline-flex items-center gap-1.5 hover:bg-surface-subtle focus:outline-none focus:ring-2 focus:ring-accent"
      >
        <span>{label}</span>
        {shortcut && <Keycap keys={shortcut} />}
        <ChevronDown className="w-3.5 h-3.5 text-fg-muted" />
      </button>

      {open && (
        <div
          role="menu"
          className={`absolute z-40 mt-1 min-w-[210px] rounded-lg border border-line bg-surface shadow-floating py-1 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onMouseEnter={() => setActiveIdx(idx)}
              onClick={() => {
                if (item.disabled) return;
                setOpen(false);
                item.onSelect();
              }}
              className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-3 disabled:opacity-45 ${
                idx === activeIdx ? 'bg-row-selected' : 'hover:bg-row-hover'
              } ${item.danger ? 'text-danger font-medium' : 'text-fg'}`}
            >
              <span>{item.label}</span>
              {item.shortcut && <Keycap keys={item.shortcut} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
