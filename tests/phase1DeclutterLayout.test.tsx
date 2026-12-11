// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SidebarNav } from '../src/components/layout/SidebarNav';
import { WorkspaceFooter } from '../src/components/layout/WorkspaceFooter';
import { SettingsHubView } from '../src/components/settings/SettingsHubView';
import { DEFAULT_PLUGIN_SETTINGS } from '../src/config/defaults';

let mockActiveView = 'dashboard';
let mockActiveTab: any = { id: 'home', title: 'Home', view: 'dashboard' };
const mockSetActiveView = vi.fn();
const mockOpenVoucherModal = vi.fn();
const mockSetIsCalculatorOpen = vi.fn();
const mockSetIsShortcutsModalOpen = vi.fn();
const mockSetIsGlossaryModalOpen = vi.fn();

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Nandi Foods', fileName: 'Nandi.lekha', entityType: 'PROPRIETORSHIP' },
    activeView: mockActiveView,
    activeTab: mockActiveTab,
    setActiveView: mockSetActiveView,
    openTab: vi.fn(),
    openVoucherModal: mockOpenVoucherModal,
    isVoucherModalOpen: false,
    voucherModalType: 'Payment',
    setIsDateModalOpen: vi.fn(),
    setIsPeriodModalOpen: vi.fn(),
    setIsCompanyModalOpen: vi.fn(),
    handleEscapeBack: vi.fn(),
    currentDate: '2026-06-10',
    isCalculatorOpen: false,
    setIsCalculatorOpen: mockSetIsCalculatorOpen,
    setIsShortcutsModalOpen: mockSetIsShortcutsModalOpen,
    setIsGlossaryModalOpen: mockSetIsGlossaryModalOpen,
    pluginSettings: { ...DEFAULT_PLUGIN_SETTINGS },
    updatePluginSettings: vi.fn(),
    isVisualMode: true,
    setIsVisualMode: vi.fn()
  })
}));

vi.mock('../src/hooks/useFeature', () => ({
  useFeature: () => true
}));

vi.mock('../src/components/modals/wizardSteps/useEntityRegistry', () => ({
  useEntityRegistry: () => ({
    registry: { PROPRIETORSHIP: { label: 'Proprietorship', partnerRecords: false } }
  })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  mockActiveView = 'dashboard';
  mockActiveTab = { id: 'home', title: 'Home', view: 'dashboard' };
});

describe('Phase 1 Declutter: Auto-Collapsing Sidebar, Unified Settings & Slim Footer', () => {
  it('auto-collapses SidebarNav outside Home and unifies sidebar Settings entry', () => {
    mockActiveView = 'trialBalance';
    const { container } = render(<SidebarNav />);
    const aside = container.querySelector('aside') as HTMLElement;
    expect(aside.className).toContain('w-14');

    fireEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }));
    expect(aside.className).toContain('w-56');
    expect(screen.queryByText('Company Features')).toBeNull();
    expect(screen.getByText('Settings')).toBeTruthy();
  });

  it('switches cleanly across all 4 categories in unified SettingsHubView', () => {
    mockActiveView = 'configure';
    render(<SettingsHubView defaultSection="vouchers" />);
    expect(screen.getByText('Settings & Preferences')).toBeTruthy();
    expect(screen.getByText('Voucher Entry & Safety Controls')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Theme & Text Size/i }));
    expect(screen.getByText('Clean white & blue (Default)')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Language & Fonts/i }));
    expect(screen.getByText(/Language & Offline Designer Typography/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Company Modules \(F11\)/i }));
    expect(screen.getByPlaceholderText(/Search features/i)).toBeTruthy();
  });

  it('renders WorkspaceFooter as one unified bar with contextual shortcuts and tools', () => {
    mockActiveView = 'vouchers';
    render(<WorkspaceFooter />);
    expect(screen.getByText('Nandi.lekha')).toBeTruthy();
    expect(screen.getByText('FY 26-27', { exact: false })).toBeTruthy();
    // Voucher view omits duplicate F4..F9 buttons in footer
    expect(screen.queryByRole('button', { name: /Contra \(F4\)/i })).toBeNull();
    expect(screen.getByRole('button', { name: /Features \(F11\)/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /F1 Help/i }));
    expect(mockSetIsShortcutsModalOpen).toHaveBeenCalledWith(true);
  });
});
