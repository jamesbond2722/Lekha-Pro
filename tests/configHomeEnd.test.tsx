// @vitest-environment jsdom
import React, { useRef } from 'react';
import { afterEach, describe, it, expect } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useConfigKeyNavigation } from '../src/hooks/useConfigKeyNavigation';

afterEach(() => {
  cleanup();
});

const ConfigHarness: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);
  const { handleKeyDown } = useConfigKeyNavigation({ containerRef: ref, enabled: true });
  return (
    <div ref={ref} onKeyDown={handleKeyDown}>
      <button type="button" data-config-row="true" data-testid="row-1">Row 1</button>
      <button type="button" data-config-row="true" data-testid="row-2">Row 2</button>
      <input type="text" data-config-row="true" data-testid="row-input" defaultValue="abc" />
      <button type="button" data-config-action="true" data-testid="row-done">Done</button>
    </div>
  );
};

describe('Round 3 Task A: Home / End in F12 config navigation', () => {
  it('jumps to first and last items on Home and End, and leaves text inputs alone', () => {
    render(<ConfigHarness />);
    const r1 = screen.getByTestId('row-1');
    const r2 = screen.getByTestId('row-2');
    const rInput = screen.getByTestId('row-input');
    const rDone = screen.getByTestId('row-done');

    r2.focus();
    fireEvent.keyDown(r2, { key: 'Home' });
    expect(document.activeElement).toBe(r1);

    fireEvent.keyDown(r1, { key: 'End' });
    expect(document.activeElement).toBe(rDone);

    rInput.focus();
    fireEvent.keyDown(rInput, { key: 'Home' });
    expect(document.activeElement).toBe(rInput);
  });
});
