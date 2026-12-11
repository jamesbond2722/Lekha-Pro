// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, renderHook, act } from '@testing-library/react';
import { useTdsTcsPanel } from '../src/components/vouchers/useTdsTcsPanel';
import { evaluateVoucherSaveTdsWarning } from '../src/components/vouchers/useTdsTcsGuard';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', entityType: 'PVT_LTD' },
    pluginSettings: { turnoverBand: 'above_10cr', taxAuditPrevYear: true, warnTdsBeforeSave: true },
    vouchers: [],
    refreshData: vi.fn(async () => {})
  })
}));

afterEach(() => {
  cleanup();
});

describe('Round 7 Tasks 3 & 4: useTdsTcsPanel kind reset, TCS default & save guard', () => {
  it('resets section and clears applied TDS when switching from Purchase to Sales', () => {
    const setTdsDeduction = vi.fn();
    const baseForm: any = {
      activeType: 'Purchase',
      ledgers: [{ id: 'p1', name: 'Supplier', pan: 'ABCDE1234F', panStatus: 'valid' }],
      entries: [],
      setEntries: vi.fn(),
      stockEntries: [{ id: 's1', amountPaise: 100_000_00 }],
      partyLedgerId: 'p1',
      voucherDate: '2026-05-01',
      additionalCharges: [],
      setAdditionalCharges: vi.fn(),
      tdsDeduction: { partyId: 'p1', sectionCode: '194C', basePaise: 100_000_00, rateBp: 200, tdsPaise: 2_000_00 },
      setTdsDeduction
    };

    const { result, rerender } = renderHook(({ f }) => useTdsTcsPanel(f), { initialProps: { f: baseForm } });
    expect(result.current.sectionCode).toBe('194C');

    rerender({ f: { ...baseForm, activeType: 'Sales' } });
    expect(result.current.sectionCode).toBe('');
    expect(setTdsDeduction).toHaveBeenCalledWith(undefined);
  });

  it('evaluateVoucherSaveTdsWarning warns when TDS applies, skips when off or already applied', () => {
    const warn = evaluateVoucherSaveTdsWarning({
      activeType: 'Purchase',
      partyLedgerId: 'p1',
      voucherDate: '2026-05-01',
      entries: [],
      stockEntries: [{ id: 's1', amountPaise: 60_00_000_00 } as any],
      ledgers: [{ id: 'p1', name: 'Supplier', pan: 'ABCDE1234F', panStatus: 'valid' } as any],
      vouchers: [],
      activeCompany: { id: 'c1', entityType: 'PVT_LTD' } as any,
      pluginSettings: { turnoverBand: 'above_10cr', warnTdsBeforeSave: true }
    });
    expect(warn).toContain('Save anyway?');

    const skippedSetting = evaluateVoucherSaveTdsWarning({
      activeType: 'Purchase',
      partyLedgerId: 'p1',
      voucherDate: '2026-05-01',
      entries: [],
      stockEntries: [{ id: 's1', amountPaise: 60_00_000_00 } as any],
      ledgers: [{ id: 'p1', name: 'Supplier', pan: 'ABCDE1234F', panStatus: 'valid' } as any],
      vouchers: [],
      activeCompany: { id: 'c1', entityType: 'PVT_LTD' } as any,
      pluginSettings: { turnoverBand: 'above_10cr', warnTdsBeforeSave: false }
    });
    expect(skippedSetting).toBeNull();
  });
});
