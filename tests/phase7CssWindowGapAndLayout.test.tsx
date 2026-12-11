// @vitest-environment jsdom
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { KeyboardList } from '../src/components/common/KeyboardList';
import tailwindCfg from '../tailwind.config.js';

afterEach(() => cleanup());

describe('Phase 7: Tailwind Alpha Tokens & Zero Top-Gap Windowing', () => {
  it('configures custom theme colors with <alpha-value> color-mix support so /opacity classes emit valid CSS', () => {
    const colors = (tailwindCfg as any).theme.extend.colors;
    expect(colors.warning).toContain('<alpha-value>');
    expect(colors.accent.DEFAULT).toContain('<alpha-value>');
    expect(colors.line).toContain('<alpha-value>');
  });

  it('resets startIdx cleanly back to 0 when scrolling back to top (no 1..24 white-gap deadzone)', async () => {
    const rafQueue: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafQueue.push(cb);
      return rafQueue.length;
    });

    function Harness() {
      const [selected, setSelected] = useState(0);
      const items = Array.from({ length: 400 }, (_, i) => ({ id: `r-${i}`, label: `Row ${i}` }));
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

    // Scroll down to ~row 45 (targetStart = 15, inside the old 1..24 deadzone)
    vi.spyOn(tbody, 'getBoundingClientRect').mockReturnValue({
      top: -1800, bottom: 14200, left: 0, right: 600, width: 600, height: 16000, x: 0, y: -1800, toJSON: () => ({})
    });
    await act(async () => {
      fireEvent.scroll(scroller);
      while (rafQueue.length > 0) rafQueue.shift()!(16);
    });

    // Now scroll back to the very top (scrollTop = 0)
    vi.spyOn(tbody, 'getBoundingClientRect').mockReturnValue({
      top: 0, bottom: 16000, left: 0, right: 600, width: 600, height: 16000, x: 0, y: 0, toJSON: () => ({})
    });
    await act(async () => {
      fireEvent.scroll(scroller);
      while (rafQueue.length > 0) rafQueue.shift()!(16);
    });

    expect(screen.getByText('Row 0')).toBeTruthy();
  });
});
