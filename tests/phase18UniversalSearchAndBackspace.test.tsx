// @vitest-environment jsdom
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SearchableSelect } from '../src/components/common/SearchableSelect';
import { handleMasterFormKeyDown } from '../src/utils/formEnterFlow';
import { useGridNavigation } from '../src/shortcuts/useGridNavigation';
import { SmartDateInput } from '../src/components/common/SmartDateInput';
import { GroupListPane } from '../src/components/masters/GroupListPane';
import { ReportGrid } from '../src/components/reports/ReportGrid';
import { LanguageProvider } from '../src/i18n/LanguageContext';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const PickerHarness: React.FC<{ onEnter?: () => void; onBackspace?: () => void }> = ({
  onEnter = vi.fn(),
  onBackspace = vi.fn()
}) => {
  const [val, setVal] = useState('');
  return (
    <SearchableSelect
      id="test-picker"
      value={val}
      onChange={setVal}
      onEnter={onEnter}
      onBackspace={onBackspace}
      options={[
        { id: 'l1', label: '1200C. Consent for Establishment', subLabel: 'Indirect Expenses', searchText: 'fees pcb 27ABCDE1234' },
        { id: 'l2', label: 'HDFC Current A/c', subLabel: 'Bank Accounts', searchText: 'hdfc bank' },
        { id: 'l3', label: 'Cash', subLabel: 'Cash-in-Hand', searchText: 'petty' }
      ]}
    />
  );
};

const GridHarness: React.FC<{ onExitTop: () => void }> = ({ onExitTop }) => {
  const [val, setVal] = useState('500');
  const { handleCellKeyDown } = useGridNavigation({
    gridId: 'g1',
    rowCount: 1,
    colCount: 2,
    onExitTop
  });
  return (
    <div>
      <button type="button" data-grid-id="g1" data-grid-row={0} data-grid-col={0} onKeyDown={(e) => handleCellKeyDown(e, 0, 0)}>
        Dr
      </button>
      <input
        type="number"
        data-grid-id="g1"
        data-grid-row={0}
        data-grid-col={1}
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onKeyDown={(e) => handleCellKeyDown(e, 0, 1)}
      />
    </div>
  );
};

describe('Universal search, arrows, Backspace step-back & mouse sync', () => {
  it('SearchableSelect supports multi-word search, mouse pick + Enter advance, click re-open, and clean Backspace', () => {
    const onEnter = vi.fn();
    const onBackspace = vi.fn();
    render(<PickerHarness onEnter={onEnter} onBackspace={onBackspace} />);

    const input = screen.getByRole('combobox') as HTMLInputElement;
    fireEvent.focus(input);
    expect(screen.getByRole('listbox')).toBeTruthy();

    fireEvent.change(input, { target: { value: 'consent est 27abc' } });
    expect(screen.getByText('1200C. Consent for Establishment')).toBeTruthy();
    expect(screen.queryByText('HDFC Current A/c')).toBeNull();

    // Mouse pick closes dropdown cleanly; next Enter advances immediately instead of reopening
    fireEvent.mouseDown(screen.getByText('1200C. Consent for Establishment'));
    expect(screen.queryByRole('listbox')).toBeNull();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onEnter).toHaveBeenCalledTimes(1);

    // Mouse click on focused input re-opens dropdown
    fireEvent.click(input);
    expect(screen.getByRole('listbox')).toBeTruthy();

    // Backspace when query is empty closes dropdown AND calls onBackspace
    fireEvent.keyDown(input, { key: 'Backspace' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onBackspace).toHaveBeenCalledTimes(1);
  });

  it('prevents ArrowDown/ArrowUp from mutating number inputs in grids and forms, and navigates smoothly', () => {
    const onExitTop = vi.fn();
    render(<GridHarness onExitTop={onExitTop} />);
    const drBtn = screen.getByRole('button', { name: 'Dr' });
    const numInput = document.querySelector('input[type="number"]') as HTMLInputElement;

    drBtn.focus();
    fireEvent.keyDown(drBtn, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(numInput);

    const evDown = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
    const notCanceled = numInput.dispatchEvent(evDown);
    expect(notCanceled).toBe(false);

    fireEvent.keyDown(drBtn, { key: 'ArrowUp' });
    expect(onExitTop).toHaveBeenCalledTimes(1);

    cleanup();

    render(
      <form onKeyDown={handleMasterFormKeyDown}>
        <input aria-label="First" type="text" defaultValue="ABC" />
        <input aria-label="Second" type="number" defaultValue="100" />
        <button type="submit">Save</button>
      </form>
    );
    const first = screen.getByLabelText('First');
    const second = screen.getByLabelText('Second');
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(second);
    fireEvent.keyDown(second, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(first);
  });

  it('SmartDateInput restores valid date on empty blur instead of showing error when stepping back', () => {
    render(<SmartDateInput value="2026-12-06" onChange={vi.fn()} ariaLabel="Working Date" />);
    const input = screen.getByLabelText('Working Date') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);
    expect(input.value).toBe('06-12-2026');
    expect(input.getAttribute('aria-invalid')).toBeNull();
  });

  it('GroupListPane & ReportGrid respond immediately to keyboard arrows and Enter without requiring a prior click', () => {
    const onSelect = vi.fn();
    render(
      <GroupListPane
        selectedId=""
        onSelect={onSelect}
        options={[
          { id: 'g_1', label: 'Current Assets', subLabel: 'Asset' },
          { id: 'g_2', label: 'Indirect Expenses', subLabel: 'Expense' }
        ]}
      />
    );
    const filter = screen.getByLabelText('Filter list of groups');
    fireEvent.change(filter, { target: { value: 'ind exp' } });
    fireEvent.keyDown(filter, { key: 'ArrowDown' });
    fireEvent.keyDown(filter, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith('g_2');

    cleanup();

    const onDrilldown = vi.fn();
    render(
      <LanguageProvider>
        <ReportGrid
          columns={[{ key: 'name', label: 'Account', type: 'text' }]}
          rows={[{ id: 'r1', name: 'Row One' }, { id: 'r2', name: 'Row Two' }]}
          onDrilldown={onDrilldown}
        />
      </LanguageProvider>
    );
    fireEvent.keyDown(window, { key: 'ArrowDown' });
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onDrilldown).toHaveBeenCalledWith({ id: 'r2', name: 'Row Two' });
  });
});
