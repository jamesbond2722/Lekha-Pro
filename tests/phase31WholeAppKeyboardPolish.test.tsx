// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AppearanceThemePanel } from '../src/components/modals/AppearanceThemePanel';
import { VoucherHeader } from '../src/components/vouchers/VoucherHeader';
import { DEFAULT_PLUGIN_SETTINGS } from '../src/config/defaults';

const mockSaveThemeSetting = vi.fn(async () => {});
const mockSaveTextSizeSetting = vi.fn(async () => {});

vi.mock('../src/services/appSettingsService', () => ({
  TEXT_SIZE_LABELS: {
    small: 'Small (15px)',
    normal: 'Normal (16px)',
    large: 'Large (18px)',
    extraLarge: 'Extra large (20px)'
  },
  loadAppearanceSettings: vi.fn(async () => ({
    theme: 'ledger-light',
    textSize: 'normal',
    language: 'en',
    displayMode: 'script',
    masterLanguageMode: 'match_ui',
    fontStyle: 'classic'
  })),
  saveThemeSetting: (...args: any[]) => (mockSaveThemeSetting as any)(...args),
  saveTextSizeSetting: (...args: any[]) => (mockSaveTextSizeSetting as any)(...args)
}));

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    currentDate: '2026-03-31',
    pluginSettings: DEFAULT_PLUGIN_SETTINGS
  })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase 31: Whole-App Keyboard Consistency Polish', () => {
  it('supports ArrowDown / ArrowUp / Space / Enter selection in AppearanceThemePanel', () => {
    render(<AppearanceThemePanel />);
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBeGreaterThan(5);

    buttons[0].focus();
    fireEvent.keyDown(buttons[0], { key: 'ArrowDown' });
    expect(document.activeElement).toBe(buttons[1]);

    fireEvent.keyDown(buttons[1], { key: ' ' });
    expect(mockSaveThemeSetting).toHaveBeenCalled();

    fireEvent.keyDown(buttons[1], { key: 'ArrowUp' });
    expect(document.activeElement).toBe(buttons[0]);
  });

  it('supports Space / Escape keyboard toggling inside VoucherHeader Options popover', () => {
    const setIsOptional = vi.fn();
    const form: any = {
      activeCompany: { name: 'M.S.AGENCIES' },
      activeType: 'Payment',
      changeVoucherType: vi.fn(),
      isVisualMode: true,
      setIsVisualMode: vi.fn(),
      invoiceMode: 'item',
      setInvoiceMode: vi.fn(),
      isOptional: false,
      setIsOptional,
      isPostDated: false,
      setIsPostDated: vi.fn(),
      instrumentType: 'Cash',
      setInstrumentType: vi.fn(),
      onClose: vi.fn(),
      voucherNumber: 'PAY-1',
      setVoucherNumber: vi.fn(),
      voucherDate: '2026-03-31',
      setVoucherDate: vi.fn(),
      referenceNo: '',
      setReferenceNo: vi.fn(),
      isInterState: false,
      isTaxInclusive: false,
      setIsTaxInclusive: vi.fn(),
      isReverseCharge: false,
      setIsReverseCharge: vi.fn()
    };

    render(<VoucherHeader form={form} />);
    fireEvent.click(screen.getByRole('button', { name: /Voucher Options/i }));

    const optSwitch = screen.getByRole('button', { name: /Regular Posting|Optional/i });
    expect(optSwitch).toBeTruthy();

    fireEvent.keyDown(optSwitch, { key: ' ' });
    expect(setIsOptional).toHaveBeenCalledWith(true);

    fireEvent.keyDown(optSwitch, { key: 'Escape' });
    expect(screen.queryByRole('button', { name: /Regular Posting|Optional/i })).toBeNull();
  });
});
