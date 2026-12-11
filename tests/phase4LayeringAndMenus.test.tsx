// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { computeSelectMenuStyle } from '../src/components/common/SearchableSelectMenu';
import { isListFocusedOverlay } from '../src/components/common/keyboardListHandlers';

afterEach(() => cleanup());

describe('Phase 4: Overlay Layering, Z-Index & Focus Isolation', () => {
  it('computes SearchableSelectMenu zIndex above active ModalShell portals', () => {
    render(
      <div>
        <div data-modal-root="true" style={{ zIndex: 2010 }} />
        <input data-testid="anchor" />
      </div>
    );
    const anchor = screen.getByTestId('anchor');
    const style = computeSelectMenuStyle(anchor);
    expect(Number(style.zIndex)).toBeGreaterThan(2010);
  });

  it('blocks background KeyboardList focus when a dropdown menu or listbox is open', () => {
    render(
      <div>
        <div data-testid="bg-list" data-keyboard-list="true" />
        <div role="listbox" data-testid="open-listbox" />
      </div>
    );
    const bgList = screen.getByTestId('bg-list');
    expect(isListFocusedOverlay(bgList)).toBe(false);
  });
});
