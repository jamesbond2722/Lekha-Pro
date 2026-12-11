// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { InlineMasterModal } from '../src/components/masters/InlineMasterModal';
import { ExitConfirmModal } from '../src/components/modals/ExitConfirmModal';
import { WelcomeScreen } from '../src/components/onboarding/WelcomeScreen';
import { useUIState } from '../src/context/useUIState';
import { LanguageProvider } from '../src/i18n/LanguageContext';

const mockCloseMasterModal = vi.fn();
const mockOpenTab = vi.fn();

const mockAppState = {
  isMasterModalOpen: true,
  masterModalType: 'chooser' as const,
  closeMasterModal: mockCloseMasterModal,
  openTab: mockOpenTab,
  groups: [
    { id: 'grp_1', name: 'Sundry Debtors', parentId: null, isPrimary: true }
  ],
  saveLedger: vi.fn(),
  data: {
    companies: [],
    ledgers: [],
    groups: [
      { id: 'grp_1', name: 'Sundry Debtors', parentId: null, isPrimary: true }
    ],
    stockGroups: [],
    categories: [],
    units: [],
    godowns: [],
    stockItems: [],
    vouchers: []
  },
  activeCompany: { id: 'co_1', name: 'Alpha Traders', state: 'Maharashtra' },
  isCompanyModalOpen: false,
  setIsCompanyModalOpen: vi.fn(),
  isExitConfirmOpen: false,
  setIsExitConfirmOpen: vi.fn(),
  switchCompany: vi.fn(),
  switchCompanyError: null,
  clearSwitchCompanyError: vi.fn(),
  deleteCompany: vi.fn(),
  recentCompanies: [],
  addLedger: vi.fn()
};

vi.mock('../src/context/AppContext', () => ({
  useApp: () => mockAppState
}));

vi.mock('../src/context/AuthContext', () => ({
  useOptionalAuth: () => null
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase 15: Master chooser Esc/Enter, Import Esc & Home Esc safety', () => {
  it('C3: closes Create Master chooser when pressing Esc inside Filter master types input', () => {
    render(
      <LanguageProvider>
        <InlineMasterModal />
      </LanguageProvider>
    );

    const filterInput = screen.getByLabelText('Filter master types');
    expect(document.activeElement).toBe(filterInput);

    fireEvent.keyDown(filterInput, { key: 'Escape' });
    expect(mockCloseMasterModal).toHaveBeenCalledTimes(1);
  });

  it('C4: typing led and pressing Enter inside Filter master types opens Create Ledger form', () => {
    render(
      <LanguageProvider>
        <InlineMasterModal />
      </LanguageProvider>
    );

    const filterInput = screen.getByLabelText('Filter master types') as HTMLInputElement;
    fireEvent.change(filterInput, { target: { value: 'led' } });
    fireEvent.keyDown(filterInput, { key: 'Enter' });

    expect(screen.getByText('Accounting Master Creation')).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Ledger/i }).getAttribute('aria-selected')).toBe('true');
  });

  it('C5: Home Esc does not open Quit prompt, and ExitConfirmModal defaults to No Stay with Arrow switching', () => {
    const { result } = renderHook(() => useUIState());
    act(() => {
      result.current.handleEscapeBack();
    });
    expect(result.current.isExitConfirmOpen).toBe(false);

    act(() => {
      result.current.setActiveView('daybook');
    });
    expect(result.current.activeTabId).toBe('tab_daybook');
    act(() => {
      result.current.handleEscapeBack();
    });
    expect(result.current.activeTabId).toBe('home');

    const onStay = vi.fn();
    const onQuit = vi.fn();
    render(
      <ExitConfirmModal isOpen={true} onStay={onStay} onQuit={onQuit} />
    );

    const stayBtn = screen.getByRole('button', { name: /No, Stay/i });
    const quitBtn = screen.getByRole('button', { name: /Yes, Quit/i });
    expect(document.activeElement).toBe(stayBtn);

    fireEvent.keyDown(stayBtn, { key: 'Enter' });
    expect(onStay).toHaveBeenCalledTimes(1);
    expect(onQuit).not.toHaveBeenCalled();

    fireEvent.keyDown(stayBtn, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(quitBtn);

    fireEvent.keyDown(quitBtn, { key: 'Enter' });
    expect(onQuit).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(quitBtn, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(stayBtn);
  });

  it('C8: opens Startup Import with I from Start Hub and returns cleanly on Esc', () => {
    render(
      <LanguageProvider>
        <WelcomeScreen />
      </LanguageProvider>
    );

    fireEvent.keyDown(document.body, { key: 'i' });
    expect(screen.getByText('Data Import & Migration Center')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Back to Start \(Esc\)/i })).toBeTruthy();

    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByText('Data Import & Migration Center')).toBeNull();
  });
});
