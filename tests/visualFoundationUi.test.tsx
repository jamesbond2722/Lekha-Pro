// @vitest-environment jsdom
import React from 'react';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TopBar } from '../src/components/layout/TopBar';
import { DashboardHero } from '../src/components/dashboard/DashboardHero';
import { AppearanceModal } from '../src/components/modals/AppearanceModal';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: {
      id: 'c1',
      name: 'Sunrise Traders',
      financialYearStart: '2026-04-01',
      financialYearEnd: '2027-03-31'
    },
    currentDate: '2026-06-15',
    periodFrom: '2026-04-01',
    periodTo: '2027-03-31',
    isVisualMode: true,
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
    closeCompany: vi.fn()
  })
}));

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1', displayName: 'Asha', username: 'asha', role: 'Owner' },
    lock: vi.fn(),
    startSetup: vi.fn(),
    openManageUsers: vi.fn()
  })
}));

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute('data-theme');
});

describe('UI/UX Phase 1: Visual Foundation & Light Default', () => {
  it('launches HTML shell and Electron window in Ledger Light (#F3F5F8) without dark flash', () => {
    const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
    expect(html).not.toContain('class="dark"');
    expect(html).not.toContain('#0A192F');
    expect(html).toContain('bg-app text-fg');

    const mainCjs = fs.readFileSync(path.resolve(__dirname, '../electron/main.cjs'), 'utf8');
    expect(mainCjs).toContain("backgroundColor: '#F3F5F8'");
  });

  it('keeps TopBar focused with readable hover states and no duplicate voucher mode toggle', () => {
    render(<TopBar />);
    expect(screen.queryByRole('button', { name: /Classic/i })).toBeNull();
    expect(screen.getByText('Sunrise Traders')).toBeTruthy();

    const companyBtn = screen.getByRole('button', { name: /Sunrise Traders/i });
    expect(companyBtn.className).toContain('hover:bg-app');
    expect(companyBtn.className).toContain('text-fg');
  });

  it('renders DashboardHero as a clean surface card without broken gradients or dark-coded badges', () => {
    const { container } = render(
      <DashboardHero
        activeCompany={{ id: 'c1', name: 'Sunrise Traders' } as any}
        showFigures={true}
        setShowFigures={vi.fn()}
        onOpenShortcuts={vi.fn()}
      />
    );
    const card = container.firstElementChild as HTMLElement;
    expect(card.className).toContain('bg-surface');
    expect(card.className).not.toContain('bg-gradient-to-r    ');
    expect(screen.getByText(/Guided Desk/i)).toBeTruthy();
  });

  it('shows plain-English theme descriptions and updates the active theme in AppearanceModal', async () => {
    render(<AppearanceModal isOpen={true} onClose={vi.fn()} />);
    expect(screen.getByText('Clean white & blue (Default)')).toBeTruthy();
    expect(screen.getByText('Warm cream ledger paper')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Paper/i }));
    expect(document.documentElement.dataset.theme).toBe('paper');
  });
});
