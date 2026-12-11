import { describe, expect, it } from 'vitest';
import { csvToScanInvoice, guessColumnMapping, parseCsvMatrix } from '../../src/components/scan/spreadsheetMapper';
import {
  isoToDmyInput,
  parseDisplayDateToIso,
  updateInvoiceHeader,
  updateInvoiceTotalRupees,
} from '../../src/components/scan/scanReviewHelpers';

describe('spreadsheetMapper', () => {
  it('guesses common GST purchase columns and builds paise-accurate ScanInvoice', () => {
    const csv = [
      'Item Description,HSN Code,Qty,Rate,Taxable Amount,GST %',
      '"PVC Pipe, 1 inch",3917,10,250.00,2500.00,18',
      'Elbow Joint,3917,5,40.00,200.00,18',
    ].join('\n');

    const { headers } = parseCsvMatrix(csv);
    const map = guessColumnMapping(headers);
    expect(map.description).toBe(0);
    expect(map.hsn).toBe(1);
    expect(map.qty).toBe(2);

    const inv = csvToScanInvoice(csv, {
      fileName: 'bill.csv',
      supplierName: 'Sample Supplier A',
      supplierGstin: '29ABCDE1234F1ZW',
      invoiceNo: 'INV-101',
      invoiceDateIso: '2026-12-10',
      companyStateCode: '29',
    });

    expect(inv.taxMode).toBe('intra');
    expect(inv.lines).toHaveLength(2);
    expect(inv.lines[0].description.value).toBe('PVC Pipe, 1 inch');
    expect(inv.totals.taxableTotal.value).toBe(270000);
    expect(inv.totals.cgst.value).toBe(24300);
    expect(inv.totals.sgst.value).toBe(24300);
    expect(inv.totals.grandTotal.value).toBe(318600);
  });
});

describe('scanReviewHelpers', () => {
  it('converts DD-MM-YYYY dates and rupee edits into integer paise', () => {
    expect(parseDisplayDateToIso('10-12-2026')).toBe('2026-12-10');
    expect(isoToDmyInput('2026-12-10')).toBe('10-12-2026');

    const inv = csvToScanInvoice('Item,Qty,Rate,Amount,GST%\nPipe,1,100,100,18', {
      fileName: 'a.csv',
      supplierName: 'Old Name',
      supplierGstin: '29ABCDE1234F1ZW',
      invoiceNo: '1',
      invoiceDateIso: '2026-12-10',
      companyStateCode: '29',
    });
    const edited = updateInvoiceTotalRupees(updateInvoiceHeader(inv, 'supplierName', 'New Supplier'), 'roundOff', '0.50');
    expect(edited.supplier.name.value).toBe('New Supplier');
    expect(edited.totals.roundOff.value).toBe(50);
  });
});
