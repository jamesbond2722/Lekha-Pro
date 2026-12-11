import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  getShortcutsByCategory,
  getShortcutsByScope,
  ShortcutDef,
  ShortcutScope
} from '../../shortcuts/shortcutMap';
import { BookOpen, Keyboard, Search, Sparkles, X } from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';
import { isReportView, NON_HOME_SCREEN_TITLES, REPORT_VIEW_TITLES } from '../../shortcuts/reportViewScopes';
import { ModalShell } from '../common/ModalShell';

function matchesFilter(item: ShortcutDef, q: string): boolean {
  if (!q) return true;
  const hay = `${item.keyCombo} ${item.label} ${item.description}`.toLowerCase();
  return q.split(/\s+/).every((part) => hay.includes(part));
}

export const ShortcutsModal: React.FC = () => {
  const {
    isShortcutsModalOpen,
    setIsShortcutsModalOpen,
    setIsGlossaryModalOpen,
    activeTab,
    isVoucherModalOpen,
    isMasterModalOpen
  } = useApp();
  const { tr } = useTranslation();

  const [query, setQuery] = useState('');

  useEffect(() => {
    if (isShortcutsModalOpen) setQuery('');
  }, [isShortcutsModalOpen]);

  if (!isShortcutsModalOpen) return null;

  let currentScope: ShortcutScope = 'global';
  let screenTitle = 'Home Gateway';

  if (isVoucherModalOpen || activeTab?.view === 'vouchers') {
    currentScope = 'voucher';
    screenTitle = 'Voucher Entry';
  } else if (isReportView(activeTab?.view)) {
    currentScope = 'report';
    screenTitle = activeTab?.title || REPORT_VIEW_TITLES[activeTab!.view] || 'Accounting Report';
  } else if (isMasterModalOpen || activeTab?.view === 'masters') {
    currentScope = 'list';
    screenTitle = 'Masters & Chart of Accounts';
  } else if (activeTab?.view && NON_HOME_SCREEN_TITLES[activeTab.view]) {
    currentScope = 'global';
    screenTitle = activeTab.title || NON_HOME_SCREEN_TITLES[activeTab.view];
  }

  const normalized = query.trim().toLowerCase();
  const screenShortcuts = getShortcutsByScope(currentScope)
    .filter((s) => s.scope === currentScope && s.scope !== 'global')
    .filter((s) => matchesFilter(s, normalized));
  const tabShortcuts = getShortcutsByCategory('Tabs').filter((s) => matchesFilter(s, normalized));
  const functionKeys = getShortcutsByCategory('FunctionRibbon').filter((s) => matchesFilter(s, normalized));
  const globalShortcuts = getShortcutsByCategory('Global').filter((s) => matchesFilter(s, normalized));
  const gatewayLetters = getShortcutsByCategory('Gateway').filter((s) => matchesFilter(s, normalized));

  const openGlossary = () => {
    setIsShortcutsModalOpen(false);
    setIsGlossaryModalOpen?.(true);
  };

  return (
    <ModalShell
      isOpen={isShortcutsModalOpen}
      onDismiss={() => setIsShortcutsModalOpen(false)}
      ariaLabel={tr('Keyboard Shortcuts')}
      maxWidthClass="max-w-2xl"
      panelClassName="border-2 border-accent"
      header={
        <div className="px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Keyboard className="w-5 h-5 text-accent" />
            <h2 className="text-sm font-bold text-fg uppercase tracking-wider font-mono">
              {tr('Keyboard Shortcuts')} (F1 / Ctrl+/)
            </h2>
          </div>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={openGlossary}
              className="text-xs px-2.5 py-1 rounded border border-line bg-app text-accent hover:border-accent flex items-center space-x-1"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{tr('Accounting Glossary')}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsShortcutsModalOpen(false)}
              className="text-fg-muted hover:text-fg p-1"
              title="Close (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      }
    >

        <div className="px-4 pt-3 pb-2 border-b border-line bg-app space-y-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-fg-muted absolute left-2.5 top-2.5" />
            <input
              autoFocus
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr('Filter shortcuts by key or action (e.g. Print, F8, Backup)...')}
              aria-label="Filter keyboard shortcuts"
              className="w-full bg-surface border border-line focus:border-accent rounded pl-8 pr-3 py-1.5 text-xs text-fg placeholder:text-fg-muted focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-between text-xs text-fg-muted">
            <div className="flex items-center space-x-2">
              <Sparkles className="w-3.5 h-3.5 text-accent" />
              <span>{tr('Active Screen:')}</span>
              <span className="font-bold text-fg bg-surface px-2 py-0.5 rounded border border-line">
                {tr(screenTitle)}
              </span>
            </div>
            <span>{tr('Esc steps back to Home or asks to quit on Home')}</span>
          </div>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 text-xs">
          {screenShortcuts.length > 0 && (
            <ShortcutSection title={tr(screenTitle)} items={screenShortcuts} accent />
          )}
          {functionKeys.length > 0 && (
            <ShortcutSection title={tr('Bottom Strip Function Keys (F2 - F12)')} items={functionKeys} />
          )}
          {globalShortcuts.length > 0 && (
            <ShortcutSection title={tr('Global Actions')} items={globalShortcuts} />
          )}
          {tabShortcuts.length > 0 && (
            <ShortcutSection title={tr('Open Tabs (Ctrl+Tab / Ctrl+1..9)')} items={tabShortcuts} />
          )}
          {currentScope === 'global' && gatewayLetters.length > 0 && (
            <ShortcutSection title={tr('Gateway Letter Hotkeys (Press on Home)')} items={gatewayLetters} cols3 />
          )}
          {normalized &&
            screenShortcuts.length === 0 &&
            functionKeys.length === 0 &&
            globalShortcuts.length === 0 &&
            tabShortcuts.length === 0 &&
            gatewayLetters.length === 0 && (
              <div className="py-6 text-center text-fg-muted">
                No shortcuts matched &ldquo;{query}&rdquo;.
              </div>
            )}
        </div>
    </ModalShell>
  );
};

const ShortcutSection: React.FC<{
  title: string;
  items: ShortcutDef[];
  accent?: boolean;
  cols3?: boolean;
}> = ({ title, items, accent = false, cols3 = false }) => (
  <div>
    <h3 className="font-mono font-bold uppercase text-accent border-b border-line pb-1 mb-2">
      {title}
    </h3>
    <div className={`grid gap-2 ${cols3 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'}`}>
      {items.map((item) => (
        <div
          key={item.id}
          className={`flex items-center justify-between p-2 rounded border ${
            accent ? 'bg-surface border-accent' : 'bg-app border-line'
          }`}
        >
          <kbd className="bg-surface text-accent font-mono font-bold px-2 py-0.5 rounded border border-line shrink-0">
            {item.keyCombo}
          </kbd>
          <span className="text-fg ml-2 text-right">{item.description || item.label}</span>
        </div>
      ))}
    </div>
  </div>
);
