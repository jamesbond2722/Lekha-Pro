import { describe, it, expect } from 'vitest';
import { financialYearFor, todayIso } from '../src/shared/financialYear';

describe('The financial year a date belongs to', () => {
  it('starts on 1 April and ends on 31 March', () => {
    expect(financialYearFor('2026-04-01')).toEqual({
      start: '2026-04-01',
      end: '2027-03-31',
      label: '2026-27'
    });
  });

  it('keeps January to March in the year that started last April', () => {
    expect(financialYearFor('2027-03-31').label).toBe('2026-27');
    expect(financialYearFor('2027-01-15').start).toBe('2026-04-01');
  });

  it('refuses something that is not a date', () => {
    expect(() => financialYearFor('not-a-date')).toThrow(/Not a date/);
    expect(() => financialYearFor('2026-13-01')).toThrow(/Not a date/);
  });

  it('writes today without a time zone shift', () => {
    expect(todayIso(new Date(2026, 10, 25))).toBe('2026-11-25');
  });
});
