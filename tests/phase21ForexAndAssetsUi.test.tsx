// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MultiCurrencyBar } from '../src/components/vouchers/MultiCurrencyBar';
import { TaxCenterView } from '../src/components/tax/TaxCenterView';
import * as extrasService from '../src/services/voucherExtrasService';
import { taxService } from '../src/services/taxService';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Global Export Co', financialYearStart: '2026-04-01' },
    pluginSettings: { multiCurrency: true },
    ledgers: [],
    vouchers: []
  })
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Phase 21 UI: MultiCurrencyBar & Fixed Assets Register', () => {
  it('converts foreign currency amount into exact integer INR paise on voucher entries', async () => {
    vi.spyOn(extrasService, 'fetchCurrencies').mockResolvedValue([
      { id: 'curr_inr', code: 'INR', symbol: '₹', latestRatePaise: 100 },
      { id: 'curr_usd', code: 'USD', symbol: '$', latestRatePaise: 8500 }
    ]);
    const rateSpy = vi.spyOn(extrasService, 'setExchangeRateEntry').mockResolvedValue(undefined);
    const setCurrencyCode = vi.fn();
    const setExchangeRatePaise = vi.fn();
    const setForeignTotalCents = vi.fn();
    const setEntries = vi.fn();

    const mockForm: any = {
      voucherDate: '2026-05-15',
      currencyCode: 'USD',
      setCurrencyCode,
      exchangeRatePaise: 8500,
      setExchangeRatePaise,
      foreignTotalCents: 0,
      setForeignTotalCents,
      entries: [
        { id: 'e1', ledgerId: 'l1', ledgerName: 'Export Client', type: 'Dr', amountPaise: 0 },
        { id: 'e2', ledgerId: 'l2', ledgerName: 'Export Sales', type: 'Cr', amountPaise: 0 }
      ],
      setEntries
    };

    render(<MultiCurrencyBar form={mockForm} />);
    await waitFor(() => expect(screen.getByLabelText('Foreign amount')).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Foreign amount'), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: /Convert to INR/i }));

    await waitFor(() => expect(rateSpy).toHaveBeenCalledWith('curr_usd', '2026-05-15', 8500));
    expect(setForeignTotalCents).toHaveBeenCalledWith(10000);
    expect(setEntries).toHaveBeenCalledWith([
      expect.objectContaining({ amountPaise: 850000 }),
      expect.objectContaining({ amountPaise: 850000 })
    ]);
  });

  it('saves Fixed Asset blocks and shows Sec 33 / 32 depreciation schedule across TaxCenterView tabs', async () => {
    vi.spyOn(taxService, 'getTdsChallans').mockResolvedValue([]);
    vi.spyOn(taxService, 'getSectionMap').mockResolvedValue([]);
    vi.spyOn(taxService, 'computeTaxDepreciation').mockResolvedValue({
      blocks: [
        {
          blockName: 'Computers & Software',
          rateBp: 4000,
          openingWdvPaise: 10000000,
          additionsFullPaise: 0,
          additionsHalfPaise: 0,
          deletionsPaise: 0,
          allowableDepreciationPaise: 4000000,
          closingWdvPaise: 6000000
        }
      ],
      totalAllowableDepreciationPaise: 4000000
    });
    const saveBlockSpy = vi.spyOn(taxService, 'saveTaxAssetBlock').mockResolvedValue({} as any);

    render(<TaxCenterView />);
    fireEvent.click(screen.getByRole('button', { name: /More Tax & Planning Tools/i }));
    fireEvent.click(screen.getByRole('button', { name: /Fixed Assets Depreciation/i }));

    await waitFor(() => expect(screen.getByText('Computers & Software')).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Opening WDV rupees'), { target: { value: '100000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Asset Block' }));

    await waitFor(() =>
      expect(saveBlockSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          blockName: 'Computers & Software',
          depreciationRateBp: 4000,
          openingWdvPaise: 10000000,
          fyId: 'fy_2026_27'
        })
      )
    );

    fireEvent.click(screen.getByRole('button', { name: /Advance Tax Estimator/i }));
    expect(screen.getByText('40%')).toBeTruthy();
  });
});
