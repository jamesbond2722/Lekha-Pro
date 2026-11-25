import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Wrench } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useShortcut } from '../../shortcuts/useShortcut';
import {
  ToolsActions,
  ToolsMenuItem,
  buildToolsMenu,
  flatMenuItems,
  moveMenuIndex
} from './toolsMenuItems';

/** Underlines the letter that runs the item. */
const MnemonicLabel: React.FC<{ label: string; mnemonic: string }> = ({ label, mnemonic }) => {
  const at = label.toLowerCase().indexOf(mnemonic.toLowerCase());
  if (at < 0) return <span>{label}</span>;
  return (
    <span>
      {label.slice(0, at)}
      <u>{label.slice(at, at + 1)}</u>
      {label.slice(at + 1)}
    </span>
  );
};

export const ToolsMenu: React.FC = () => {
  const {
    setActiveView,
    setIsCompanyModalOpen,
    setIsDateModalOpen,
    setIsPeriodModalOpen,
    setIsLockDateModalOpen,
    setIsShortcutsModalOpen,
    setIsVisualMode
  } = useApp();
  const { user, lock, openManageUsers } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const actions: ToolsActions = {
    backup_restore: () => setActiveView('backupRestore'),
    tally_xml: () => setActiveView('xmlMigration'),
    companies: () => setIsCompanyModalOpen(true),
    working_date: () => setIsDateModalOpen(true),
    period: () => setIsPeriodModalOpen(true),
    lock_books: () => setIsLockDateModalOpen(true),
    close_year: () => setActiveView('yearEndClosing'),
    change_history: () => setActiveView('editLog'),
    company_features: () => setActiveView('features'),
    installation_check: () => setActiveView('systemCheck'),
    manage_users: openManageUsers,
    lock_screen: lock,
    guided_mode: () => setIsVisualMode(true),
    classic_mode: () => setIsVisualMode(false),
    shortcuts_help: () => setIsShortcutsModalOpen(true)
  };

  const groups = buildToolsMenu(actions, { isOwner: user?.role === 'Owner' });
  const items = flatMenuItems(groups);

  const close = useCallback(() => setIsOpen(false), []);

  useShortcut({
    scope: 'global',
    handlers: {
      open_tools: () => setIsOpen((open) => !open),
      open_backup: () => {
        setIsOpen(false);
        setActiveView('backupRestore');
      }
    }
  });

  useEffect(() => {
    if (!isOpen) return;
    setActiveIndex(0);
    const frame = requestAnimationFrame(() => itemRefs.current[0]?.focus());
    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        close();
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [isOpen, close]);

  const runItem = (item: ToolsMenuItem) => {
    const action = actions[item.id];
    close();
    action?.();
  };

  const moveTo = (index: number) => {
    setActiveIndex(index);
    itemRefs.current[index]?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveTo(moveMenuIndex(activeIndex, 1, items.length));
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveTo(moveMenuIndex(activeIndex, -1, items.length));
      return;
    }
    if (event.key === 'Home') {
      event.preventDefault();
      moveTo(0);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      moveTo(items.length - 1);
      return;
    }
    if (/^[a-zA-Z]$/.test(event.key)) {
      const match = items.find((item) => item.mnemonic === event.key.toLowerCase());
      if (match) {
        event.preventDefault();
        runItem(match);
      }
    }
  };

  let runningIndex = -1;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        title="Tools (Alt+T): backup, company, users and settings"
        className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded text-xs font-semibold border transition ${
          isOpen
            ? 'bg-accent text-accent-fg border-line'
            : 'bg-surface text-fg border-line hover:border-accent'
        }`}
      >
        <Wrench className="w-3.5 h-3.5" />
        <span>Tools</span>
        <span className="text-xs opacity-70">Alt+T</span>
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Tools"
          tabIndex={-1}
          onKeyDown={handleKeyDown}
          className="absolute right-0 top-full mt-1 w-72 bg-surface border border-line rounded-lg shadow-2xl z-40 py-1 text-fg"
        >
          {groups.map((group) => (
            <div key={group.id} className="py-1">
              <div className="px-3 py-1 text-xs uppercase tracking-wide text-fg-muted">{group.label}</div>
              {group.items.map((item) => {
                runningIndex += 1;
                const index = runningIndex;
                const isActive = index === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    ref={(element) => {
                      itemRefs.current[index] = element;
                    }}
                    onFocus={() => setActiveIndex(index)}
                    onClick={() => runItem(item)}
                    className={`w-full text-left px-4 py-1.5 text-xs flex items-center justify-between transition ${
                      isActive ? 'bg-app text-fg' : 'hover:bg-app'
                    }`}
                  >
                    <MnemonicLabel label={item.label} mnemonic={item.mnemonic} />
                    {item.hint && <span className="text-fg-muted text-xs">{item.hint}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
