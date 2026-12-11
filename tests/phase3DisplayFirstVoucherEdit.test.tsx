// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SearchableSelect } from '../src/components/common/SearchableSelect';
import { useVoucherDraft } from '../src/context/useVoucherDraft';

afterEach(() => cleanup());

function DraftHarness() {
  const hook = useVoucherDraft();
  return (
    <div>
      <button
        type="button"
        data-testid="load-existing"
        onClick={() =>
          hook.initDraft('Sales', '2026-04-09', {
            id: 'v1',
            voucherNumber: '7',
            voucherType: 'Sales',
            date: '2026-04-09',
            totalAmountPaise: 358700,
            entries: [
              { id: 'e1', ledgerId: 'l1', ledgerName: 'Party A', type: 'Dr', amountPaise: 358700 },
              { id: 'e2', ledgerId: 'l2', ledgerName: 'Sales 18%', type: 'Cr', amountPaise: 304000 }
            ],
            stockEntries: [],
            isCancelled: false,
            createdAt: '2026-04-09T00:00:00Z'
          } as any)
        }
      >
        Load
      </button>
      <div
        id="voucher-body-area"
        onKeyDownCapture={(e) => {
          if (!hook.draft.isDisplayMode) return;
          const target = e.target as HTMLElement | null;
          if (!target || target.closest('button')) return;
          if (target.tagName === 'INPUT' && ((e.key.length === 1 && !e.ctrlKey) || e.key === 'Backspace')) {
            hook.setDisplayMode(false);
          }
        }}
      >
        <input
          data-testid="narration"
          value={hook.draft.narration}
          onChange={(e) => hook.updateDraft({ narration: e.target.value })}
        />
      </div>
      <div data-testid="display">{String(hook.draft.isDisplayMode)}</div>
      <div data-testid="dirty">{String(hook.draft.isDirty)}</div>
      <div data-testid="narr-val">{hook.draft.narration}</div>
    </div>
  );
}

describe('Phase 3: Display-First Voucher Inspection & Auto Type-to-Edit', () => {
  it('allows focusing & inspecting in Display Mode without dirtying, and auto-unlocks on genuine typing', () => {
    render(<DraftHarness />);
    fireEvent.click(screen.getByTestId('load-existing'));
    expect(screen.getByTestId('display').textContent).toBe('true');
    expect(screen.getByTestId('dirty').textContent).toBe('false');

    const input = screen.getByTestId('narration') as HTMLInputElement;
    // Focus alone never unlocks or dirties
    fireEvent.focus(input);
    expect(screen.getByTestId('display').textContent).toBe('true');
    expect(screen.getByTestId('dirty').textContent).toBe('false');

    // Typing unlocks Display Mode and applies the edit cleanly
    fireEvent.keyDown(input, { key: 'a' });
    fireEvent.change(input, { target: { value: 'Checked' } });
    expect(screen.getByTestId('display').textContent).toBe('false');
    expect(screen.getByTestId('dirty').textContent).toBe('true');
    expect(screen.getByTestId('narr-val').textContent).toBe('Checked');
  });

  it('SearchableSelect does not open on focus when a value is already selected and skips no-op onChange on Tab', () => {
    const onChange = vi.fn();
    render(
      <SearchableSelect
        value="opt1"
        openOnFocus={false}
        options={[
          { id: 'opt1', label: 'Yolo 15watt Panel Sq' },
          { id: 'opt2', label: 'Other Item' }
        ]}
        onChange={onChange}
      />
    );
    const combobox = screen.getByRole('combobox');
    fireEvent.focus(combobox);
    expect(screen.queryByRole('listbox')).toBeNull();
    fireEvent.keyDown(combobox, { key: 'Tab' });
    expect(onChange).not.toHaveBeenCalled();
  });
});
