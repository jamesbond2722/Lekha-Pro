// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { suggestVoucherNarration } from '../src/shared/narrationHelper';
import { SearchableSelect } from '../src/components/common/SearchableSelect';
import { appendCashBuyerTag, extractCashBuyerFromVoucher } from '../src/shared/cashBuyerHelper';

describe('Phase 4 — Voucher Flow, Narration Fix, Cash Buyer & Ctrl+Enter Alter', () => {
  it('never produces duplicate "Cash via Cash" narration on Payment or Receipt', () => {
    const payNarration = suggestVoucherNarration({
      voucherType: 'Payment',
      partyName: 'Cash',
      totalPaise: 400000,
      referenceNo: '238',
      entries: [
        { id: '1', ledgerId: 'l1', ledgerName: 'Auditor Fees', type: 'Dr', amountPaise: 400000 },
        { id: '2', ledgerId: 'l2', ledgerName: 'Cash', type: 'Cr', amountPaise: 400000 }
      ]
    });
    expect(payNarration).toContain('to Auditor Fees via Cash');
    expect(payNarration).not.toContain('to Cash via Cash');

    const recNarration = suggestVoucherNarration({
      voucherType: 'Receipt',
      partyName: 'Cash',
      totalPaise: 250000,
      entries: [
        { id: '1', ledgerId: 'l2', ledgerName: 'Cash', type: 'Dr', amountPaise: 250000 },
        { id: '2', ledgerId: 'l3', ledgerName: 'Ramesh Traders', type: 'Cr', amountPaise: 250000 }
      ]
    });
    expect(recNarration).toContain('from Ramesh Traders into Cash');
  });

  it('invokes onAlter on Ctrl+Enter in SearchableSelect', () => {
    const onAlter = vi.fn();
    render(
      <SearchableSelect
        value="led_1"
        options={[{ id: 'led_1', label: 'Dr Sanjay', subLabel: 'Sundry Debtors' }]}
        onChange={vi.fn()}
        onAlter={onAlter}
        openOnFocus={false}
      />
    );

    const input = screen.getByRole('combobox');
    fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true });
    expect(onAlter).toHaveBeenCalledWith('led_1');
  });

  it('encodes and extracts optional Cash/Bank buyer name cleanly for invoice printing', () => {
    const tagged = appendCashBuyerTag('Being cash sale.', {
      name: 'Rakesh Kumar',
      phone: '9876543210',
      gstin: '29abcde1234f1z5'
    });
    expect(tagged).toContain('[Buyer: Rakesh Kumar');
    const extracted = extractCashBuyerFromVoucher({ narration: tagged });
    expect(extracted?.name).toBe('Rakesh Kumar');
    expect(extracted?.phone).toBe('9876543210');
    expect(extracted?.gstin).toBe('29ABCDE1234F1Z5');
  });
});
