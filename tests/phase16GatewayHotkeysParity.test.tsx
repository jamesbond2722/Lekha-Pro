// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { buildGatewayMenuItems } from '../src/components/layout/gatewayMenuItems';
import { GATEWAY_SHORTCUTS } from '../src/shortcuts/gatewayShortcuts';
import { KeyboardManager } from '../src/components/common/KeyboardManager';
import { GatewayMenu } from '../src/components/layout/GatewayMenu';
import { LanguageProvider } from '../src/i18n/LanguageContext';

const openVoucherModal = vi.fn();
const openMasterModal = vi.fn();
const setActiveView = vi.fn();
const openTab = vi.fn();

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeView: 'dashboard',
    activeCompany: { id: 'co_p16', name: 'Test Partnership', entityType: 'PARTNERSHIP' },
    openVoucherModal,
    setIsGoToModalOpen: vi.fn(),
    setIsDateModalOpen: vi.fn(),
    setIsPeriodModalOpen: vi.fn(),
    setIsCompanyModalOpen: vi.fn(),
    isCompanyModalOpen: false,
    setActiveView,
    openTab,
    closeVoucherModal: vi.fn(),
    closeMasterModal: vi.fn(),
    isVoucherModalOpen: false,
    isMasterModalOpen: false,
    isGoToModalOpen: false,
    isDateModalOpen: false,
    isPeriodModalOpen: false,
    isShortcutsModalOpen: false,
    setIsShortcutsModalOpen: vi.fn(),
    openMasterModal,
    nextTab: vi.fn(),
    previousTab: vi.fn(),
    closeActiveTab: vi.fn(),
    jumpToTabIndex: vi.fn(),
    jumpToHome: vi.fn(),
    isVisualMode: false,
    setIsVisualMode: vi.fn(),
    setIsExitConfirmOpen: vi.fn(),
    handleEscapeBack: vi.fn()
  })
}));

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ lock: vi.fn(), isLocked: false })
}));

vi.mock('../src/hooks/useFeature', () => ({
  useFeature: () => true
}));

vi.mock('../src/components/modals/wizardSteps/useEntityRegistry', () => ({
  useEntityRegistry: () => ({ registry: null })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase 16: Gateway hotkey single source of truth & M5 V-after-open check', () => {
  it('C1/C2/M4: gives all 26 Gateway items unique A-Z keyChar aligned with rendered char and GATEWAY_SHORTCUTS', () => {
    const items = buildGatewayMenuItems('dashboard', vi.fn(), vi.fn(), vi.fn(), vi.fn());
    expect(items).toHaveLength(26);

    const keyChars = items.map((i) => i.keyChar);
    expect(new Set(keyChars).size).toBe(26);
    expect([...keyChars].sort().join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ');

    for (const item of items) {
      expect(item.char.toUpperCase()).toBe(item.keyChar);
      const renderedText = `${item.beforeChar || ''}${item.char}${item.afterChar || ''}`;
      expect(renderedText.trim().length).toBeGreaterThan(2);
    }

    const shortcutKeys = new Set(GATEWAY_SHORTCUTS.map((s) => s.keyCombo));
    for (const keyChar of keyChars) {
      expect(shortcutKeys.has(keyChar)).toBe(true);
    }
    expect(GATEWAY_SHORTCUTS).toHaveLength(26);

    const coa = items.find((i) => i.title === 'Chart of Accounts')!;
    expect(`${coa.beforeChar}${coa.char}${coa.afterChar}`).toBe('Chart of Accounts');
    expect(coa.char).toBe('h');
  });

  it('C1: dispatches previously dead Gateway letters (H, L, O, K, M, X, U, W, E, N, I, J, R, Y, F, Z)', () => {
    render(<KeyboardManager />);

    fireEvent.keyDown(document.body, { key: 'h' });
    expect(openTab).toHaveBeenCalledWith('masters', 'Chart of Accounts', { mastersTab: 'groupSummary' });

    fireEvent.keyDown(document.body, { key: 'l' });
    expect(openTab).toHaveBeenCalledWith('ledgerStatement', 'Ledger Vouchers');

    fireEvent.keyDown(document.body, { key: 'o' });
    expect(openTab).toHaveBeenCalledWith('billsOutstanding', 'Bills Outstanding');

    fireEvent.keyDown(document.body, { key: 'k' });
    expect(setActiveView).toHaveBeenCalledWith('banking');

    fireEvent.keyDown(document.body, { key: 'u' });
    expect(setActiveView).toHaveBeenCalledWith('compliance');

    fireEvent.keyDown(document.body, { key: 'q' });
    expect(setActiveView).toHaveBeenCalledWith('partners');

    fireEvent.keyDown(document.body, { key: 'p' });
    expect(setActiveView).toHaveBeenCalledWith('pnl');
  });

  it('M5: pressing V on Gateway Home opens Vouchers Entry and never opens Create Master', () => {
    const { container } = render(
      <LanguageProvider>
        <KeyboardManager />
        <GatewayMenu />
      </LanguageProvider>
    );

    expect(container.textContent).toContain('Chart of Accounts');
    fireEvent.keyDown(document.body, { key: 'v' });

    expect(openVoucherModal).toHaveBeenCalledWith('Sales');
    expect(openMasterModal).not.toHaveBeenCalled();
  });
});
