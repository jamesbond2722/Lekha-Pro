import { describe, expect, it } from 'vitest';
import { formatDisplayDate, formatPeriodLabel } from '../src/shared/periodLabels';

describe('formatPeriodLabel', () => {
  it('turns MMYYYY into a month name', () => {
    expect(formatPeriodLabel('032026')).toBe('March 2026');
    expect(formatPeriodLabel('012027')).toBe('January 2027');
    expect(formatPeriodLabel('122025')).toBe('December 2025');
  });
  it('turns YYYY-MM into a month name', () => {
    expect(formatPeriodLabel('2026-03')).toBe('March 2026');
    expect(formatPeriodLabel('2026-12')).toBe('December 2026');
  });
  it('returns unreadable text unchanged', () => {
    expect(formatPeriodLabel('132026')).toBe('132026');
    expect(formatPeriodLabel('002026')).toBe('002026');
    expect(formatPeriodLabel('2026-13')).toBe('2026-13');
    expect(formatPeriodLabel('')).toBe('');
    expect(formatPeriodLabel('March 2026')).toBe('March 2026');
  });
  it('ignores spaces around the code', () => {
    expect(formatPeriodLabel(' 032026 ')).toBe('March 2026');
  });
});

describe('formatDisplayDate', () => {
  it('turns ISO dates into DD-MM-YYYY', () => {
    expect(formatDisplayDate('2026-04-14')).toBe('14-04-2026');
    expect(formatDisplayDate('2026-01-05')).toBe('05-01-2026');
  });
  it('uses only the date part of a timestamp', () => {
    expect(formatDisplayDate('2026-04-14T10:30:00.000Z')).toBe('14-04-2026');
    expect(formatDisplayDate('2026-04-14 10:30:00')).toBe('14-04-2026');
  });
  it('accepts a real leap day and rejects a fake one', () => {
    expect(formatDisplayDate('2028-02-29')).toBe('29-02-2028');
    expect(formatDisplayDate('2026-02-29')).toBe('2026-02-29');
  });
  it('returns unreadable or already-formatted text unchanged', () => {
    expect(formatDisplayDate('14-04-2026')).toBe('14-04-2026');
    expect(formatDisplayDate('2026-13-01')).toBe('2026-13-01');
    expect(formatDisplayDate('')).toBe('');
    expect(formatDisplayDate('not a date')).toBe('not a date');
  });
});
