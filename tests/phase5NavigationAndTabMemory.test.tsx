// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, act, renderHook, cleanup } from '@testing-library/react';
import { useWorkspaceTabs } from '../src/context/useWorkspaceTabs';
import { useEscapeUnwind, useTabState } from '../src/hooks/useTabState';
import { clearTabMemory, getTabMemory, setTabMemory } from '../src/shared/tabViewMemory';
import { KeyboardList } from '../src/components/common/KeyboardList';

describe('Phase 5: Side-by-side Tabs, Tab State Memory, Esc Unwind & KeyboardList Scroll', () => {
  afterEach(() => {
    clearTabMemory();
    cleanup();
  });

  it('E2: opens separate side-by-side tabs for different ledgers and stock items and walks back history on close', () => {
    const { result } = renderHook(() => useWorkspaceTabs());

    act(() => {
      result.current.openTab('trialBalance', 'Trial Balance');
    });
    act(() => {
      result.current.openTab('ledgerStatement', 'HDFC Bank', { ledgerId: 'l1', ledgerName: 'HDFC Bank' });
    });
    act(() => {
      result.current.openTab('ledgerStatement', 'Cash Account', { ledgerId: 'l2', ledgerName: 'Cash Account' });
    });
    act(() => {
      result.current.openTab('stockSummary', 'Rice (Stock)', { itemId: 's1', itemName: 'Rice' });
    });
    act(() => {
      result.current.openTab('stockSummary', 'Wheat (Stock)', { itemId: 's2', itemName: 'Wheat' });
    });

    const ids = result.current.tabs.map((t) => t.id);
    expect(ids).toContain('tab_trialBalance');
    expect(ids).toContain('tab_ledgerStatement_l1');
    expect(ids).toContain('tab_ledgerStatement_l2');
    expect(ids).toContain('tab_stockSummary_s1');
    expect(ids).toContain('tab_stockSummary_s2');

    setTabMemory('tab_ledgerStatement_l1', 'selectedIdx', 4);
    setTabMemory('tab_ledgerStatement_l2', 'selectedIdx', 9);

    act(() => {
      result.current.closeActiveTab(); // closes s2 -> returns to s1
    });
    expect(result.current.activeTabId).toBe('tab_stockSummary_s1');

    act(() => {
      result.current.switchTab('tab_ledgerStatement_l2');
    });
    act(() => {
      result.current.closeActiveTab(); // closes l2 -> returns to s1 (previous in history), clears l2 memory only
    });
    expect(getTabMemory('tab_ledgerStatement_l2', 'selectedIdx', 0)).toBe(0);
    expect(getTabMemory('tab_ledgerStatement_l1', 'selectedIdx', 0)).toBe(4);
  });

  it('E1: useTabState preserves per-tab filters & cursor across remount and useEscapeUnwind intercepts Esc', () => {
    const tabId = 'tab_stockSummary';
    const { result, unmount } = renderHook(() => useTabState(tabId, 'godown', ''));

    act(() => {
      result.current[1]('godown_main');
    });
    unmount();

    const { result: remounted } = renderHook(() => useTabState(tabId, 'godown', ''));
    expect(remounted.current[0]).toBe('godown_main');

    const onUnwind = vi.fn();
    renderHook(() => useEscapeUnwind(true, onUnwind));
    const ev = new CustomEvent('lekhapro_escape_unwind', { cancelable: true });
    window.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(onUnwind).toHaveBeenCalledTimes(1);
  });

  it('E1: KeyboardList does not call scrollIntoView on initial data load, only when selectedIndex changes', () => {
    const scrollIntoViewMock = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoViewMock;

    const { rerender } = render(
      <KeyboardList
        items={[]}
        selectedIndex={0}
        getKey={(x: string) => x}
        renderItem={(x) => <div>{x}</div>}
      />
    );
    expect(scrollIntoViewMock).not.toHaveBeenCalled();

    // Data finishes loading (0 -> 3 items) while selectedIndex stays 0: must NOT jump scroll
    rerender(
      <KeyboardList
        items={['Row 1', 'Row 2', 'Row 3']}
        selectedIndex={0}
        getKey={(x: string) => x}
        renderItem={(x) => <div>{x}</div>}
      />
    );
    expect(scrollIntoViewMock).not.toHaveBeenCalled();

    // User presses ArrowDown -> selectedIndex becomes 2: now scrollIntoView keeps row visible
    rerender(
      <KeyboardList
        items={['Row 1', 'Row 2', 'Row 3']}
        selectedIndex={2}
        getKey={(x: string) => x}
        renderItem={(x) => <div>{x}</div>}
      />
    );
    expect(scrollIntoViewMock).toHaveBeenCalledTimes(1);
  });
});
