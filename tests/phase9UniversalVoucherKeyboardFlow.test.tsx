// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { VoucherHeaderMetaRow } from '../src/components/vouchers/VoucherHeaderMetaRow';
import { VoucherFooter } from '../src/components/vouchers/VoucherFooter';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({ vouchers: [], ledgers: [], openTab: vi.fn(), setActiveView: vi.fn(), requestCloseVoucherTab: vi.fn() })
}));

afterEach(() => cleanup());

describe('Phase 9: Universal Voucher Keyboard Flow & Fresh Draft Banner', () => {
  it('shows neutral prompt instead of red Unbalanced error on a fresh ₹0.00 voucher', () => {
    render(
      <div>
        <VoucherFooter
          showNarration={false}
          form={{
            activeType: 'Sales',
            entries: [],
            stockEntries: [],
            narration: '',
            setNarration: vi.fn(),
            handleSave: vi.fn(),
            isDirty: false,
            isDisplayMode: false,
            validation: {
              totalDrPaise: 0,
              totalCrPaise: 0,
              diffPaise: 0,
              isBalanced: false
            }
          }}
        />
      </div>
    );
    expect(screen.queryByText(/Unbalanced/i)).toBeNull();
    expect(screen.getByText(/Enter line items or ledger amounts to balance/i)).toBeTruthy();
  });

  it('VoucherHeaderMetaRow steps Voucher No -> Date -> Ref on Enter', () => {
    const numRef = React.createRef<HTMLInputElement>();
    const dateRef = React.createRef<HTMLInputElement>();
    const refInputRef = React.createRef<HTMLInputElement>();
    render(
      <VoucherHeaderMetaRow
        voucherNumber="1579"
        setVoucherNumber={vi.fn()}
        voucherDate="2026-04-01"
        setVoucherDate={vi.fn()}
        currentDate="2026-04-01"
        referenceNo=""
        setReferenceNo={vi.fn()}
        isBankVoucher={false}
        instrumentType="Cash"
        setInstrumentType={vi.fn()}
        isInvoiceVoucher={true}
        isInterState={false}
        isTaxInclusive={false}
        setIsTaxInclusive={vi.fn()}
        numInputRef={numRef}
        dateInputRef={dateRef}
        instrumentRef={React.createRef()}
        refInputRef={refInputRef}
        handleDateKeyDown={vi.fn()}
        handleRefKeyDown={vi.fn()}
      />
    );
    const numInput = document.getElementById('voucher-number-input')!;
    fireEvent.keyDown(numInput, { key: 'Enter' });
    expect(document.activeElement).toBe(dateRef.current);
  });
});
