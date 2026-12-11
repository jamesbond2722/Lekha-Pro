// @vitest-environment jsdom
import React, { useRef } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useDashboardKeyboardNav } from '../src/hooks/useDashboardKeyboardNav';
import { isFeatureImplemented } from '../src/config/releaseScope';
import { GATEWAY_REPORT_HOTKEY_SPECS } from '../src/components/layout/gatewayReportHotkeySpecs';

const NavHarness: React.FC<{ onFirst?: () => void; onSecond?: () => void }> = ({ onFirst, onSecond }) => {
  const ref = useRef<HTMLDivElement>(null);
  useDashboardKeyboardNav(ref, true);
  return (
    <div ref={ref}>
      <button type="button" data-dash-focusable="true" onClick={onFirst}>Cash Sale</button>
      <button type="button" data-dash-focusable="true" onClick={onSecond}>Credit Invoice</button>
    </div>
  );
};

describe('Phase 3 — Guided Home Keyboard Nav, Mode Switch & DCB Gating', () => {
  it('moves focus across Guided Home quick action buttons with ArrowRight/ArrowLeft', () => {
    render(<NavHarness />);
    const btn1 = screen.getByText('Cash Sale');
    const btn2 = screen.getByText('Credit Invoice');

    // Mock offsetParent so jsdom treats buttons as visible
    Object.defineProperty(btn1, 'offsetParent', { value: document.body });
    Object.defineProperty(btn2, 'offsetParent', { value: document.body });

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(btn1);

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(btn2);

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(btn1);
  });

  it('gates Educational Trust / DCB behind student_fees feature flag in F11 Features', () => {
    expect(isFeatureImplemented('student_fees')).toBe(true);
    const dcbSpec = GATEWAY_REPORT_HOTKEY_SPECS.find((s) => s.id === 'gw_e');
    expect(dcbSpec?.featureFlag).toBe('student_fees');
  });
});
