// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { VoucherView } from '../src/components/vouchers/VoucherView';

let mockFormState = {
  activeType: 'Sales',
  isVisualMode: false
};

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    voucherDraft: {
      showDiscardConfirm: false,
      setShowDiscardConfirm: vi.fn(),
      showSavedPrompt: false,
      setShowSavedPrompt: vi.fn(),
      draft: { activeType: mockFormState.activeType, voucherNumber: 'INV/0001' }
    },
    forceCloseVoucherTab: vi.fn(),
    currentDate: '2026-04-01'
  })
}));

vi.mock('../src/components/vouchers/useVoucherForm', () => ({
  useVoucherForm: () => ({
    ...mockFormState,
    savedPromptVoucher: null,
    dismissSavedPrompt: vi.fn(),
    resetDraftForNext: vi.fn(),
    openPrintForVoucher: vi.fn()
  })
}));

vi.mock('../src/components/vouchers/VoucherHeader', () => ({
  VoucherHeader: () => <div data-testid="voucher-header" />
}));
vi.mock('../src/components/vouchers/VoucherFooter', () => ({
  VoucherFooter: () => <div data-testid="voucher-footer" />
}));
vi.mock('../src/components/vouchers/VoucherStockGrid', () => ({
  VoucherStockGrid: () => <div data-testid="stock-grid" />
}));
vi.mock('../src/components/vouchers/VoucherVisualGrid', () => ({
  VoucherVisualGrid: () => <div data-testid="visual-grid" />
}));
vi.mock('../src/components/vouchers/VoucherSimpleEntryGrid', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/components/vouchers/VoucherSimpleEntryGrid')>();
  return {
    ...actual,
    VoucherSimpleEntryGrid: () => <div data-testid="simple-entry-grid" />
  };
});
vi.mock('../src/components/vouchers/VoucherLedgerGrid', () => ({
  VoucherLedgerGrid: () => <div data-testid="ledger-grid" />
}));
vi.mock('../src/components/vouchers/DiscardDraftModal', () => ({
  DiscardDraftModal: () => null
}));
vi.mock('../src/components/vouchers/VoucherSavedPrompt', () => ({
  VoucherSavedPrompt: () => null
}));

afterEach(() => {
  cleanup();
});

describe('VoucherView mode switch order (U4)', () => {
  it('always renders Universal Smart View (stock-grid) for Sales even when isVisualMode is false', () => {
    mockFormState = { activeType: 'Sales', isVisualMode: false };
    render(<VoucherView />);
    expect(screen.getByTestId('stock-grid')).toBeTruthy();
    expect(screen.queryByTestId('ledger-grid')).toBeNull();
  });

  it('always renders Universal Smart View (stock-grid) for Purchase even when isVisualMode is false', () => {
    mockFormState = { activeType: 'Purchase', isVisualMode: false };
    render(<VoucherView />);
    expect(screen.getByTestId('stock-grid')).toBeTruthy();
    expect(screen.queryByTestId('ledger-grid')).toBeNull();
  });

  it('renders Stock grid for Sales when isVisualMode is true', () => {
    mockFormState = { activeType: 'Sales', isVisualMode: true };
    render(<VoucherView />);
    expect(screen.getByTestId('stock-grid')).toBeTruthy();
    expect(screen.queryByTestId('ledger-grid')).toBeNull();
  });

  it('renders Simple Single-Entry grid for Payment when isVisualMode is true', () => {
    mockFormState = { activeType: 'Payment', isVisualMode: true };
    render(<VoucherView />);
    expect(screen.getByTestId('simple-entry-grid')).toBeTruthy();
  });

  it('renders Visual grid for Journal when isVisualMode is true', () => {
    mockFormState = { activeType: 'Journal', isVisualMode: true };
    render(<VoucherView />);
    expect(screen.getByTestId('visual-grid')).toBeTruthy();
  });
});
