// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ExitConfirmModal } from '../src/components/modals/ExitConfirmModal';
import { KeyboardManager } from '../src/components/common/KeyboardManager';
import { useShortcut } from '../src/shortcuts/useShortcut';

const mockHandleEscapeBack = vi.fn();
const mockSetIsExitConfirmOpen = vi.fn();

const baseAppState = {
  openVoucherModal: vi.fn(),
  setIsGoToModalOpen: vi.fn(),
  setIsDateModalOpen: vi.fn(),
  setIsPeriodModalOpen: vi.fn(),
  setIsCompanyModalOpen: vi.fn(),
  isCompanyModalOpen: false,
  setActiveView: vi.fn(),
  closeVoucherModal: vi.fn(),
  closeMasterModal: vi.fn(),
  isVoucherModalOpen: false,
  isMasterModalOpen: false,
  isGoToModalOpen: false,
  isDateModalOpen: false,
  isPeriodModalOpen: false,
  isShortcutsModalOpen: false,
  setIsShortcutsModalOpen: vi.fn(),
  openMasterModal: vi.fn(),
  nextTab: vi.fn(),
  previousTab: vi.fn(),
  closeActiveTab: vi.fn(),
  jumpToTabIndex: vi.fn(),
  jumpToHome: vi.fn(),
  isVisualMode: false,
  setIsVisualMode: vi.fn(),
  setIsExitConfirmOpen: mockSetIsExitConfirmOpen,
  handleEscapeBack: mockHandleEscapeBack
};

vi.mock('../src/context/AppContext', () => ({
  useApp: () => baseAppState
}));

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    lock: vi.fn(),
    isLocked: false
  })
}));

vi.mock('../src/services/appSettingsService', () => ({
  changeTextScale: vi.fn()
}));

const DummyDialog: React.FC<{ onDismiss: () => void }> = ({ onDismiss }) => {
  const modalRef = React.useRef<HTMLDivElement>(null);
  useShortcut({
    scope: 'dialog',
    includeGlobal: false,
    enabled: true,
    modalRootRef: modalRef,
    handlers: {
      dialog_dismiss: onDismiss
    }
  });
  return (
    <div ref={modalRef} data-modal-root="true">
      <span>Dummy Dialog</span>
    </div>
  );
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Escape-everywhere navigation and ExitConfirmModal', () => {
  it('renders ExitConfirmModal and responds to Esc/N (stay) and ArrowRight+Enter/Ctrl+Enter/Y (quit)', () => {
    const onStay = vi.fn();
    const onQuit = vi.fn();

    render(
      <ExitConfirmModal
        isOpen={true}
        hasUnsavedDraft={true}
        onStay={onStay}
        onQuit={onQuit}
      />
    );

    expect(screen.getByText('Quit LekhaPro?')).toBeTruthy();
    expect(screen.getByText(/unsaved voucher draft open/i)).toBeTruthy();

    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onStay).toHaveBeenCalledTimes(1);

    const dialog = screen.getByRole('alertdialog');
    fireEvent.keyDown(dialog, { key: 'n' });
    expect(onStay).toHaveBeenCalledTimes(2);

    // Safe default: No, Stay is focused, so bare Enter stays instead of quitting
    fireEvent.keyDown(dialog, { key: 'Enter' });
    expect(onStay).toHaveBeenCalledTimes(3);
    expect(onQuit).toHaveBeenCalledTimes(0);

    // Move focus to Yes, Quit with ArrowRight then Enter
    fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    fireEvent.keyDown(dialog, { key: 'Enter' });
    expect(onQuit).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(document.body, { key: 'Enter', ctrlKey: true });
    expect(onQuit).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(dialog, { key: 'y' });
    expect(onQuit).toHaveBeenCalledTimes(3);
  });

  it('routes global Escape to handleEscapeBack when no dialog is open', () => {
    render(<KeyboardManager />);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(mockHandleEscapeBack).toHaveBeenCalledTimes(1);
  });

  it('lets open dialog handle Escape via dialog_dismiss without calling handleEscapeBack', () => {
    const onDismiss = vi.fn();
    render(
      <>
        <KeyboardManager />
        <DummyDialog onDismiss={onDismiss} />
      </>
    );

    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(mockHandleEscapeBack).not.toHaveBeenCalled();
  });

  it('opens ExitConfirmModal on Ctrl+Q', () => {
    render(<KeyboardManager />);
    fireEvent.keyDown(document.body, { key: 'q', ctrlKey: true });
    expect(mockSetIsExitConfirmOpen).toHaveBeenCalledWith(true);
  });
});
