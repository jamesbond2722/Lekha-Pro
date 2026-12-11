// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ReadOnlyVoucherView } from '../src/components/vouchers/ReadOnlyVoucherView';
import { defaultVoucherViewMode } from '../src/services/appSettingsService';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  delete (window as any).lekhaDb;
});

describe('Phase P5: Voucher View Redesign (Detailed default + per-type persistence)', () => {
  it('defaults to Detailed for Sales/Purchase/Credit Note/Debit Note and Summary for Receipt/Payment/Journal/Contra', () => {
    expect(defaultVoucherViewMode('Sales')).toBe('detailed');
    expect(defaultVoucherViewMode('Purchase')).toBe('detailed');
    expect(defaultVoucherViewMode('Credit Note')).toBe('detailed');
    expect(defaultVoucherViewMode('Debit Note')).toBe('detailed');
    expect(defaultVoucherViewMode('Receipt')).toBe('summary');
    expect(defaultVoucherViewMode('Payment')).toBe('summary');
    expect(defaultVoucherViewMode('Journal')).toBe('summary');
    expect(defaultVoucherViewMode('Contra')).toBe('summary');
  });

  it('opens Sales #1 in Detailed view with items, GST summary, amount in words, and zero input boxes', () => {
    const { container } = render(
      <ReadOnlyVoucherView
        voucher={{
          voucherType: 'Sales',
          voucherNumber: '1',
          voucherDate: '2026-04-10',
          partyName: 'Sharma Enterprises',
          partyGstin: '29ABCDE1234F1Z5',
          placeOfSupply: 'Karnataka',
          narration: 'Being goods sold on credit',
          entries: [
            { ledgerName: 'Sharma Enterprises', type: 'Dr', amountPaise: 118000 },
            { ledgerName: 'Sales Accounts', type: 'Cr', amountPaise: 100000 },
            { ledgerName: 'Output CGST', type: 'Cr', amountPaise: 9000 },
            { ledgerName: 'Output SGST', type: 'Cr', amountPaise: 9000 }
          ],
          stockEntries: [
            {
              itemName: 'CPVC Pipe 1 inch',
              hsnCode: '3917',
              qtyMilli: 10000,
              unit: 'PCS',
              ratePaise: 10000,
              gstRatePercent: 18,
              cgstPaise: 9000,
              sgstPaise: 9000,
              amountPaise: 100000
            }
          ]
        }}
      />
    );

    expect(screen.getByText('Item & Tax Details')).toBeTruthy();
    expect(screen.getByText('CPVC Pipe 1 inch')).toBeTruthy();
    expect(screen.getByText('GST Summary by Rate')).toBeTruthy();
    expect(screen.getByText('29ABCDE1234F1Z5')).toBeTruthy();
    expect(screen.getByText(/One Thousand One Hundred/i)).toBeTruthy();
    expect(container.querySelectorAll('input, select, textarea').length).toBe(0);
  });

  it('persists Summary toggle for Sales only in SQLite via appSettingsService', async () => {
    const setAppSetting = vi.fn().mockResolvedValue({ success: true });
    const getAppSettings = vi.fn().mockResolvedValue({ success: true, data: {} });
    (window as any).lekhaDb = { getAppSettings, setAppSetting };

    render(
      <ReadOnlyVoucherView
        voucher={{
          voucherType: 'Sales',
          voucherNumber: '2',
          voucherDate: '2026-04-11',
          entries: [
            { ledgerName: 'Cash', type: 'Dr', amountPaise: 50000 },
            { ledgerName: 'Sales', type: 'Cr', amountPaise: 50000 }
          ]
        }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Summary' }));
    await waitFor(() => {
      expect(setAppSetting).toHaveBeenCalledWith('voucher_view_mode:sales', 'summary');
    });
  });
});
