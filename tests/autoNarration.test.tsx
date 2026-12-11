// @vitest-environment jsdom
import React, { useState } from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { suggestVoucherNarration } from '../src/shared/narrationHelper';
import { VoucherFooter } from '../src/components/vouchers/VoucherFooter';

afterEach(() => cleanup());

describe('Auto-suggested voucher narration', () => {
  it('suggests tailored narration with entered amount for Sales, Purchase, Payment, Receipt, Contra, and Journal', () => {
    expect(
      suggestVoucherNarration({
        voucherType: 'Sales',
        partyName: 'Sharma Store',
        stockEntries: [{ itemName: 'Basmati Rice' } as any],
        referenceNo: 'INV-42',
        totalPaise: 1250000
      })
    ).toBe('Being sale of Basmati Rice to Sharma Store vide Ref No. INV-42 for ₹12,500.00.');

    expect(
      suggestVoucherNarration({
        voucherType: 'Purchase',
        partyName: 'Metro Traders',
        stockEntries: [{ itemName: 'Sugar' } as any, { itemName: 'Oil' } as any],
        referenceNo: 'BILL-9',
        totalPaise: 500000
      })
    ).toBe('Being purchase of Sugar and 1 other item(s) from Metro Traders vide Bill No. BILL-9 for ₹5,000.00.');

    expect(
      suggestVoucherNarration({
        voucherType: 'Payment',
        entries: [
          { ledgerName: 'Office Rent', type: 'Dr', amountPaise: 1500000 } as any,
          { ledgerName: 'HDFC Bank', type: 'Cr', amountPaise: 1500000 } as any
        ],
        totalPaise: 1500000
      })
    ).toBe('Being payment of ₹15,000.00 made to Office Rent via HDFC Bank.');

    expect(
      suggestVoucherNarration({
        voucherType: 'Receipt',
        entries: [
          { ledgerName: 'Cash', type: 'Dr', amountPaise: 250000 } as any,
          { ledgerName: 'Patel Traders', type: 'Cr', amountPaise: 250000 } as any
        ],
        totalPaise: 250000
      })
    ).toBe('Being receipt of ₹2,500.00 received from Patel Traders into Cash.');

    expect(
      suggestVoucherNarration({
        voucherType: 'Contra',
        entries: [
          { ledgerName: 'SBI Bank', type: 'Dr', amountPaise: 1000000 } as any,
          { ledgerName: 'Cash', type: 'Cr', amountPaise: 1000000 } as any
        ],
        totalPaise: 1000000
      })
    ).toBe('Being cash deposited of ₹10,000.00 from Cash to SBI Bank.');

    expect(
      suggestVoucherNarration({
        voucherType: 'Journal',
        entries: [
          { ledgerName: 'Depreciation', type: 'Dr', amountPaise: 80000 } as any,
          { ledgerName: 'Furniture', type: 'Cr', amountPaise: 80000 } as any
        ],
        totalPaise: 80000
      })
    ).toBe('Being adjustment entry of ₹800.00 for Depreciation to Furniture.');
  });

  it('auto-populates narration dynamically as amount updates without overwriting manual edits', () => {
    const Wrapper: React.FC = () => {
      const [amountPaise, setAmountPaise] = useState(50000);
      const [narration, setNarration] = useState('');
      const form: any = {
        activeType: 'Payment',
        entries: [
          { id: '1', ledgerName: 'Electricity Expense', type: 'Dr', amountPaise },
          { id: '2', ledgerName: 'Cash', type: 'Cr', amountPaise }
        ],
        stockEntries: [],
        referenceNo: 'PB-12',
        voucherNumber: 'PAY/01',
        narration,
        setNarration,
        handleSave: vi.fn(),
        onClose: vi.fn(),
        validation: { isBalanced: true, totalDrPaise: amountPaise, totalCrPaise: amountPaise, diffPaise: 0 }
      };
      return (
        <>
          <button type="button" onClick={() => setAmountPaise(125000)}>UpdateAmount</button>
          <VoucherFooter form={form} />
        </>
      );
    };

    render(<Wrapper />);
    const input = screen.getByPlaceholderText(/Being payment made/i) as HTMLInputElement;
    expect(input.value).toBe('Being payment of ₹500.00 made to Electricity Expense via Cash vide Ref No. PB-12.');

    // Auto-updates when amount changes before custom edits
    fireEvent.click(screen.getByText('UpdateAmount'));
    expect(input.value).toBe('Being payment of ₹1,250.00 made to Electricity Expense via Cash vide Ref No. PB-12.');

    // Custom edit stays untouched even if amount updates later, and "Use Suggested" restores it
    fireEvent.change(input, { target: { value: 'Custom owner note' } });
    expect(input.value).toBe('Custom owner note');
    const useBtn = screen.getByRole('button', { name: /Use Suggested/i });
    fireEvent.click(useBtn);
    expect(input.value).toBe('Being payment of ₹1,250.00 made to Electricity Expense via Cash vide Ref No. PB-12.');
  });
});
