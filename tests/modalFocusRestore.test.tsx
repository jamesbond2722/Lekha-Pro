// @vitest-environment jsdom
import React, { useState } from 'react';
import { afterEach, describe, it, expect } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ModalShell } from '../src/components/common/ModalShell';
import { _resetModalStackForTests } from '../src/shortcuts/modalStack';

afterEach(() => {
  cleanup();
  _resetModalStackForTests();
});

const ModalHarness: React.FC = () => {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" data-testid="opener" onClick={() => setOpen(true)}>Open Modal</button>
      <ModalShell isOpen={open} onDismiss={() => setOpen(false)} ariaLabel="Test Modal">
        <button type="button" onClick={() => setOpen(false)}>Close Modal</button>
      </ModalShell>
    </div>
  );
};

describe('Round 8 Task 5: ModalShell restores focus on close', () => {
  it('returns focus to the trigger element after closing the modal', async () => {
    render(<ModalHarness />);
    const opener = screen.getByTestId('opener');
    opener.focus();
    fireEvent.click(opener);

    const closer = screen.getByText('Close Modal');
    fireEvent.click(closer);

    await waitFor(() => {
      expect(document.activeElement).toBe(opener);
    });
  });
});
