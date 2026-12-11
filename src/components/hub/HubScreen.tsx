import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useTranslation } from '../../i18n/LanguageContext';
import { isViewEnabled } from '../../config/releaseScope';
import { fetchFeatureFlags, type FeatureFlagRecord } from '../../services/featureService';
import { useShortcut } from '../../shortcuts/useShortcut';
import { useEscapeUnwind } from '../../hooks/useTabState';
import { ErrorBoundary } from '../common/ErrorBoundary';
import type { AppView } from '../../types';
import { HUB_FOCUS_LIST_EVENT, type HubConfig, type ResolvedHubEntry } from './hubTypes';
import { moveSelection, pickSection, resolveHubEntries, sectionFromMetadata } from './hubEngine';
import { useRememberedSection } from './useHubSection';
import { HubLockedPane } from './HubLockedPane';

interface Props {
  config: HubConfig;
  /** Draws the screen for one entry. Not called for locked entries. */
  renderTarget: (resolved: ResolvedHubEntry) => React.ReactNode;
  /** True when the company keeps partner records (see TaxHubView). */
  hasPartners?: boolean;
  /** Called when the user picks a ready entry (click or Enter), never on load. Used to open "own tab" screens. */
  onActivate?: (resolved: ResolvedHubEntry) => void;
}

/**
 * Reusable hub: list of sections on the left, the chosen screen on the right.
 * Keys: Up/Down move, Enter opens, Tab goes to the content, Esc (or Shift+Tab) back to the list.
 */
export const HubScreen: React.FC<Props> = ({ config, renderTarget, hasPartners, onActivate }) => {
  const { tr } = useTranslation();
  const { activeTab } = useApp();
  const { remembered, save, error: memoryError } = useRememberedSection(config.id);
  const [flags, setFlags] = useState<Record<string, FeatureFlagRecord> | null>(null);
  const [flagError, setFlagError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [highlightId, setHighlightId] = useState<string | undefined>(undefined);
  const [zone, setZone] = useState<'list' | 'content'>('list');
  const listRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    const load = () => {
      fetchFeatureFlags()
        .then((f) => { if (alive) { setFlags(f); setFlagError(null); } })
        .catch((e: unknown) => { if (alive) setFlagError(e instanceof Error ? e.message : 'Could not read company features.'); });
    };
    load();
    window.addEventListener('lekhapro_features_changed', load);
    return () => {
      alive = false;
      window.removeEventListener('lekhapro_features_changed', load);
    };
  }, []);

  const visible = useMemo(
    () =>
      resolveHubEntries(config.entries, {
        isViewEnabled: (v) => isViewEnabled(v as AppView),
        isFeatureOn: (key) => (flags === null ? undefined : flags[key]?.enabled ?? false),
        hasPartners
      }),
    [config.entries, flags, hasPartners]
  );

  const requested = sectionFromMetadata(activeTab?.metadata);

  // Choose the section: deep link, then remembered, then default. Waits until the memory is read.
  useEffect(() => {
    if (remembered === undefined) return;
    const next = pickSection(visible, requested, remembered, config.defaultSection);
    setSelectedId((cur) => (requested || !cur || !visible.some((v) => v.entry.id === cur) ? next : cur));
  }, [visible, requested, remembered, config.defaultSection]);

  useEffect(() => {
    if (selectedId) setHighlightId(selectedId);
  }, [selectedId]);

  const choose = useCallback(
    (id: string, focusContent: boolean) => {
      setSelectedId(id);
      setHighlightId(id);
      save(id);
      const picked = visible.find((v) => v.entry.id === id);
      if (picked && picked.state === 'ready') onActivate?.(picked);
      if (focusContent) window.setTimeout(() => contentRef.current?.focus(), 0);
    },
    [save, visible, onActivate]
  );

  const focusList = useCallback(() => listRef.current?.focus(), []);
  const focusContent = useCallback(() => contentRef.current?.focus(), []);

  useShortcut({ scope: 'list', includeGlobal: true, handlers: { hub_focus_list: focusList, hub_focus_content: focusContent } });
  useEscapeUnwind(zone === 'content', focusList);
  useEffect(() => {
    window.addEventListener(HUB_FOCUS_LIST_EVENT, focusList);
    return () => window.removeEventListener(HUB_FOCUS_LIST_EVENT, focusList);
  }, [focusList]);

  const onListKeyDown = (e: React.KeyboardEvent) => {
    const idx = Math.max(0, visible.findIndex((v) => v.entry.id === highlightId));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = moveSelection(idx, visible.length, e.key === 'ArrowDown' ? 1 : -1);
      setHighlightId(visible[n]?.entry.id);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightId) choose(highlightId, true);
    } else if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      focusContent();
    }
  };

  const onContentKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Tab' && e.shiftKey && e.target === e.currentTarget) {
      e.preventDefault();
      focusList();
    }
  };

  const selected = visible.find((v) => v.entry.id === selectedId);

  return (
    <div className="h-full min-h-0 flex bg-app text-fg" data-hub={config.id}>
      <div
        ref={listRef}
        role="listbox"
        tabIndex={0}
        aria-label={tr(config.title)}
        aria-activedescendant={highlightId ? `hub-${config.id}-${highlightId}` : undefined}
        onKeyDown={onListKeyDown}
        onFocus={() => setZone('list')}
        className="w-56 shrink-0 border-r border-line bg-surface overflow-y-auto focus:outline-none focus:ring-1 focus:ring-accent"
      >
        <div className="px-3 py-2 text-2xs uppercase font-mono font-bold tracking-wider text-fg-muted">{tr(config.title)}</div>
        {visible.map(({ entry, state }) => {
          const Icon = entry.icon;
          const isSel = entry.id === selectedId;
          const isHi = entry.id === highlightId;
          return (
            <div
              key={entry.id}
              id={`hub-${config.id}-${entry.id}`}
              role="option"
              aria-selected={isSel}
              aria-disabled={state === 'locked'}
              onClick={() => choose(entry.id, false)}
              className={`flex items-center gap-2 px-3 py-1.5 text-xs cursor-pointer ${
                isSel ? 'bg-accent text-accent-fg font-bold' : 'hover:bg-app'
              } ${isHi && !isSel ? 'ring-1 ring-inset ring-accent' : ''} ${state === 'locked' && !isSel ? 'text-fg-muted opacity-70' : ''}`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden />
              <span className="truncate">{tr(entry.label)}</span>
            </div>
          );
        })}
      </div>

      <div
        ref={contentRef}
        tabIndex={0}
        onFocusCapture={() => setZone('content')}
        onKeyDown={onContentKeyDown}
        className="flex-1 min-w-0 min-h-0 overflow-auto focus:outline-none"
      >
        {(memoryError || flagError) && (
          <div role="alert" className="m-2 p-2 rounded border border-danger text-danger text-xs">{memoryError || flagError}</div>
        )}
        {remembered === undefined || flags === null ? (
          <div className="h-full flex items-center justify-center text-xs text-fg-muted">{tr('Loading…')}</div>
        ) : visible.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-fg-muted">{tr('No screens are available in this hub.')}</div>
        ) : selected ? (
          <ErrorBoundary scope="tab" screenTitle={selected.entry.label} resetKey={selected.entry.id} onReset={focusList}>
            {selected.state === 'locked' && selected.entry.featureKey ? (
              <HubLockedPane label={selected.entry.label} featureKey={selected.entry.featureKey} />
            ) : (
              <div key={selected.entry.id} className="h-full min-h-0">{renderTarget(selected)}</div>
            )}
          </ErrorBoundary>
        ) : null}
      </div>
    </div>
  );
};
