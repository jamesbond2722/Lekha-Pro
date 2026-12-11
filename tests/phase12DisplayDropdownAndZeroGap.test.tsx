// @vitest-environment jsdom
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LedgerPicker } from '../src/components/common/LedgerPicker';
import { KeyboardList } from '../src/components/common/KeyboardList';

afterEach(() => cleanup());

describe('Phase 12: Display-Mode Dropdown Isolation & Zero Top-Gap Guarantee', () => {
  it('LedgerPicker suppresses dropdown openOnFocus when openOnFocus={false} (Display Mode)', () => {
    render(
      <LedgerPicker
        voucherType="Payment"
        ledgers={[{ id: 'l1', companyId: 'c1', name: 'Cash', groupId: 'grp_cash_in_hand', openingBalancePaise: 0, openingBalanceType: 'Dr', isBankOrCash: true, isTaxLedger: false } as any]}
        groups={[{ id: 'grp_cash_in_hand', name: 'Cash-in-Hand', nature: 'Asset' }]}
        value="l1"
        openOnFocus={false}
        onChange={vi.fn()}
      />
    );
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('snaps startIdx immediately to 0 when scrolled near top even inside small-offset hysteresis band', async () => {
    const rafQueue: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafQueue.push(cb);
      return rafQueue.length;
    });

    function Harness() {
      const [selected, setSelected] = useState(0);
      const items = Array.from({ length: 500 }, (_, i) => ({ id: `v-${i}`, label: `Voucher #${1600 - i}` }));
      return (
        <div data-testid="scroller" className="overflow-auto" style={{ height: 400, overflowY: 'auto' }}>
          <table>
            <KeyboardList
              as="tbody"
              items={items}
              selectedIndex={selected}
              onSelectIndex={setSelected}
              getKey={(it) => it.id}
              renderItem={(it) => <tr key={it.id}><td>{it.label}</td></tr>}
            />
          </table>
        </div>
      );
    }

    render(<Harness />);
    const scroller = screen.getByTestId('scroller');
    const tbody = scroller.querySelector('tbody')!;
    vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue({
      top: 0, bottom: 400, left: 0, right: 600, width: 600, height: 400, x: 0, y: 0, toJSON: () => ({})
    });

    // Jump down to ~row 150
    vi.spyOn(tbody, 'getBoundingClientRect').mockReturnValue({
      top: -6000, bottom: 14000, left: 0, right: 600, width: 600, height: 20000, x: 0, y: -6000, toJSON: () => ({})
    });
    await act(async () => {
      fireEvent.scroll(scroller);
      while (rafQueue.length > 0) rafQueue.shift()!(16);
    });

    // Return to top (offsetInsideContainer <= rowPx): must immediately snap to startIdx = 0 (Row #1600 visible, zero topSpacerPx)
    vi.spyOn(tbody, 'getBoundingClientRect').mockReturnValue({
      top: 0, bottom: 20000, left: 0, right: 600, width: 600, height: 20000, x: 0, y: 0, toJSON: () => ({})
    });
    await act(async () => {
      fireEvent.scroll(scroller);
      while (rafQueue.length > 0) rafQueue.shift()!(16);
    });

    expect(screen.getByText('Voucher #1600')).toBeTruthy();
  });
});
