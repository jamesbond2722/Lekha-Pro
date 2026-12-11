// @vitest-environment jsdom
import React, { useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useWindowedListRange } from '../src/hooks/useWindowedListRange';
import { KeyboardList } from '../src/components/common/KeyboardList';

afterEach(() => cleanup());

function WindowedTestHarness({ count, outerXOnly = false }: { count: number; outerXOnly?: boolean }) {
  const [selected, setSelected] = useState(0);
  const items = Array.from({ length: count }, (_, i) => ({ id: `row-${i}`, label: `Item ${i}` }));
  const scrollContainer = (
    <div
      data-testid="vertical-scroller"
      className="overflow-auto"
      style={{ height: 400, overflowY: 'auto' }}
    >
      <div className={outerXOnly ? 'overflow-x-auto' : undefined}>
        <table>
          <KeyboardList
            as="tbody"
            items={items}
            selectedIndex={selected}
            onSelectIndex={setSelected}
            getKey={(it) => it.id}
            getText={(it) => it.label}
            renderItem={(it, idx) => (
              <tr key={it.id} style={{ height: 44 }}>
                <td>{it.label} ({idx})</td>
              </tr>
            )}
          />
        </table>
      </div>
    </div>
  );
  return (
    <div>
      <button type="button" data-testid="jump-500" onClick={() => setSelected(500)}>
        Jump 500
      </button>
      {scrollContainer}
    </div>
  );
}

describe('Phase 2: Smooth Zero-Shake Scrolling & Windowed List Stability', () => {
  it('keeps mouse-scrolled window past row 100 without snapping back to currentIndex=0', async () => {
    const rafQueue: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafQueue.push(cb);
      return rafQueue.length;
    });

    render(<WindowedTestHarness count={600} outerXOnly={true} />);
    const scroller = screen.getByTestId('vertical-scroller');
    const tbody = scroller.querySelector('tbody')!;

    vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue({
      top: 0, bottom: 400, left: 0, right: 600, width: 600, height: 400, x: 0, y: 0, toJSON: () => ({})
    });
    // Simulate user scrolling 20,000px down (~500 rows)
    vi.spyOn(tbody, 'getBoundingClientRect').mockReturnValue({
      top: -20000, bottom: 4000, left: 0, right: 600, width: 600, height: 24000, x: 0, y: -20000, toJSON: () => ({})
    });

    await act(async () => {
      fireEvent.scroll(scroller);
      while (rafQueue.length > 0) rafQueue.shift()!(16);
    });

    // Window should now render around row 470..590 and NOT snap back to Item 0
    expect(screen.queryByText('Item 0 (0)')).toBeNull();
    expect(screen.getByText('Item 500 (500)')).toBeTruthy();
  });

  it('scrolls off-window keyboard jump target into view once mounted', async () => {
    const scrollIntoViewMock = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoViewMock;

    render(<WindowedTestHarness count={600} />);
    await act(async () => {
      fireEvent.click(screen.getByTestId('jump-500'));
    });

    expect(screen.getByText('Item 500 (500)')).toBeTruthy();
    expect(scrollIntoViewMock).toHaveBeenCalledWith({ block: 'nearest' });
  });

  it('keeps direct Hook windowing bounded and non-oscillating', () => {
    function DirectHook() {
      const ref = useRef<HTMLDivElement>(null);
      const r = useWindowedListRange({ totalCount: 3000, currentIndex: 0, containerRef: ref });
      return <div ref={ref} data-testid="range">{`${r.start}-${r.end}`}</div>;
    }
    render(<DirectHook />);
    expect(screen.getByTestId('range').textContent).toBe('0-100');
  });
});
