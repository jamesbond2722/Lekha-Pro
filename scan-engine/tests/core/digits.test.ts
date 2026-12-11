import { describe, test, expect } from 'vitest';
import { isDigits, digitsToSafeInt, classifyGroups, countChar } from '../../src/core/digits.ts';

describe('digits helpers', () => {
  test('isDigits', () => {
    expect(isDigits('0123')).toBe(true);
    expect(isDigits('')).toBe(false);
    expect(isDigits('12a')).toBe(false);
  });
  test('digitsToSafeInt', () => {
    expect(digitsToSafeInt('000')).toBe(0);
    expect(digitsToSafeInt('0012')).toBe(12);
    expect(digitsToSafeInt('9007199254740991')).toBe(9007199254740991);
    expect(digitsToSafeInt('9007199254740992')).toBeNull();
    expect(digitsToSafeInt('')).toBeNull();
    expect(digitsToSafeInt('1.5')).toBeNull();
  });
  test('classifyGroups', () => {
    expect(classifyGroups(['1', '23', '456'])).toBe('indian');
    expect(classifyGroups(['123', '456'])).toBe('western');
    expect(classifyGroups(['1', '234', '567'])).toBe('western');
    expect(classifyGroups(['1'])).toBe('single');
    expect(classifyGroups(['1', '2345', '678'])).toBeNull();
    expect(classifyGroups(['1', '23'])).toBeNull();
    expect(classifyGroups([])).toBeNull();
    expect(classifyGroups(['', '123'])).toBeNull();
  });
  test('countChar', () => {
    expect(countChar('1,2,3', ',')).toBe(2);
    expect(countChar('', ',')).toBe(0);
  });
});
