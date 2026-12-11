// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { buildSidebarNavGroups } from '../src/components/layout/sidebarNavItems';
import { SIDEBAR_SHORTCUT_IDS } from '../src/components/layout/sidebarShortcutHints';
import { SidebarNav } from '../src/components/layout/SidebarNav';
import { FIRST_RUN_TOUR } from '../src/content/tourRegistry';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeView: 'dashboard', setActiveView: vi.fn(), openTab: vi.fn(), openVoucherModal: vi.fn(),
    activeCompany: { id: 'c1', name: 'Test Co', entityType: 'PROPRIETORSHIP' }, pluginSettings: {}
  })
}));
vi.mock('../src/hooks/useFeature', () => ({ useFeature: () => true }));
vi.mock('../src/components/modals/wizardSteps/useEntityRegistry', () => ({ useEntityRegistry: () => ({ registry: {} }) }));
vi.mock('../src/i18n/LanguageContext', () => ({
  useTranslation: () => ({ t: (k: string) => k, tr: (s: string) => s, tm: (s: string) => s, language: 'en' })
}));

afterEach(() => cleanup());

const sidebarIds = buildSidebarNavGroups({
  activeView: 'dashboard', isInventoryEnabled: true, isGstEnabled: true, showPartnerEntries: true,
  setActiveView: () => {}, openTab: () => {}, openVoucherModal: () => {}
}).flatMap((g) => g.items.map((i) => i.id));

const allSteps = FIRST_RUN_TOUR.steps;

describe('tour steps that point at the sidebar', () => {
  it('every sidebar anchor in the tours is an element the sidebar really draws', () => {
    const { container } = render(<SidebarNav />);
    const drawn = new Set(Array.from(container.querySelectorAll('[data-tour-anchor]')).map((e) => e.getAttribute('data-tour-anchor')));
    const sidebarSteps = allSteps.filter((s) => s.anchorId.startsWith('tour-sidebar-'));
    expect(sidebarSteps.length).toBeGreaterThan(0);
    for (const s of sidebarSteps) expect(drawn.has(s.anchorId), `${s.id} -> ${s.anchorId}`).toBe(true);
  });
  it('the Create Voucher step points at the New Sale button, which exists', () => {
    const { container } = render(<SidebarNav />);
    expect(container.querySelector('[data-tour-anchor="tour-create-voucher-btn"]')).not.toBeNull();
  });
  it('no tour step points at a removed sidebar entry', () => {
    const removed = ['sales', 'purchase', 'scanBill', 'voiceAssistant', 'receipt', 'daybook', 'masters', 'bs', 'pnl', 'tb', 'ledger',
      'outstanding', 'stock', 'fixedAssetsSchedule', 'yearEndPack', 'reconciliationWorkbench', 'gst', 'banking', 'tax', 'partners',
      'backup', 'migration', 'plugins', 'settings'];
    for (const s of allSteps) for (const id of removed) expect(s.anchorId, s.id).not.toBe(`tour-sidebar-${id}`);
  });
});

describe('sidebar shortcut hints', () => {
  it('every hint entry belongs to an entry the sidebar still has (no stale ids)', () => {
    for (const id of Object.keys(SIDEBAR_SHORTCUT_IDS)) expect(sidebarIds, id).toContain(id);
  });
});
