// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ReportShortcutStrip } from '../src/components/reports/ReportShortcutStrip';
import { SpaceMarkMathBar } from '../src/components/reports/SpaceMarkMathBar';
import { ReportWorkbenchRail } from '../src/components/reports/ReportWorkbenchRail';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase P19: Visible Shortcut Strip, Space-Mark Math Bar, and Workbench Rail', () => {
  it('renders clickable shortcut keycaps (Ctrl+F, Alt+F12, F8) and fires handlers', () => {
    const onFilter = vi.fn();
    const onCol = vi.fn();
    render(
      <ReportShortcutStrip
        items={[
          { keys: 'Ctrl+F', label: 'Quick Find', onClick: vi.fn() },
          { keys: 'Alt+F12', label: 'Multi-Filter', onClick: onFilter },
          { keys: 'F8', label: 'Columnar', onClick: onCol }
        ]}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Alt\+F12/i }));
    expect(onFilter).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /F8/i }));
    expect(onCol).toHaveBeenCalledTimes(1);
  });

  it('shows live Dr/Cr/Net math in SpaceMarkMathBar and allows filtering & clearing', () => {
    const onClear = vi.fn();
    const onToggle = vi.fn();
    render(
      <SpaceMarkMathBar
        summary={{ count: 3, debitPaise: 500000, creditPaise: 200000, netDiffPaise: 300000, netSide: 'Dr' }}
        onToggleOnlyMarked={onToggle}
        onClearMarked={onClear}
      />
    );

    expect(screen.getByText(/3 marked/)).toBeTruthy();
    expect(screen.getByText(/5,000\.00/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Filter Marked/i }));
    expect(onToggle).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /Clear/i }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('expands ReportWorkbenchRail and toggles Basis of Values checkboxes', () => {
    const onChange = vi.fn();
    render(
      <ReportWorkbenchRail
        basis={{ includeOptional: false, includeReversing: false, includePostDated: false }}
        onChangeBasis={onChange}
      />
    );

    fireEvent.click(screen.getByLabelText('Expand Workbench Rail'));
    fireEvent.click(screen.getByLabelText('Include Reversing JVs'));
    expect(onChange).toHaveBeenCalledWith({
      includeOptional: false,
      includeReversing: true,
      includePostDated: false
    });
  });
});
