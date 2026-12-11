// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { SHORTCUT_DEFINITIONS } from '../src/shortcuts/shortcutMap';
import { SIDEBAR_SHORTCUT_IDS, sidebarHint } from '../src/components/layout/sidebarShortcutHints';
import { SidebarNav } from '../src/components/layout/SidebarNav';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeView: 'dashboard',
    setActiveView: vi.fn(),
    openTab: vi.fn(),
    openVoucherModal: vi.fn(),
    activeCompany: { id: 'c1', name: 'Test Co', entityType: 'PROPRIETORSHIP' },
    pluginSettings: {}
  })
}));

vi.mock('../src/hooks/useFeature', () => ({
  useFeature: () => true
}));

vi.mock('../src/components/modals/wizardSteps/useEntityRegistry', () => ({
  useEntityRegistry: () => ({ registry: {} })
}));

vi.mock('../src/i18n/LanguageContext', () => ({
  useTranslation: () => ({
    t: (k: string) => k,
    tr: (s: string) => s,
    tm: (s: string) => s,
    language: 'en'
  })
}));

afterEach(() => {
  cleanup();
});

describe('Round 5 Task 3: SidebarNav shortcut hints and tabIndex=-1', () => {
  it('maps every sidebar shortcut id to a real entry in SHORTCUT_DEFINITIONS', () => {
    const ids = new Set(SHORTCUT_DEFINITIONS.map((d) => d.id));
    for (const [itemId, spec] of Object.entries(SIDEBAR_SHORTCUT_IDS)) {
      expect(ids.has(spec.id), `Invalid shortcut id "${spec.id}" for sidebar "${itemId}"`).toBe(true);
    }
    // Hub keys show only on the Gateway home; the old per-screen ids are gone from the sidebar.
    expect(sidebarHint('accountsHub', false)).toBeUndefined();
    expect(sidebarHint('accountsHub', true)).toBe('F');
    expect(sidebarHint('dataHub', true)).toBe('Y');
    expect(sidebarHint('home', false)).toBeTruthy();
    expect(sidebarHint('daybook', true)).toBeUndefined();
  });

  it('keeps all SidebarNav buttons out of Tab order', () => {
    render(<SidebarNav />);
    const aside = screen.getByLabelText('Primary navigation');
    const tabbableButtons = Array.from(aside.querySelectorAll('button')).filter((b) => b.tabIndex >= 0);
    expect(tabbableButtons).toEqual([]);
  });
});
