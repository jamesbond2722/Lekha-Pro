// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Gstr1TableSection } from '../src/components/gst/Gstr1TableSection';
import { GstEinvoiceQueueSection } from '../src/components/gst/GstEinvoiceQueueSection';
import { GstMastersSection } from '../src/components/gst/GstMastersSection';
import { gstService } from '../src/services/gstService';

describe('Phase 2 UI: Complete GSTR-1 Tables, E-Invoice Queue & Branches/HSN Rates', () => {
  it('renders Table 5 (B2CL), Table 6A (Exports), Table 8 (Nil), Table 9B (CDNR/CDNUR), and Table 13 (Doc Issue)', () => {
    render(
      <Gstr1TableSection
        onExportJson={vi.fn()}
        data={{
          b2bInvoices: [],
          b2clInvoices: [{ pos: '07', partyName: 'Delhi Walkin', invoiceNo: 'INV-20', date: '2026-07-02', taxablePaise: 30000000, igstPaise: 5400000, totalPaise: 35400000 }],
          exportInvoices: [{ expType: 'EXPWP', partyName: 'Dubai Imports', invoiceNo: 'EXP-01', date: '2026-07-03', taxablePaise: 200000, igstPaise: 36000, totalPaise: 236000 }],
          cdnrNotes: [{ gstin: '27AAACR5055K1Z1', partyName: 'Reliance', noteNo: 'CN-09', date: '2026-07-09', noteType: 'C', taxablePaise: 10000, taxPaise: 1800, totalPaise: 11800 }],
          cdnurNotes: [],
          nilSummary: { nilPaise: 50000, exemptPaise: 25000, nonGstPaise: 0 },
          b2csTotalTaxablePaise: 0,
          b2csTotalTaxPaise: 0,
          hsnSummary: [],
          docSummary: [{ docNum: 1, docType: 'Invoices for outward supply', from: 'INV-1', to: 'INV-20', totalCount: 20, cancelledCount: 2, netIssuedCount: 18 }]
        }}
      />
    );

    expect(screen.getByText(/INV-20 \(POS 07\)/)).toBeTruthy();
    expect(screen.getByText(/EXP-01 \(EXPWP\)/)).toBeTruthy();
    expect(screen.getByText('CN-09')).toBeTruthy();
    expect(screen.getByText('Invoices for outward supply')).toBeTruthy();
  });

  it('records E-Invoice IRN and triggers E-Invoice JSON download in queue', async () => {
    const recordSpy = vi.spyOn(gstService, 'recordEinvoiceResponse').mockResolvedValue(undefined as any);
    const onRefresh = vi.fn();

    render(
      <GstEinvoiceQueueSection
        defaultDate="2026-07-15"
        onDownloadJson={vi.fn()}
        onRefresh={onRefresh}
        onError={vi.fn()}
        queue={[
          {
            id: 'v1',
            voucherNumber: 'INV-100',
            voucherType: 'Sales',
            date: '2026-07-15',
            partyName: 'Tata Motors',
            partyGstin: '27AAACT2727Q1ZW',
            isInterState: false,
            totalPaise: 1180000,
            irn: null,
            irnAckNo: null,
            irnAckDate: null,
            ewayBillNo: null,
            ewayBillDate: null,
            einvoiceEligible: true,
            ewayEligible: false
          }
        ]}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Record IRN' }));
    fireEvent.change(screen.getByPlaceholderText(/64-character IRN/i), { target: { value: 'IRN123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save IRN' }));

    await waitFor(() =>
      expect(recordSpy).toHaveBeenCalledWith(expect.objectContaining({ voucherId: 'v1', irn: 'IRN123456' }))
    );
    expect(onRefresh).toHaveBeenCalled();
  });

  it('submits branch GSTIN and HSN rate slab in GstMastersSection', async () => {
    const branchSpy = vi.spyOn(gstService, 'saveCompanyRegistration').mockResolvedValue({} as any);
    const rateSpy = vi.spyOn(gstService, 'saveGstRate').mockResolvedValue({} as any);
    const onRefresh = vi.fn();

    render(
      <GstMastersSection
        registrations={[]}
        rates={[]}
        defaultDate="2026-07-01"
        defaultLegalName="Apex Traders"
        onRefresh={onRefresh}
        onError={vi.fn()}
      />
    );

    fireEvent.change(screen.getByPlaceholderText(/Branch GSTIN/i), { target: { value: '29AABCA1234F1Z2' } });
    fireEvent.click(screen.getByRole('button', { name: /Add \/ Update Branch GSTIN/i }));
    await waitFor(() => expect(branchSpy).toHaveBeenCalledWith(expect.objectContaining({ gstin: '29AABCA1234F1Z2' })));

    fireEvent.change(screen.getByPlaceholderText(/HSN \/ SAC Code/i), { target: { value: '8471' } });
    fireEvent.click(screen.getByRole('button', { name: /Save HSN Rate Slab/i }));
    await waitFor(() => expect(rateSpy).toHaveBeenCalledWith(expect.objectContaining({ hsnOrSac: '8471', rateBp: 1800 })));
  });
});
