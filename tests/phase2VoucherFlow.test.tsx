// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useGridNavigation } from '../src/shortcuts/useGridNavigation';
import { buildToolsMenu, flatMenuItems } from '../src/components/layout/toolsMenuItems';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const GridHarness: React.FC<{
  rows: number;
  balanced?: boolean;
  onAddRow: () => void;
  onCompleteGrid: () => void;
}> = ({ rows, balanced = false, onAddRow, onCompleteGrid }) => {
  const { handleCellKeyDown } = useGridNavigation({
    gridId: 'test_grid',
    rowCount: rows,
    colCount: 2,
    onAddRow,
    shouldCompleteOnLastCell: () => balanced,
    onCompleteGrid
  });

  return (
    <div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r}>
          <input
            aria-label={`r${r}c0`}
            data-grid-id="test_grid"
            data-grid-row={r}
            data-grid-col={0}
            onKeyDown={(e) => handleCellKeyDown(e, r, 0)}
          />
          <input
            aria-label={`r${r}c1`}
            data-grid-id="test_grid"
            data-grid-row={r}
            data-grid-col={1}
            onKeyDown={(e) => handleCellKeyDown(e, r, 1)}
          />
        </div>
      ))}
    </div>
  );
};

describe('Phase 2 voucher grid & ToolsMenu flow', () => {
  it('moves grid focus synchronously on Enter and advances to Narration when balanced', () => {
    const onAddRow = vi.fn();
    const onCompleteGrid = vi.fn();
    const { rerender } = render(
      <GridHarness rows={2} balanced={false} onAddRow={onAddRow} onCompleteGrid={onCompleteGrid} />
    );

    const r0c0 = screen.getByLabelText('r0c0');
    const r0c1 = screen.getByLabelText('r0c1');
    const r1c1 = screen.getByLabelText('r1c1');
    r0c0.focus();

    fireEvent.keyDown(r0c0, { key: 'Enter' });
    expect(document.activeElement).toBe(r0c1);

    // Unbalanced last cell triggers onAddRow
    r1c1.focus();
    fireEvent.keyDown(r1c1, { key: 'Enter' });
    expect(onAddRow).toHaveBeenCalledTimes(1);
    expect(onCompleteGrid).not.toHaveBeenCalled();

    // Balanced last cell jumps to Narration instead of adding extra row
    rerender(
      <GridHarness rows={2} balanced={true} onAddRow={onAddRow} onCompleteGrid={onCompleteGrid} />
    );
    r1c1.focus();
    fireEvent.keyDown(r1c1, { key: 'Enter' });
    expect(onCompleteGrid).toHaveBeenCalledTimes(1);
    expect(onAddRow).toHaveBeenCalledTimes(1);
  });

  it('shows only the opposite voucher mode toggle in ToolsMenu', () => {
    const inGuidedMenu = flatMenuItems(
      buildToolsMenu(
        { guided_mode: undefined, classic_mode: vi.fn() },
        { isOwner: true }
      )
    );
    expect(inGuidedMenu.some((i) => i.id === 'classic_mode')).toBe(true);
    expect(inGuidedMenu.some((i) => i.id === 'guided_mode')).toBe(false);

    const inClassicMenu = flatMenuItems(
      buildToolsMenu(
        { guided_mode: vi.fn(), classic_mode: undefined },
        { isOwner: true }
      )
    );
    expect(inClassicMenu.some((i) => i.id === 'guided_mode')).toBe(true);
    expect(inClassicMenu.some((i) => i.id === 'classic_mode')).toBe(false);
  });
});
