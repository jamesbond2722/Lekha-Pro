import { describe, it, expect } from 'vitest';
import {
  PERIOD_CHOICES,
  daysInclusive,
  isValidRange,
  lastDayOfMonth,
  shiftMonths
} from '../src/shared/periodChoices';

const range = (id: string, ref: string) => {
  const choice = PERIOD_CHOICES.find((c) => c.id === id)!;
  return choice.range(ref);
};

describe('period quick choices', () => {
  it('today is the same single day', () => {
    expect(range('today', '2026-11-24')).toEqual({ from: '2026-11-24', to: '2026-11-24' });
  });

  it('this month and last month handle month ends', () => {
    expect(range('this_month', '2026-11-24')).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(range('this_month', '2026-02-10')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(range('this_month', '2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(range('last_month', '2026-11-24')).toEqual({ from: '2026-10-01', to: '2026-10-31' });
    expect(range('last_month', '2026-01-15')).toEqual({ from: '2025-12-01', to: '2025-12-31' });
  });

  it('quarters follow the April to March year', () => {
    expect(range('this_quarter', '2026-11-24')).toEqual({ from: '2026-10-01', to: '2026-12-31' });
    expect(range('this_quarter', '2026-05-10')).toEqual({ from: '2026-04-01', to: '2026-06-30' });
    expect(range('this_quarter', '2026-02-10')).toEqual({ from: '2026-01-01', to: '2026-03-31' });
    expect(range('last_quarter', '2026-11-24')).toEqual({ from: '2026-07-01', to: '2026-09-30' });
    expect(range('last_quarter', '2026-05-10')).toEqual({ from: '2026-01-01', to: '2026-03-31' });
  });

  it('halves and financial years start on 1 April', () => {
    expect(range('first_half', '2026-11-24')).toEqual({ from: '2026-04-01', to: '2026-09-30' });
    expect(range('second_half', '2026-11-24')).toEqual({ from: '2026-10-01', to: '2027-03-31' });
    expect(range('this_fy', '2026-11-24')).toEqual({ from: '2026-04-01', to: '2027-03-31' });
    expect(range('this_fy', '2026-02-10')).toEqual({ from: '2025-04-01', to: '2026-03-31' });
    expect(range('last_fy', '2026-11-24')).toEqual({ from: '2025-04-01', to: '2026-03-31' });
  });

  it('every choice returns an ordered, real range', () => {
    for (const choice of PERIOD_CHOICES) {
      const { from, to } = choice.range('2026-11-24');
      expect(isValidRange(from, to), `${choice.id} produced ${from} to ${to}`).toBe(true);
      expect(daysInclusive(from, to)).toBeGreaterThan(0);
    }
  });
});

describe('date arithmetic', () => {
  it('counts both ends', () => {
    expect(daysInclusive('2026-11-01', '2026-11-30')).toBe(30);
    expect(daysInclusive('2026-04-01', '2027-03-31')).toBe(365);
    expect(daysInclusive('2028-02-01', '2028-02-29')).toBe(29);
    expect(daysInclusive('2026-11-24', '2026-11-24')).toBe(1);
  });

  it('knows month lengths', () => {
    expect(lastDayOfMonth(2026, 2)).toBe(28);
    expect(lastDayOfMonth(2028, 2)).toBe(29);
    expect(lastDayOfMonth(2026, 4)).toBe(30);
    expect(lastDayOfMonth(2026, 12)).toBe(31);
  });

  it('shifts months without inventing a day', () => {
    expect(shiftMonths('2026-03-31', -1)).toBe('2026-02-28');
    expect(shiftMonths('2026-01-15', -1)).toBe('2025-12-15');
    expect(shiftMonths('2026-11-24', -3)).toBe('2026-08-24');
  });

  it('refuses a backwards or malformed range', () => {
    expect(isValidRange('2026-11-30', '2026-11-01')).toBe(false);
    expect(isValidRange('2026-11-01', '2026-11-30')).toBe(true);
    expect(isValidRange('01-11-2026', '2026-11-30')).toBe(false);
  });
});
