// @vitest-environment jsdom
import React, { useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useShortcut } from '../src/shortcuts/useShortcut';
import { KeyboardManager } from '../src/components/common/KeyboardManager';

const appState = {
  isDateModalOpen: false,
  isCompanyModalOpen: false,
  isPeriodModalOpen: false,
  isShortcutsModalOpen: false,
  isGoToModalOpen: false,
  isVoucherModalOpen: false,
  isMasterModalOpen: false,
  isLockDateModalOpen: false,
  isAppearanceModalOpen: false,
  isGlossaryModalOpen: false,
  isExitConfirmOpen: false,
  printVoucher: null,
  activeView: 'dashboard',
  isVisualMode: false,
  isCalculatorOpen: false,
  openVoucherModal: vi.fn(),
  setIsGoToModalOpen: vi.fn(),
  setIsDateModalOpen: vi.fn(),
  setIsPeriodModalOpen: vi.fn(),
  setIsCompanyModalOpen: vi.fn(),
  setActiveView: vi.fn(),
  closeVoucherModal: vi.fn(),
  closeMasterModal: vi.fn(),
  setIsShortcutsModalOpen: vi.fn(),
  openMasterModal: vi.fn(),
  nextTab: vi.fn(),
  previousTab: vi.fn(),
  closeActiveTab: vi.fn(),
  jumpToTabIndex: vi.fn(),
  jumpToHome: vi.fn(),
  setIsVisualMode: vi.fn(),
  setIsLockDateModalOpen: vi.fn(),
  setIsAppearanceModalOpen: vi.fn(),
  setIsGlossaryModalOpen: vi.fn(),
  setIsExitConfirmOpen: vi.fn(),
  setPrintVoucher: vi.fn(),
  setIsCalculatorOpen: vi.fn(),
  setLastCalcTargetInput: vi.fn(),
  handleEscapeBack: vi.fn()
};

vi.mock('../src/context/AppContext', () => ({ useApp: () => appState }));
vi.mock('../src/context/AuthContext', () => ({ useAuth: () => ({ lock: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const DialogLayer: React.FC<{ label: string; isOpen: boolean; onClose: () => void }> = ({ label, isOpen, onClose }) => {
  const modalRef = useRef<HTMLDivElement>(null);
  useShortcut({
    scope: 'dialog',
    includeGlobal: false,
    enabled: isOpen,
    modalRootRef: modalRef,
    handlers: { dialog_dismiss: onClose }
  });
  if (!isOpen) return null;
  return (
    <div ref={modalRef} data-modal-root="true">
      {label}
    </div>
  );
};

const StackedHarness: React.FC = () => {
  const [bottomOpen, setBottomOpen] = useState(true);
  const [topOpen, setTopOpen] = useState(true);
  return (
    <div>
      <KeyboardManager />
      <DialogLayer label="Bottom Dialog" isOpen={bottomOpen} onClose={() => setBottomOpen(false)} />
      <DialogLayer label="Top Dialog" isOpen={topOpen} onClose={() => setTopOpen(false)} />
    </div>
  );
};

describe('Phase 14: Stacked Modal Keyboard Isolation (C6 & C7)', () => {
  it('blocks F2, F3, Ctrl+F2 and F12 behind open dialogs and closes strictly one dialog per Esc', () => {
    render(<StackedHarness />);

    expect(screen.getByText('Bottom Dialog')).toBeTruthy();
    expect(screen.getByText('Top Dialog')).toBeTruthy();

    // Pressing global F-keys while a modal is open must NEVER open background dialogs or jump to configure
    fireEvent.keyDown(window, { key: 'F2' });
    fireEvent.keyDown(window, { key: 'F3' });
    fireEvent.keyDown(window, { key: 'F2', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'F12' });
    expect(appState.setIsDateModalOpen).not.toHaveBeenCalled();
    expect(appState.setIsCompanyModalOpen).not.toHaveBeenCalled();
    expect(appState.setIsPeriodModalOpen).not.toHaveBeenCalled();
    expect(appState.setActiveView).not.toHaveBeenCalled();

    // First Esc closes ONLY the topmost dialog; bottom dialog stays open and nothing changes the background view
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByText('Top Dialog')).toBeNull();
    expect(screen.getByText('Bottom Dialog')).toBeTruthy();
    expect(appState.handleEscapeBack).not.toHaveBeenCalled();
    expect(appState.setActiveView).not.toHaveBeenCalled();

    // Second Esc closes the remaining dialog cleanly
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByText('Bottom Dialog')).toBeNull();
    expect(appState.setActiveView).not.toHaveBeenCalled();
  });
});
