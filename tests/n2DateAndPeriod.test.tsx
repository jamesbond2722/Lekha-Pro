// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { formatIsoForDisplay, parseSmartDate } from '../src/shared/dateParser';
import { SmartDateInput } from '../src/components/common/SmartDateInput';
import {
  loadCompanyPeriod,
  periodSettingKey,
  saveCompanyPeriod
} from '../src/services/companyPeriodService';
import { StockSummaryView } from '../src/components/reports/StockSummaryView';
import { GstSummaryView } from '../src/components/reports/GstSummaryView';

const mockStockSummary = vi.fn().mockResolvedValue({ success: true, data: [] });
const mockGstSummary = vi.fn().mockResolvedValue({
  success: true,
  data: {
    outwardTaxablePaise: 0, outwardCgstPaise: 0, outwardSgstPaise: 0, outwardIgstPaise: 0,
    outwardTotalTaxPaise: 0, outwardInvoiceCount: 0, inwardTaxablePaise: 0,
    inwardCgstPaise: 0, inwardSgstPaise: 0, inwardIgstPaise: 0, inwardTotalTaxPaise: 0,
    inwardInvoiceCount: 0, netCgstLiabilityPaise: 0, netSgstLiabilityPaise: 0,
    netIgstLiabilityPaise: 0, netTotalLiabilityPaise: 0, hsnSummary: []
  }
});
const settingsStore: Record<string, string> = {};

vi.mock('../src/services/dbBridge', () => ({
  getDbBridge: () => ({
    getAppSettings: async () => ({ success: true, settings: { ...settingsStore } }),
    setAppSetting: async (key: string, val: string) => {
      settingsStore[key] = val;
      return { success: true };
    }
  })
}));

vi.mock('../src/services/storage', () => ({
  getLekhaDb: () => ({
    reports: {
      stockSummary: mockStockSummary,
      gstSummary: mockGstSummary
    }
  })
}));

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: {
      id: 'comp_1',
      name: 'Demo Traders',
      gstin: '27ABCDE1234F1Z5',
      financialYearStart: '2026-04-01'
    },
    vouchers: [],
    currentDate: '2026-11-25',
    periodFrom: '2026-07-01',
    periodTo: '2026-09-30',
    setActiveView: vi.fn(),
    openMasterModal: vi.fn()
  })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase N2: Tally typed date parser', () => {
  it('parses day, day-month in Indian FY, 6/8 digit numbers, and month names', () => {
    expect(parseSmartDate('5', '2026-11-25')).toBe('2026-11-05');
    expect(parseSmartDate('05-06', '2026-11-25')).toBe('2026-06-05');
    expect(parseSmartDate('5/6', '2027-02-10')).toBe('2026-06-05');
    expect(parseSmartDate('15-01', '2026-11-25')).toBe('2027-01-15');
    expect(parseSmartDate('05062026', '2026-11-25')).toBe('2026-06-05');
    expect(parseSmartDate('050626', '2026-11-25')).toBe('2026-06-05');
    expect(parseSmartDate('5-Jun-2026', '2026-11-25')).toBe('2026-06-05');
    expect(parseSmartDate('2026-06-05', '2026-11-25')).toBe('2026-06-05');
  });

  it('rejects impossible calendar dates and non-date strings', () => {
    expect(parseSmartDate('31-02-2026', '2026-11-25')).toBeNull();
    expect(parseSmartDate('31-04-2026', '2026-11-25')).toBeNull();
    expect(parseSmartDate('99', '2026-11-25')).toBeNull();
    expect(parseSmartDate('hello', '2026-11-25')).toBeNull();
  });

  it('formats ISO YYYY-MM-DD as DD-MM-YYYY for display', () => {
    expect(formatIsoForDisplay('2026-06-05')).toBe('05-06-2026');
  });
});

describe('Phase N2: SmartDateInput and per-company period persistence', () => {
  it('converts typed shortcuts on Enter and flags invalid input', () => {
    const onChange = vi.fn();
    render(
      <SmartDateInput
        value="2026-11-25"
        referenceDate="2026-11-25"
        onChange={onChange}
        ariaLabel="Test Date"
      />
    );

    const input = screen.getByLabelText('Test Date') as HTMLInputElement;
    expect(input.value).toBe('25-11-2026');

    fireEvent.change(input, { target: { value: '05-06' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onChange).toHaveBeenCalledWith('2026-06-05');
    expect(input.value).toBe('05-06-2026');

    fireEvent.change(input, { target: { value: '99-99' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('saves and restores working date and period per company key', async () => {
    await saveCompanyPeriod('C:\\Data\\Alpha.lekha', {
      currentDate: '2026-08-15',
      periodFrom: '2026-07-01',
      periodTo: '2026-09-30'
    });
    expect(periodSettingKey('C:\\Data\\Alpha.lekha')).toBe('companyPeriod::c:\\data\\alpha.lekha');

    const loaded = await loadCompanyPeriod('C:\\Data\\Alpha.lekha');
    expect(loaded).toEqual({
      currentDate: '2026-08-15',
      periodFrom: '2026-07-01',
      periodTo: '2026-09-30'
    });
  });

  it('wires StockSummaryView and GstSummaryView to the active reporting period', () => {
    render(<StockSummaryView />);
    expect(mockStockSummary).toHaveBeenCalledWith({
      fromDate: '2026-07-01',
      toDate: '2026-09-30'
    });

    render(<GstSummaryView />);
    expect(mockGstSummary).toHaveBeenCalledWith({
      fromDate: '2026-07-01',
      toDate: '2026-09-30'
    });
  });
});
