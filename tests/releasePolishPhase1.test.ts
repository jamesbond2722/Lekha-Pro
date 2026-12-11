import { describe, it, expect } from 'vitest';
import { evaluateInlineMath } from '../src/utils/inlineMathParser';
import { resolveRateKeyAction } from '../src/components/vouchers/voucherNavHelpers';
import { getVoucherTypePillClasses } from '../src/shared/voucherTypeBadgeStyles';
import { mergeReportF12Config } from '../src/shared/reportF12Config';

describe('Release Polish Phase 1: + Shortcut, Zero-Loop Tab/Enter, Inline Math, Day Book Colours & Option A Upgrade', () => {
  it('evaluates safe inline math expressions without eval', () => {
    expect(evaluateInlineMath('12*5')).toBe(60);
    expect(evaluateInlineMath('500+125')).toBe(625);
    expect(Number(evaluateInlineMath('1180/1.18')?.toFixed(2))).toBe(1000);
    expect(evaluateInlineMath('100')).toBeNull();
    expect(evaluateInlineMath('alert(1)')).toBeNull();
  });

  it('ends the infinite Tab/Enter item loop: Enter adds row, Tab exits to Narration', () => {
    expect(resolveRateKeyAction({ rowIdx: 0, rowCount: 1, hasItemId: true, key: 'Enter' })).toBe('ADD_ROW_AND_FOCUS_NEXT_ITEM');
    expect(resolveRateKeyAction({ rowIdx: 0, rowCount: 1, hasItemId: true, key: 'Tab' })).toBe('FOCUS_NARRATION');
  });

  it('returns distinct semantic theme-safe pill classes per voucher type', () => {
    const sales = getVoucherTypePillClasses('Sales');
    const purchase = getVoucherTypePillClasses('Purchase');
    const payment = getVoucherTypePillClasses('Payment');
    const journal = getVoucherTypePillClasses('Journal');
    expect(new Set([sales, purchase, payment, journal]).size).toBe(4);
    expect(sales).not.toMatch(/#[0-9a-f]{3,6}/i);
  });

  it('upgrades legacy v1 saved daybook date_desc preference to Option A date_asc once', () => {
    const legacyMerged = mergeReportF12Config({
      daybook: { isDetailed: true, showNarration: true, showCancelled: true, sortOrder: 'date_desc' },
    });
    expect(legacyMerged.daybook.sortOrder).toBe('date_asc');
    expect(legacyMerged.daybook.sortDefaultVersion).toBe(2);

    const v2UserChoice = mergeReportF12Config({
      daybook: { isDetailed: true, showNarration: true, showCancelled: true, sortOrder: 'date_desc', sortDefaultVersion: 2 },
    });
    expect(v2UserChoice.daybook.sortOrder).toBe('date_desc');
  });
});
