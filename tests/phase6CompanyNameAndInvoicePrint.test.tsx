// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { stripCompanyPeriodSuffix, getCompanyDisplayName } from '../src/utils/companyDisplay';
import { paginateVoucherStockLines } from '../src/components/print/invoiceTemplateStyles';
import { saveVoucherAsPdf } from '../src/utils/invoicePdfHelper';
import type { Voucher } from '../src/types';

describe('Phase 6 — Clean Company Display Name & Invoice Page Size Options', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('strips Tally "(from 1-Apr-25)" suffix from company display names', () => {
    expect(stripCompanyPeriodSuffix('M.S.AGENCIES - (from 1-Apr-25)')).toBe('M.S.AGENCIES');
    expect(stripCompanyPeriodSuffix('ABC Traders (From 01-04-2025)')).toBe('ABC Traders');
    expect(getCompanyDisplayName({ name: 'M.S.AGENCIES - (from 1-Apr-25)' })).toBe('M.S.AGENCIES');
  });

  it('fits up to 24 items on 1 page in A4 Compact mode and splits at 10 in A4 Standard', () => {
    const items = Array.from({ length: 20 }, (_, i) => ({
      id: `se_${i}`,
      itemId: `it_${i}`,
      itemName: `Item ${i}`,
      hsnCode: '3917',
      qty: 1,
      qtyMilli: 1000,
      unitSymbol: 'PCS',
      ratePaise: 10000,
      discountPercent: 0,
      amountPaise: 10000,
      gstRatePercent: 18,
      cgstPaise: 900,
      sgstPaise: 900,
      igstPaise: 0,
      totalPaise: 11800
    }));

    expect(paginateVoucherStockLines(items, 'a4_standard')).toHaveLength(2);
    expect(paginateVoucherStockLines(items, 'a4_compact')).toHaveLength(1);
    expect(paginateVoucherStockLines(items, 'a5')).toHaveLength(3);
  });

  it('passes A5 pageSize to Electron savePdf when requested', async () => {
    const savePdf = vi.fn().mockResolvedValue({ success: true, filePath: 'C:/tmp/test.pdf' });
    (window as any).electronAPI = { savePdf };
    const dummyVch = {
      id: 'v1',
      companyId: 'c1',
      voucherNumber: 'INV/1',
      voucherType: 'Sales',
      date: '2026-03-31',
      narration: '',
      entries: [],
      subtotalPaise: 10000,
      cgstTotalPaise: 0,
      sgstTotalPaise: 0,
      igstTotalPaise: 0,
      roundOffPaise: 0,
      totalAmountPaise: 10000,
      createdAt: '',
      updatedAt: ''
    } as Voucher;

    await saveVoucherAsPdf(dummyVch, 'A5');
    expect(savePdf).toHaveBeenCalledWith(expect.objectContaining({ pageSize: 'A5' }));
  });
});
