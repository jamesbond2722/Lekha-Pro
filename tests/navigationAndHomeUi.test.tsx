// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SidebarNav } from '../src/components/layout/SidebarNav';
import { DashboardView } from '../src/components/dashboard/DashboardView';

const mockSetActiveView = vi.fn();
const mockOpenTab = vi.fn();
const mockOpenVoucherModal = vi.fn();
const mockSetIsShortcutsModalOpen = vi.fn();

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: {
      id: 'c1',
      name: 'Kaveri Hardware',
      entityType: 'PROPRIETORSHIP',
      financialYearStart: '2026-04-01',
      financialYearEnd: '2027-03-31',
      gstin: ''
    },
    activeView: 'dashboard',
    setActiveView: mockSetActiveView,
    openTab: mockOpenTab,
    openVoucherModal: mockOpenVoucherModal,
    setIsShortcutsModalOpen: mockSetIsShortcutsModalOpen,
    vouchers: [],
    stockItems: [],
    ledgers: [],
    currentDate: '2026-05-15'
  })
}));

vi.mock('../src/hooks/useFeature', () => ({
  useFeature: () => true
}));

vi.mock('../src/components/modals/wizardSteps/useEntityRegistry', () => ({
  useEntityRegistry: () => ({
    registry: {
      PROPRIETORSHIP: { label: 'Proprietorship', partnerRecords: false }
    }
  })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('UI/UX Phase 2: Collapsible Sidebar & Decluttered Home', () => {
  it('renders SidebarNav sections, triggers navigation, and collapses to an icon rail', () => {
    const { container } = render(<SidebarNav />);
    const aside = container.querySelector('aside') as HTMLElement;
    expect(aside.className).toContain('w-56');
    expect(screen.getByText('Billing & Books')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'New Sale' }));
    expect(mockOpenVoucherModal).toHaveBeenCalledWith('Sales');

    fireEvent.click(screen.getByRole('button', { name: 'Balance Sheet' }));
    expect(mockSetActiveView).toHaveBeenCalledWith('balanceSheet');

    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(aside.className).toContain('w-14');
    expect(screen.queryByText('Billing & Books')).toBeNull();
  });

  it('shows Getting started checklist when company has no vouchers and lets user dismiss it', () => {
    render(<DashboardView />);
    expect(screen.getByText('Getting started with your books')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Open Masters/i }));
    expect(mockOpenTab).toHaveBeenCalledWith('masters', 'Masters');

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss getting started guide' }));
    expect(screen.queryByText('Getting started with your books')).toBeNull();
  });
});
