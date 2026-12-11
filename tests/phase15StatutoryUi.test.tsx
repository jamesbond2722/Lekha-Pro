// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TaxCenterView } from '../src/components/tax/TaxCenterView';
import { ComplianceCalendarView } from '../src/components/compliance/ComplianceCalendarView';
import { VoucherDispatchSection } from '../src/components/vouchers/VoucherDispatchSection';
import { TaxInvoicePrint } from '../src/components/print/TaxInvoicePrint';
import { isViewEnabled } from '../src/config/releaseScope';
import { taxService } from '../src/services/taxService';

vi.mock('../src/context/AppContext', async () => {
  const actual = await vi.importActual<any>('../src/context/AppContext');
  return {
    ...actual,
    useApp: () => ({
      activeCompany: { id: 'c1', name: 'Tax Ready Traders', state: 'Karnataka', stateCode: '29', financialYearStart: '2024-04-01' },
      ledgers: [{ id: 'led_tds', name: 'TDS Payable 194C', groupId: 'grp_duties' }],
      vouchers: [
        {
          id: 'v1', voucherNumber: 'PMT-1', voucherType: 'Payment', date: '2024-05-01', subtotalPaise: 100000,
          entries: [{ id: 'e1', ledgerId: 'led_tds', ledgerName: 'TDS Payable 194C', type: 'Cr', amountPaise: 2000 }]
        }
      ],
      currentDate: '2024-06-15',
      printMode: 'taxInvoice',
      setPrintVoucher: vi.fn(),
      pluginSettings: { whatsappShare: false, showBankOnInvoice: false },
      printVoucher: {
        id: 'v_inv', voucherNumber: 'SL-10', voucherType: 'Sales', date: '2024-06-15',
        partyName: 'Client Co', isInterState: false, subtotalPaise: 100025, cgstTotalPaise: 0, sgstTotalPaise: 0, igstTotalPaise: 0,
        roundOffPaise: -25, totalAmountPaise: 100000, vehicleNumber: 'KA01XY4455', ewayBillNo: 'EWB-556677',
        entries: [{ id: 'e2', ledgerId: 'l2', ledgerName: 'Sales A/c', type: 'Cr', amountPaise: 100025 }]
      }
    })
  };
});

describe('Phase 15 UI: Tax Center, Compliance Calendar, Dispatch Fields & Print Polish', () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => cleanup());

  it('enables taxCenter and compliance in releaseScope', () => {
    expect(isViewEnabled('taxCenter')).toBe(true);
    expect(isViewEnabled('compliance')).toBe(true);
  });

  it('TaxCenterView loads SQLite challans and switches dynamically into FY Advance Tax', async () => {
    vi.spyOn(taxService, 'getTdsChallans').mockResolvedValue([
      { id: 'c1', challan_no: '281-101', bsr_code: '0510321', date: '2024-05-05', section_code: '194C', amount_paise: 2000, interest_paise: 0, fee_paise: 0, total_paid_paise: 2000, filing_quarter: 'Q1' } as any
    ]);
    render(<TaxCenterView />);
    expect(await screen.findByText('PAID')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /More Tax & Planning Tools/i }));
    fireEvent.click(screen.getByRole('button', { name: /Advance Tax Estimator/i }));
    expect(screen.getByText('15-Jun-2024')).toBeTruthy();
  });

  it('ComplianceCalendarView loads FY calendar and marks return filed', async () => {
    vi.spyOn(taxService, 'getComplianceCalendar').mockResolvedValue([
      { id: 'gstr1_2024_Apr', category: 'GST', title: 'GSTR-1 Return', period: 'Apr 2024', dueDate: '2024-05-11', description: 'Outward', status: 'OVERDUE' }
    ]);
    const markSpy = vi.spyOn(taxService, 'markComplianceFiled').mockResolvedValue({});

    render(<ComplianceCalendarView />);
    expect(await screen.findByText('GSTR-1 Return')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Mark as Filed/i }));
    fireEvent.change(screen.getByPlaceholderText(/acknowledgement number/i), { target: { value: 'ARN-777' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Filing Status/i }));
    expect(markSpy).toHaveBeenCalledWith(expect.objectContaining({ id: 'gstr1_2024_Apr', ackNumber: 'ARN-777' }));
  });

  it('VoucherDispatchSection updates E-Way transport fields & TaxInvoicePrint renders Round Off and Vehicle No', () => {
    const setVehicleNumber = vi.fn();
    render(<VoucherDispatchSection form={{ vehicleNumber: '', setVehicleNumber, transporterId: '', distanceKm: '', ewayBillNo: '' } as any} />);
    fireEvent.click(screen.getByRole('button', { name: /E-Way Bill & Dispatch/i }));
    fireEvent.change(screen.getByLabelText('Vehicle number'), { target: { value: 'KA01AB1234' } });
    expect(setVehicleNumber).toHaveBeenCalledWith('KA01AB1234');

    render(<TaxInvoicePrint />);
    expect(screen.getByText(/KA01XY4455/)).toBeTruthy();
    expect(screen.getByText(/EWB-556677/)).toBeTruthy();
    expect(screen.getByText(/Round Off:/i)).toBeTruthy();
  });
});
