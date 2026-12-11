import React, { useEffect } from 'react';
import { Keycap } from './Keycap';

export interface RowContextAction {
  id: string;
  label: string;
  shortcut?: string;
  danger?: boolean;
  onSelect: () => void;
}

export interface RowContextMenuProps {
  position: { x: number; y: number } | null;
  actions: RowContextAction[];
  onClose: () => void;
}

export const RowContextMenu: React.FC<RowContextMenuProps> = ({ position, actions, onClose }) => {
  useEffect(() => {
    if (!position) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    const onClick = () => onClose();
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClick);
    };
  }, [position, onClose]);

  if (!position) return null;

  return (
    <div
      role="menu"
      style={{ top: position.y, left: position.x }}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed z-50 min-w-[200px] rounded-lg border border-line bg-surface shadow-floating py-1 text-xs"
    >
      {actions.map((act) => (
        <button
          key={act.id}
          type="button"
          role="menuitem"
          onClick={() => {
            onClose();
            act.onSelect();
          }}
          className={`w-full px-3 py-1.5 text-left flex items-center justify-between gap-3 hover:bg-row-selected ${
            act.danger ? 'text-danger font-medium' : 'text-fg'
          }`}
        >
          <span>{act.label}</span>
          {act.shortcut && <Keycap keys={act.shortcut} />}
        </button>
      ))}
    </div>
  );
};
