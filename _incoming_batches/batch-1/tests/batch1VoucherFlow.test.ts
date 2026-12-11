import { describe, expect, it } from 'vitest';
import {
  resolveRateKeyAction,
  resolveEmptyItemEnterAction,
  shouldNarrationBackspaceStepBack,
} from '../src/components/vouchers/voucherNavHelpers';

describe('Batch 1 - Voucher Nav Flow', () => {
  describe('resolveRateKeyAction', () => {
    it('Enter on last row WITH item adds row + focuses next item', () => {
      expect(
        resolveRateKeyAction({ rowIdx: 2, rowCount: 3, hasItemId: true, key: 'Enter' }),
      ).toBe('ADD_ROW_AND_FOCUS_NEXT_ITEM');
    });
    it('Enter on non-last row WITH item moves to next row item', () => {
      expect(
        resolveRateKeyAction({ rowIdx: 0, rowCount: 3, hasItemId: true, key: 'Enter' }),
      ).toBe('FOCUS_NEXT_ROW_ITEM');
    });
    it('Enter on row WITHOUT item is a NOOP', () => {
      expect(
        resolveRateKeyAction({ rowIdx: 2, rowCount: 3, hasItemId: false, key: 'Enter' }),
      ).toBe('NOOP');
    });
    it('Tab on last row WITH item focuses narration', () => {
      expect(
        resolveRateKeyAction({ rowIdx: 2, rowCount: 3, hasItemId: true, key: 'Tab' }),
      ).toBe('FOCUS_NARRATION');
    });
    it('Tab on non-last row is a NOOP', () => {
      expect(
        resolveRateKeyAction({ rowIdx: 0, rowCount: 3, hasItemId: true, key: 'Tab' }),
      ).toBe('NOOP');
    });
    it('Tab on last row WITHOUT item is a NOOP', () => {
      expect(
        resolveRateKeyAction({ rowIdx: 2, rowCount: 3, hasItemId: false, key: 'Tab' }),
      ).toBe('NOOP');
    });
    it('Backspace is always NOOP here', () => {
      expect(
        resolveRateKeyAction({ rowIdx: 0, rowCount: 1, hasItemId: true, key: 'Backspace' }),
      ).toBe('NOOP');
    });
  });

  describe('resolveEmptyItemEnterAction', () => {
    it('rowIdx>0 & no item -> remove blank row + focus narration', () => {
      expect(resolveEmptyItemEnterAction({ rowIdx: 1, hasItemId: false }))
        .toBe('REMOVE_BLANK_ROW_AND_FOCUS_NARRATION');
    });
    it('rowIdx==0 & no item -> NOOP', () => {
      expect(resolveEmptyItemEnterAction({ rowIdx: 0, hasItemId: false })).toBe('NOOP');
    });
    it('row has item -> NOOP', () => {
      expect(resolveEmptyItemEnterAction({ rowIdx: 2, hasItemId: true })).toBe('NOOP');
    });
  });

  describe('shouldNarrationBackspaceStepBack', () => {
    it('pristine auto-narration -> step back', () => {
      expect(shouldNarrationBackspaceStepBack({
        isPristine: true, value: 'Being amount paid', selectionStart: 0, selectionEnd: 18,
      })).toBe(true);
    });
    it('empty narration -> step back', () => {
      expect(shouldNarrationBackspaceStepBack({
        isPristine: false, value: '', selectionStart: 0, selectionEnd: 0,
      })).toBe(true);
    });
    it('caret at position 0 in non-pristine field -> step back', () => {
      expect(shouldNarrationBackspaceStepBack({
        isPristine: false, value: 'Being paid', selectionStart: 0, selectionEnd: 0,
      })).toBe(true);
    });
    it('caret in middle of text -> do NOT step back', () => {
      expect(shouldNarrationBackspaceStepBack({
        isPristine: false, value: 'Being paid', selectionStart: 5, selectionEnd: 5,
      })).toBe(false);
    });
    it('null selectionStart/End treated as position 0', () => {
      expect(shouldNarrationBackspaceStepBack({
        isPristine: false, value: 'abc', selectionStart: null, selectionEnd: null,
      })).toBe(true);
    });
  });
});
