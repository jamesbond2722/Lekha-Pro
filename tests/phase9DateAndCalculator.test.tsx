// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { parseSmartDate, parseSmartPeriodPair } from '../src/shared/dateParser';
import { evaluateCalculatorExpression } from '../src/shared/calculatorEngine';
import { detectShortcutConflicts } from '../src/shortcuts/shortcutMap';
import { PeriodModal } from '../src/components/modals/PeriodModal';
import { CalculatorBar } from '../src/components/common/CalculatorBar';

const mockSetPeriod = vi.fn();
const mockSetIsPeriodModalOpen = vi.fn();

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    isPeriodModalOpen: true,
    setIsPeriodModalOpen: mockSetIsPeriodModalOpen,
    periodFrom: '2026-04-01',
    periodTo: '2026-11-25',
    setPeriod: mockSetPeriod,
    currentDate: '2026-11-25',
    activeCompany: { id: 'c1', name: 'Test Co', financialYearStart: '2026-04-01' }
  })
}));

describe('Phase 9: Tally Date Shorthands (A23, M24) & Ctrl+N Calculator', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('parses A23, M24, leap-year F24, relative offsets, and full period pairs cleanly', () => {
    expect(parseSmartDate('A23', '2026-11-25', 'start')).toBe('2023-04-01');
    expect(parseSmartDate('A23', '2026-11-25', 'end')).toBe('2023-04-30');
    expect(parseSmartDate('M24', '2026-11-25', 'end')).toBe('2024-03-31');
    expect(parseSmartDate('F24', '2026-11-25', 'end')).toBe('2024-02-29');
    expect(parseSmartDate('+7', '2026-04-01')).toBe('2026-04-08');
    expect(parseSmartDate('t', '2026-04-01')).toBe('2026-04-01');

    expect(parseSmartPeriodPair('A23 M24', '2026-11-25')).toEqual({ from: '2023-04-01', to: '2024-03-31' });
    expect(parseSmartPeriodPair('fy23', '2026-11-25')).toEqual({ from: '2023-04-01', to: '2024-03-31' });
    expect(parseSmartPeriodPair('apr23 to mar24', '2026-11-25')).toEqual({ from: '2023-04-01', to: '2024-03-31' });
  });

  it('fills full FY in PeriodModal when user types A23 M24', () => {
    render(<PeriodModal />);
    const fromInput = screen.getByLabelText('Period From Date') as HTMLInputElement;
    const toInput = screen.getByLabelText('Period To Date') as HTMLInputElement;

    fireEvent.change(fromInput, { target: { value: 'A23 M24' } });
    fireEvent.keyDown(fromInput, { key: 'Enter' });

    expect(fromInput.value).toBe('01-04-2023');
    expect(toInput.value).toBe('31-03-2024');
  });

  it('evaluates arithmetic & GST percentages safely and inserts into active input in CalculatorBar', () => {
    expect(evaluateCalculatorExpression('25000+18%')).toEqual({ ok: true, value: 29500, formatted: '29500' });
    expect(evaluateCalculatorExpression('25000*18%')).toEqual({ ok: true, value: 4500, formatted: '4500' });
    expect(evaluateCalculatorExpression('118000/1.18')).toEqual({ ok: true, value: 100000, formatted: '100000' });
    expect(evaluateCalculatorExpression('100/0').ok).toBe(false);

    const targetInput = document.createElement('input');
    document.body.appendChild(targetInput);
    const onClose = vi.fn();

    render(<CalculatorBar isOpen={true} lastFocusedInput={targetInput} onClose={onClose} />);
    const calcInput = screen.getByLabelText('Calculator expression') as HTMLInputElement;
    fireEvent.change(calcInput, { target: { value: '25000+18%' } });
    fireEvent.keyDown(calcInput, { key: 'Enter' });

    expect(screen.getByText('= ₹29500')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Insert/i }));
    expect(targetInput.value).toBe('29500');
    expect(onClose).toHaveBeenCalledTimes(1);
    document.body.removeChild(targetInput);
  });

  it('has zero shortcut conflicts after adding Ctrl+N Smart Calculator', () => {
    expect(detectShortcutConflicts()).toEqual([]);
  });
});
