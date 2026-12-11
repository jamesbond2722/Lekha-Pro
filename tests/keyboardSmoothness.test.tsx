// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SearchableSelect } from '../src/components/common/SearchableSelect';
import { handleMasterFormKeyDown } from '../src/utils/formEnterFlow';
import { GoToModal } from '../src/components/modals/GoToModal';

const mockCloseGoTo = vi.fn();
const mockSetActiveView = vi.fn();

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { entityType: 'Proprietorship' },
    isGoToModalOpen: true,
    setIsGoToModalOpen: mockCloseGoTo,
    setActiveView: mockSetActiveView,
    openTab: vi.fn(),
    openVoucherModal: vi.fn(),
    ledgers: Array.from({ length: 12 }, (_, i) => ({
      id: `led_${i}`,
      name: `Test Ledger ${i + 1}`,
      groupName: 'Sundry Debtors'
    })),
    stockItems: [],
    setIsLockDateModalOpen: vi.fn()
  })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase 1 keyboard smoothness', () => {
  it('SearchableSelect isolates arrows, blurs cleanly, and separates mouse vs Enter', () => {
    const onChange = vi.fn();
    const onEnter = vi.fn();
    const parentKeyDown = vi.fn();
    const opts = [
      { id: '1', label: 'Cash' },
      { id: '2', label: 'HDFC Bank' },
      { id: '3', label: 'Sales A/c' }
    ];

    render(
      <div onKeyDown={parentKeyDown}>
        <SearchableSelect
          ariaLabel="Ledger Account"
          value="1"
          options={opts}
          onChange={onChange}
          onEnter={onEnter}
        />
        <button type="button">Outside</button>
      </div>
    );

    const input = screen.getByLabelText('Ledger Account');
    fireEvent.focus(input);
    expect(screen.getByText('HDFC Bank')).toBeTruthy();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(parentKeyDown).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('2');
    expect(onEnter).toHaveBeenCalledTimes(1);

    // Reopen and pick by mouse click: must select without firing onEnter
    onEnter.mockClear();
    fireEvent.focus(input);
    fireEvent.mouseDown(screen.getByText('Sales A/c'));
    expect(onChange).toHaveBeenCalledWith('3');
    expect(onEnter).not.toHaveBeenCalled();

    // Reopen and blur to outside element: dropdown closes
    fireEvent.focus(input);
    expect(screen.getByText('HDFC Bank')).toBeTruthy();
    const outside = screen.getByText('Outside');
    fireEvent.blur(input, { relatedTarget: outside });
    expect(screen.queryByText('HDFC Bank')).toBeNull();
  });

  it('handleMasterFormKeyDown advances on Enter and submits on Ctrl+A', () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(
      <form onSubmit={onSubmit} onKeyDown={handleMasterFormKeyDown}>
        <input aria-label="First" />
        <input aria-label="Second" />
        <button type="submit">Save</button>
      </form>
    );

    const first = screen.getByLabelText('First');
    const second = screen.getByLabelText('Second');
    first.focus();

    fireEvent.keyDown(first, { key: 'Enter' });
    expect(document.activeElement).toBe(second);
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.keyDown(second, { key: 'a', ctrlKey: true });
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('GoToModal scrolls highlighted items into view across long lists', () => {
    const scrollSpy = vi.fn();
    Element.prototype.scrollIntoView = scrollSpy;

    render(<GoToModal />);
    const input = screen.getByLabelText('Go To search');
    expect(document.activeElement).toBe(input);

    for (let i = 0; i < 9; i++) {
      fireEvent.keyDown(input, { key: 'ArrowDown' });
    }
    expect(scrollSpy).toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(mockCloseGoTo).toHaveBeenCalledWith(false);
  });
});
