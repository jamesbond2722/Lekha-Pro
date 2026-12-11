// @vitest-environment jsdom
import React, { useState } from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import {
  MoneyInput,
  QtyInput,
  PercentInput,
  IntInput,
  NumericTextInput,
  parseMoneyToPaise,
  parseQtyToMilli,
  parsePercentToBps
} from '../src/components/common/inputs';
import { attachKeyboardSelectOnFocus } from '../src/utils/keyboardFocusSelect';
import { ModalShell } from '../src/components/common/ModalShell';
import { AppDialogHost } from '../src/components/common/AppDialogHost';
import { runVoucherSaveWorkflow } from '../src/components/vouchers/voucherSubmitHelper';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Phase 6A: Zero-Float Numeric Inputs & Core UI Safety Primitives', () => {
  it('MoneyInput uses text/decimal, parses exact integer paise, formats Indian grouping on blur, and blocks arrow/wheel', () => {
    const onChangePaise = vi.fn();
    const Wrapper: React.FC = () => {
      const [paise, setPaise] = useState(0);
      return (
        <MoneyInput
          aria-label="Amount"
          valuePaise={paise}
          onChangePaise={(next) => {
            setPaise(next);
            onChangePaise(next);
          }}
        />
      );
    };

    render(<Wrapper />);
    const input = screen.getByLabelText('Amount') as HTMLInputElement;
    expect(input.type).toBe('text');
    expect(input.inputMode).toBe('decimal');
    expect(input.className).toContain('text-right');
    expect(input.className).toContain('tabular-nums');

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '125000.5' } });
    expect(onChangePaise).toHaveBeenLastCalledWith(12500050);

    // Reject e / + / - and block ArrowUp/ArrowDown stepping
    const arrowUp = new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true });
    input.dispatchEvent(arrowUp);
    expect(arrowUp.defaultPrevented).toBe(true);

    const eKey = new KeyboardEvent('keydown', { key: 'e', bubbles: true, cancelable: true });
    input.dispatchEvent(eKey);
    expect(eKey.defaultPrevented).toBe(true);

    fireEvent.blur(input);
    expect(input.value).toBe('1,25,000.50');

    // Pure integer string parsing avoids float issues (19.99 -> 1999, not 1998.9999999)
    expect(parseMoneyToPaise('19.99')).toBe(1999);
    expect(parseMoneyToPaise('₹1,25,000.75')).toBe(12500075);
  });

  it('QtyInput, PercentInput, and IntInput store exact integers and reject invalid characters', () => {
    expect(parseQtyToMilli('2.5')).toBe(2500);
    expect(parseQtyToMilli('0.125')).toBe(125);
    expect(parsePercentToBps('18.5')).toBe(1850);
    expect(parsePercentToBps('150', 10000)).toBe(10000);

    const onQty = vi.fn();
    const onBps = vi.fn();
    const onInt = vi.fn();
    render(
      <div>
        <QtyInput aria-label="Qty" valueMilli={1000} onChangeMilli={onQty} />
        <PercentInput aria-label="GST" valueBps={1800} onChangeBps={onBps} />
        <IntInput aria-label="Credit Days" value={30} max={365} onChangeValue={onInt} />
      </div>
    );

    const qtyEl = screen.getByLabelText('Qty') as HTMLInputElement;
    fireEvent.focus(qtyEl);
    fireEvent.change(qtyEl, { target: { value: '2.5e3' } });
    expect(onQty).toHaveBeenLastCalledWith(2530); // 'e' stripped -> '2.53' -> 2530

    const gstEl = screen.getByLabelText('GST') as HTMLInputElement;
    fireEvent.focus(gstEl);
    fireEvent.change(gstEl, { target: { value: '12.5' } });
    expect(onBps).toHaveBeenLastCalledWith(1250);

    const daysEl = screen.getByLabelText('Credit Days') as HTMLInputElement;
    fireEvent.focus(daysEl);
    fireEvent.change(daysEl, { target: { value: '450' } });
    expect(onInt).toHaveBeenLastCalledWith(365);
  });

  it('Global select-on-focus selects text on keyboard focus, skips mouse clicks and opt-out inputs', () => {
    const detach = attachKeyboardSelectOnFocus(document);
    try {
      render(
        <div>
          <input aria-label="Normal" defaultValue="5000" />
          <input aria-label="OptOut" defaultValue="5000" data-no-select-on-focus="true" />
        </div>
      );
      const normal = screen.getByLabelText('Normal') as HTMLInputElement;
      const optOut = screen.getByLabelText('OptOut') as HTMLInputElement;
      const normalSelect = vi.spyOn(normal, 'select');
      const optOutSelect = vi.spyOn(optOut, 'select');

      // Keyboard navigation -> selects
      fireEvent.keyDown(document, { key: 'Tab' });
      fireEvent.focusIn(normal);
      expect(normalSelect).toHaveBeenCalledTimes(1);

      // Opt-out input -> never selects
      fireEvent.focusIn(optOut);
      expect(optOutSelect).not.toHaveBeenCalled();

      // Pointer interaction -> does not hijack mouse cursor placement
      fireEvent.pointerDown(normal);
      fireEvent.focusIn(normal);
      expect(normalSelect).toHaveBeenCalledTimes(1);
    } finally {
      detach();
    }
  });

  it('ModalShell supports enterAsTab, double Ctrl+Enter busy lock, and isDirty confirmation', async () => {
    let resolveConfirm!: () => void;
    const onConfirm = vi.fn(
      () =>
        new Promise<void>((res) => {
          resolveConfirm = res;
        })
    );
    const onDismiss = vi.fn();

    render(
      <>
        <ModalShell
          isOpen
          onDismiss={onDismiss}
          onConfirm={onConfirm}
          isDirty
          enterAsTab
          ariaLabel="Test Form Modal"
        >
          <input aria-label="Field One" />
          <input aria-label="Field Two" />
        </ModalShell>
        <AppDialogHost />
      </>
    );

    const f1 = screen.getByLabelText('Field One') as HTMLInputElement;
    const f2 = screen.getByLabelText('Field Two') as HTMLInputElement;
    f1.focus();
    expect(document.activeElement).toBe(f1);

    // Enter advances from Field One to Field Two
    fireEvent.keyDown(f1, { key: 'Enter' });
    expect(document.activeElement).toBe(f2);

    // Shift+Enter moves back to Field One
    fireEvent.keyDown(f2, { key: 'Enter', shiftKey: true });
    expect(document.activeElement).toBe(f1);

    // Double Ctrl+Enter calls onConfirm only ONCE while in flight
    fireEvent.keyDown(f1, { key: 'Enter', ctrlKey: true });
    fireEvent.keyDown(f1, { key: 'Enter', ctrlKey: true });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    resolveConfirm();
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));

    // Pressing Esc when isDirty=true opens Unsaved Changes confirm instead of closing immediately
    fireEvent.keyDown(f1, { key: 'Escape' });
    expect(onDismiss).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByText(/You have unsaved changes/i)).toBeTruthy());
  });

  it('runVoucherSaveWorkflow blocks concurrent double-submission', async () => {
    let releaseSave!: () => void;
    const saveVoucher = vi.fn(
      () =>
        new Promise<void>((res) => {
          releaseSave = res;
        })
    );
    const onSavedSuccess = vi.fn();

    const baseOpts = {
      draft: {
        activeType: 'Payment' as const,
        voucherDate: '2026-04-10',
        voucherNumber: 'PMT-001',
        referenceNo: '',
        narration: 'Rent',
        isDisplayMode: false,
        isOptional: false,
        isPostDated: false,
        entries: [
          { id: '1', ledgerId: 'l1', ledgerName: 'Rent', type: 'Dr' as const, amountPaise: 50000 },
          { id: '2', ledgerId: 'l2', ledgerName: 'Cash', type: 'Cr' as const, amountPaise: 50000 }
        ],
        stockEntries: [],
        billReferences: [],
        charges: [],
        costCentres: []
      } as any,
      validation: { isBalanced: true, totalDrPaise: 50000, totalCrPaise: 50000, diffPaise: 0 },
      companyId: 'cmp-1',
      ledgers: [],
      groups: [],
      saveVoucher,
      onRequireControlOverride: vi.fn(),
      onSavedSuccess
    };

    const p1 = runVoucherSaveWorkflow(baseOpts);
    const p2 = runVoucherSaveWorkflow(baseOpts);
    await waitFor(() => expect(saveVoucher).toHaveBeenCalledTimes(1));
    releaseSave();
    await Promise.all([p1, p2]);

    expect(saveVoucher).toHaveBeenCalledTimes(1);
    expect(onSavedSuccess).toHaveBeenCalledTimes(1);
  });

  it('electron/main.cjs gates DevTools in packaged builds and sets minWidth 980 x minHeight 600', () => {
    const mainSrc = fs.readFileSync(path.resolve('electron/main.cjs'), 'utf8');
    expect(mainSrc).toContain('minWidth: 980');
    expect(mainSrc).toContain('minHeight: 600');
    expect(mainSrc).toContain("const allowDevTools = !app.isPackaged || process.env.LEKHA_DEVTOOLS === '1'");
    expect(mainSrc).toContain('devTools: allowDevTools');
  });

  it('NumericTextInput renders safe text input, preserves ArrowUp/Down for grids, and src has zero type="number"', () => {
    const onKey = vi.fn();
    render(<NumericTextInput aria-label="Rate" defaultValue="10" onKeyDown={onKey} />);
    const el = screen.getByLabelText('Rate') as HTMLInputElement;
    expect(el.type).toBe('text');
    expect(el.inputMode).toBe('decimal');

    const eKey = new KeyboardEvent('keydown', { key: 'e', bubbles: true, cancelable: true });
    el.dispatchEvent(eKey);
    expect(eKey.defaultPrevented).toBe(true);

    onKey.mockClear();
    const arrow = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
    el.dispatchEvent(arrow);
    expect(onKey).toHaveBeenCalledTimes(1);
    expect(arrow.defaultPrevented).toBe(false);

    // Scan src/ recursively to ensure zero type="number" inputs remain
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
      }
    };
    walk(path.resolve('src'));
    const offenders = files.filter((f) => fs.readFileSync(f, 'utf8').includes('type="number"'));
    expect(offenders).toEqual([]);
  });
});
