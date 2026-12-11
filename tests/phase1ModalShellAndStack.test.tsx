// @vitest-environment jsdom
import React, { useState } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { ModalShell } from '../src/components/common/ModalShell';
import { ExitConfirmModal } from '../src/components/modals/ExitConfirmModal';
import { DiscardDraftModal } from '../src/components/vouchers/DiscardDraftModal';
import { AppDialogHost } from '../src/components/common/AppDialogHost';
import { VoucherControlWarningModal } from '../src/components/vouchers/VoucherControlWarningModal';
import { KeyboardList } from '../src/components/common/KeyboardList';
import { useShortcut } from '../src/shortcuts/useShortcut';
import {
  _resetModalStackForTests,
  hasOpenModal,
  popModal,
  pushModal,
  subscribeModalStack,
  topModal,
} from '../src/shortcuts/modalStack';
import {
  handleRootRequestClose,
  registerWorkspaceCloseHandler,
} from '../src/utils/appCloseBridge';
import { appConfirm, resolveActiveAppDialog } from '../src/utils/appDialog';

describe('Phase 1: ModalShell, ModalStack, FocusTrap & Root Close Bridge', () => {
  beforeEach(() => {
    _resetModalStackForTests();
    resolveActiveAppDialog(false);
  });

  afterEach(() => {
    cleanup();
    _resetModalStackForTests();
  });

  it('traps Tab and Shift+Tab for 40 cycles inside ModalShell and restores trigger focus on close', () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open Settings
          </button>
          <ModalShell
            isOpen={open}
            onDismiss={() => setOpen(false)}
            ariaLabelledBy="trap-title"
            header={<h2 id="trap-title">Settings Modal</h2>}
            footer={
              <div>
                <button type="button" data-safe-button="true" onClick={() => setOpen(false)}>
                  Cancel
                </button>
                <button type="button">Save</button>
              </div>
            }
          >
            <input aria-label="First field" />
            <input aria-label="Second field" />
          </ModalShell>
        </div>
      );
    }

    render(<Harness />);
    const trigger = screen.getByRole('button', { name: 'Open Settings' });
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog');
    const focusables = [
      screen.getByLabelText('First field'),
      screen.getByLabelText('Second field'),
      screen.getByRole('button', { name: 'Cancel' }),
      screen.getByRole('button', { name: 'Save' }),
    ];

    expect(document.activeElement).toBe(focusables[0]);

    // 40 forward Tab presses must stay inside the dialog and cycle cleanly
    for (let i = 0; i < 40; i++) {
      const current = document.activeElement as HTMLElement;
      fireEvent.keyDown(current, { key: 'Tab' });
      expect(dialog.contains(document.activeElement)).toBe(true);
    }

    // 12 backward Shift+Tab presses must also stay strictly inside
    for (let i = 0; i < 12; i++) {
      const current = document.activeElement as HTMLElement;
      fireEvent.keyDown(current, { key: 'Tab', shiftKey: true });
      expect(dialog.contains(document.activeElement)).toBe(true);
    }

    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('stacks critical ExitConfirmModal above a normal modal and returns focus/keys when closed', () => {
    const onNormalClose = vi.fn();
    const onQuit = vi.fn();

    function StackHarness() {
      const [exitOpen, setExitOpen] = useState(true);
      return (
        <>
          <ModalShell
            isOpen={true}
            onDismiss={onNormalClose}
            priority="normal"
            ariaLabelledBy="export-title"
            header={<h2 id="export-title">Custom Export</h2>}
          >
            <input aria-label="Export filename" />
          </ModalShell>
          <ExitConfirmModal
            isOpen={exitOpen}
            hasUnsavedDraft={false}
            onStay={() => setExitOpen(false)}
            onQuit={onQuit}
          />
        </>
      );
    }

    render(<StackHarness />);
    const normalDialog = screen.getByRole('dialog');
    const criticalDialog = screen.getByRole('alertdialog');

    expect(Number(criticalDialog.style.zIndex)).toBeGreaterThanOrEqual(2000);
    expect(Number(normalDialog.style.zIndex)).toBeLessThan(Number(criticalDialog.style.zIndex));
    expect(topModal()).toBe(criticalDialog);

    // Clicking backdrop on ExitConfirmModal must not drop focus from No, Stay
    const stayBtn = screen.getByRole('button', { name: /No, Stay/i });
    expect(document.activeElement).toBe(stayBtn);
    const mdEvent = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    criticalDialog.dispatchEvent(mdEvent);
    expect(mdEvent.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(stayBtn);

    // Pressing Esc closes ONLY ExitConfirmModal, NOT Custom Export underneath
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(onNormalClose).not.toHaveBeenCalled();
    expect(topModal()).toBe(normalDialog);

    // Now Esc closes Custom Export
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onNormalClose).toHaveBeenCalledTimes(1);
  });

  it('blocks background global shortcuts and KeyboardList navigation while ModalShell is open', () => {
    const onSales = vi.fn();
    const onTabJump = vi.fn();
    const onTheme = vi.fn();
    const onListSelect = vi.fn();

    function BackgroundHarness() {
      useShortcut('voucher_sales', onSales);
      useShortcut('tab_jump_1_9', onTabJump);
      useShortcut('toggle_theme', onTheme);
      return (
        <div>
          <KeyboardList
            items={[
              { id: '1', label: 'Cash' },
              { id: '2', label: 'Bank' },
            ]}
            getKey={(item) => item.id}
            onSelect={onListSelect}
            renderItem={(item) => <div>{item.label}</div>}
          />
          <ModalShell isOpen={true} onDismiss={vi.fn()} ariaLabel="Blocking Modal">
            <button type="button">Inside Modal</button>
          </ModalShell>
        </div>
      );
    }

    render(<BackgroundHarness />);
    fireEvent.keyDown(window, { key: 'F8' });
    fireEvent.keyDown(window, { key: '1', altKey: true });
    fireEvent.keyDown(window, { key: 't', altKey: true });
    fireEvent.keyDown(window, { key: 'ArrowDown' });
    fireEvent.keyDown(window, { key: 'Enter' });

    expect(onSales).not.toHaveBeenCalled();
    expect(onTabJump).not.toHaveBeenCalled();
    expect(onTheme).not.toHaveBeenCalled();
    expect(onListSelect).not.toHaveBeenCalled();
  });

  it('routes root window X close cleanly on Login/Setup and delegates when workspace is mounted', () => {
    const confirmClose = vi.fn();
    (window as unknown as { electronAPI?: { confirmClose: () => void } }).electronAPI = {
      confirmClose,
    };

    // No workspace mounted (e.g., Login / Setup / Lock screen): closes cleanly immediately
    handleRootRequestClose();
    expect(confirmClose).toHaveBeenCalledTimes(1);

    // Workspace mounted (GatewayLayout): intercepts X to open ExitConfirmModal
    const openExit = vi.fn();
    const unregister = registerWorkspaceCloseHandler(openExit);
    handleRootRequestClose();
    expect(openExit).toHaveBeenCalledTimes(1);
    expect(confirmClose).toHaveBeenCalledTimes(1);

    // After workspace unmounts (e.g., user locks app): closes cleanly again
    unregister();
    handleRootRequestClose();
    expect(confirmClose).toHaveBeenCalledTimes(2);
  });

  it('enforces safe default focus on DiscardDraftModal, VoucherControlWarningModal, AppDialogHost, and locks double Ctrl+Enter', async () => {
    let resolveConfirm: (() => void) | null = null;
    const slowConfirm = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveConfirm = resolve;
        })
    );

    const { rerender } = render(
      <ModalShell isOpen={true} onDismiss={vi.fn()} onConfirm={slowConfirm} ariaLabel="Busy Test">
        <button type="button">OK</button>
      </ModalShell>
    );

    // Double Ctrl+Enter while async confirm is still pending must only invoke once
    fireEvent.keyDown(document.body, { key: 'Enter', ctrlKey: true });
    fireEvent.keyDown(document.body, { key: 'Enter', ctrlKey: true });
    expect(slowConfirm).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveConfirm?.();
    });

    // DiscardDraftModal focuses safe "Keep Editing (Esc)"
    const onKeep = vi.fn();
    const onDiscard = vi.fn();
    rerender(
      <DiscardDraftModal isOpen={true} onCancel={onKeep} onConfirmDiscard={onDiscard} />
    );
    expect(document.activeElement?.textContent).toMatch(/Keep Editing/i);
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(onKeep).toHaveBeenCalledTimes(1);
    expect(onDiscard).not.toHaveBeenCalled();

    // VoucherControlWarningModal focuses safe "Go Back & Fix (Esc)"
    rerender(
      <VoucherControlWarningModal
        issues={[
          {
            kind: 'negative_cash',
            severity: 'warn',
            title: 'Negative Cash',
            detail: 'Cash balance will go negative',
          },
        ]}
        hasBlockingIssue={false}
        onDismiss={vi.fn()}
        onProceed={vi.fn()}
      />
    );
    expect(document.activeElement?.textContent).toMatch(/Go Back & Fix/i);

    // AppDialogHost confirm focuses safe "No (Esc)"
    rerender(<AppDialogHost />);
    let confirmPromise!: Promise<boolean>;
    act(() => {
      confirmPromise = appConfirm('This cannot be undone.', 'Delete Entry?');
    });
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    expect(document.activeElement?.textContent).toMatch(/No \(Esc\)/i);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(await confirmPromise).toBe(false);
  });

  it('popModal notifies subscribeModalStack with hasOpenModal() === false while element is still connected', () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    let observedOpen: boolean | null = null;
    const unsub = subscribeModalStack(() => {
      observedOpen = hasOpenModal();
    });
    pushModal({ id: 'closing-portal', element: el });
    expect(observedOpen).toBe(true);
    popModal('closing-portal');
    expect(observedOpen).toBe(false);
    expect(hasOpenModal()).toBe(false);
    unsub();
    el.remove();
  });
});
