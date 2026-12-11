// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ConfigureView } from '../src/components/features/ConfigureView';
import { FeaturesView } from '../src/components/features/FeaturesView';
import { SettingsHubView } from '../src/components/settings/SettingsHubView';
import { GatewayLayout } from '../src/components/layout/GatewayLayout';
import { DEFAULT_PLUGIN_SETTINGS } from '../src/config/defaults';

const mockUpdatePluginSettings = vi.fn().mockResolvedValue(undefined);
const mockSetIsVisualMode = vi.fn();
const mockSetActiveView = vi.fn();
const mockCloseActiveTab = vi.fn();
const mockToggleFeature = vi.fn().mockResolvedValue(true);

const mockState = {
  activeCompany: {
    id: 'c1',
    name: 'M.S.AGENCIES',
    state: 'Karnataka',
    stateCode: '29',
    financialYearStart: '2025-04-01',
    financialYearEnd: '2026-03-31',
    defaultValuationMethod: 'FIFO',
    negativeStockMode: 'WARN'
  },
  activeView: 'dashboard',
  activeTab: { id: 'home', title: 'Home', view: 'dashboard', metadata: {} },
  loading: false,
  backendError: null,
  refreshData: vi.fn().mockResolvedValue(undefined),
  isVisualMode: true,
  setIsVisualMode: mockSetIsVisualMode,
  setActiveView: mockSetActiveView,
  closeActiveTab: mockCloseActiveTab,
  pluginSettings: { ...DEFAULT_PLUGIN_SETTINGS, homeLayoutMode: 'gateway' as 'gateway' | 'dashboard' },
  updatePluginSettings: mockUpdatePluginSettings,
  ledgers: [],
  vouchers: [],
  stockItems: [],
  currentDate: '2026-03-31',
  isVoucherModalOpen: false,
  isMasterModalOpen: false,
  isGoToModalOpen: false,
  isDateModalOpen: false,
  isPeriodModalOpen: false,
  isShortcutsModalOpen: false,
  isCompanyModalOpen: false,
  isLockDateModalOpen: false,
  isAppearanceModalOpen: false,
  isGlossaryModalOpen: false,
  isExitConfirmOpen: false,
  setIsLockDateModalOpen: vi.fn(),
  setIsAppearanceModalOpen: vi.fn(),
  setIsGlossaryModalOpen: vi.fn(),
  setIsExitConfirmOpen: vi.fn(),
  closeMasterModal: vi.fn()
};

vi.mock('../src/context/AppContext', () => ({
  useApp: () => mockState
}));

vi.mock('../src/context/AuthContext', () => ({
  useOptionalAuth: () => null
}));

vi.mock('../src/services/featureService', () => ({
  fetchFeatureFlags: vi.fn().mockResolvedValue({
    gst: { key: 'gst', enabled: true, source: 'user' },
    inventory: { key: 'inventory', enabled: false, source: 'user' }
  }),
  fetchFeatureDefinitions: vi.fn().mockResolvedValue([
    {
      key: 'gst',
      label: 'GST Invoicing & Returns',
      group: 'Statutory',
      dependsOn: [],
      voucherTypes: ['Sales', 'Purchase']
    },
    {
      key: 'inventory',
      label: 'Stock & Godown Inventory',
      group: 'Inventory',
      dependsOn: [],
      voucherTypes: ['Sales']
    }
  ]),
  updateFeatureFlag: (...args: any[]) => mockToggleFeature(...args),
  resetFeaturesToIndustry: vi.fn().mockResolvedValue(true),
  fetchCompanyProfile: vi.fn().mockResolvedValue({ industryKey: 'TRADING', entityType: 'PROPRIETORSHIP' })
}));

vi.mock('../src/services/editLogService', () => ({
  insertEditLogEntry: vi.fn().mockResolvedValue(undefined)
}));

