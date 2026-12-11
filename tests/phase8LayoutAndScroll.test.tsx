// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import * as fs from 'fs';
import * as path from 'path';
import { TopBar } from '../src/components/layout/TopBar';
import { TabBar } from '../src/components/layout/TabBar';
import { TallyMigrationView } from '../src/components/utilities/TallyMigrationView';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Test Co', financialYearStart: '2024-04-01', financialYearEnd: '2025-03-31' },
    ledgers: [],
    vouchers: [],
    stockItems: [],
    periodFrom: '2024-04-01',
    periodTo: '2025-03-31',
    currentDate: '2024-06-15',
    isVisualMode: false,
    setIsVisualMode: vi.fn(),
    setIsGoToModalOpen: vi.fn(),
    setIsShortcutsModalOpen: vi.fn(),
    setIsDateModalOpen: vi.fn(),
    setIsPeriodModalOpen: vi.fn(),
    setIsCompanyModalOpen: vi.fn(),
    setIsAppearanceModalOpen: vi.fn(),
    setIsGlossaryModalOpen: vi.fn(),
    setIsLockDateModalOpen: vi.fn(),
    setActiveView: vi.fn(),
    closeCompany: vi.fn(),
    saveLedger: vi.fn(),
    saveVoucher: vi.fn(),
    refreshData: vi.fn(),
    tabs: [{ id: 'tab_home', title: 'Home', view: 'dashboard', isPinned: true, closable: false }],
    activeTabId: 'tab_home',
    switchTab: vi.fn(),
    closeTab: vi.fn(),
    voucherDraft: { draft: { isDirty: false } }
  })
}));

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1', displayName: 'Owner', username: 'owner', role: 'Owner' },
    lock: vi.fn(),
    startSetup: vi.fn(),
    openManageUsers: vi.fn()
  })
}));

describe('Phase 8: TopBar Layering, Workspace Scrolling & Accessible Scrollbars', () => {
  afterEach(() => {
    cleanup();
  });

  it('stacks TopBar and ToolsMenu dropdown cleanly above TabBar', () => {
    const { container } = render(
      <>
        <TopBar />
        <TabBar />
      </>
    );
    const header = container.querySelector('header') as HTMLElement;
    expect(header.className).toContain('z-40');

    const tabBar = container.querySelector('.z-10') as HTMLElement;
    expect(tabBar).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Tools/i }));
    const toolsMenu = screen.getByRole('menu', { name: 'Tools' });
    expect(toolsMenu.className).toContain('z-50');
  });

  it('gives TallyMigrationView a full-height overflow-y-auto container and 14px scrollbars in index.css', () => {
    const { container } = render(<TallyMigrationView />);
    const scrollWrapper = container.firstElementChild as HTMLElement;
    expect(scrollWrapper.className).toContain('overflow-y-auto');
    expect(scrollWrapper.className).toContain('min-h-0');

    const css = fs.readFileSync(path.resolve(__dirname, '../src/index.css'), 'utf8');
    expect(css).toContain('width: 14px;');
    expect(css).toContain('height: 14px;');
    expect(css).toContain('min-height: 44px;');
  });
});