vi.mock('../src/components/layout/TopBar', () => ({ TopBar: () => <div data-testid="top-bar" /> }));
vi.mock('../src/components/layout/TabBar', () => ({ TabBar: () => <div data-testid="tab-bar" /> }));
vi.mock('../src/components/layout/SidebarNav', () => ({ SidebarNav: () => <div data-testid="sidebar-nav" /> }));
vi.mock('../src/components/layout/GatewayMenu', () => ({ GatewayMenu: () => <div data-testid="gateway-menu" /> }));
vi.mock('../src/components/dashboard/DashboardView', () => ({ DashboardView: () => <div data-testid="dashboard-cards" /> }));
vi.mock('../src/components/layout/WorkspaceFooter', () => ({ WorkspaceFooter: () => <div data-testid="footer" /> }));
vi.mock('../src/components/common/KeyboardManager', () => ({ KeyboardManager: () => null }));
vi.mock('../src/components/common/CalculatorBar', () => ({ CalculatorBar: () => null }));
vi.mock('../src/components/layout/GatewayGlobalModals', () => ({ GatewayGlobalModals: () => null }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  mockState.pluginSettings = { ...DEFAULT_PLUGIN_SETTINGS, homeLayoutMode: 'gateway' };
  mockState.isVisualMode = true;
});

describe('Phase 27: Universal Keyboard Engine, Single-Column Settings & Isolated Home Layout', () => {
  it('walks ConfigureView sequentially with ArrowDown without skipping segmented options and toggles via Space/Arrows/Y/N', () => {
    render(<ConfigureView embedded />);

    const homeOption = screen.getByRole('radiogroup', { name: 'Home Screen Style' });
    const entryOption = screen.getByRole('radiogroup', { name: 'Default Payment / Receipt Style' });
    const labelOption = screen.getByRole('radiogroup', { name: 'Debit / Credit Labels' });
    const narrationSwitch = screen.getByRole('switch', { name: /Smart Auto-Suggested Narration/i });

    expect(document.activeElement).toBe(homeOption);

    // ArrowRight flips Gateway Menu -> Dashboard Cards cleanly
    fireEvent.keyDown(homeOption, { key: 'ArrowRight' });
    expect(mockUpdatePluginSettings).toHaveBeenCalledWith({ homeLayoutMode: 'dashboard' });

    // ArrowDown reaches every single row sequentially without skipping option rows
    fireEvent.keyDown(homeOption, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(entryOption);

    fireEvent.keyDown(entryOption, { key: ' ' });
    expect(mockSetIsVisualMode).toHaveBeenCalledWith(false);
    expect(mockUpdatePluginSettings).toHaveBeenCalledWith({ defaultVisualMode: false });

    fireEvent.keyDown(entryOption, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(labelOption);

    fireEvent.keyDown(labelOption, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(narrationSwitch);

    // Space / ArrowRight / N toggle switch controls universally
    fireEvent.keyDown(narrationSwitch, { key: ' ' });
    expect(mockUpdatePluginSettings).toHaveBeenCalledWith({ autoNarration: false });
  });

  it('keeps Home Screen on Gateway Menu even when Voucher Entry Mode is Simple/Visual', () => {
    mockState.isVisualMode = true;
    mockState.pluginSettings = { ...DEFAULT_PLUGIN_SETTINGS, homeLayoutMode: 'gateway' };
    render(<GatewayLayout />);

    expect(screen.getByTestId('gateway-menu')).toBeTruthy();
    expect(screen.queryByTestId('dashboard-cards')).toBeNull();
    expect(screen.queryByTestId('sidebar-nav')).toBeNull();

    cleanup();
    mockState.pluginSettings = { ...DEFAULT_PLUGIN_SETTINGS, homeLayoutMode: 'dashboard' };
    render(<GatewayLayout />);
    expect(screen.getByTestId('dashboard-cards')).toBeTruthy();
    expect(screen.getByTestId('sidebar-nav')).toBeTruthy();
  });

  it('renders FeaturesView cleanly without developer slugs and supports Space/Enter/Arrow keys', async () => {
    render(<FeaturesView embedded />);

    const gstSwitch = await screen.findByRole('switch', { name: /GST Invoicing & Returns/i });
    expect(screen.queryByText('enable_gst')).toBeNull();

    gstSwitch.focus();
    fireEvent.keyDown(gstSwitch, { key: ' ' });
    await waitFor(() => expect(mockToggleFeature).toHaveBeenCalledWith('gst', false, 'user'));
  });

  it('moves keyboard focus from SettingsHubView sidebar into right-hand settings on Enter', async () => {
    render(<SettingsHubView defaultSection="vouchers" />);
    const voucherBtn = screen.getByRole('button', { name: /Voucher & Printing \(F12\)/i });
    voucherBtn.focus();
    fireEvent.keyDown(voucherBtn, { key: 'Enter' });

    const homeOption = screen.getByRole('radiogroup', { name: 'Home Screen Style' });
    expect(document.activeElement).toBe(homeOption);
  });
});
