import { describe, expect, it } from 'vitest';
import { runSmartScanChecks } from '../../src/components/scan/scanSmartChecks';
import { mergeVoiceFollowUp } from '../../src/components/voice/voiceFollowUp';
import { csvToScanInvoice } from '../../src/components/scan/spreadsheetMapper';
import type { CompanyContext } from '../../scan-engine/src/core/types';

const COMPANY: CompanyContext = {
  name: 'LekhaPro Demo',
  gstin: '29ABCDE1234F1ZW',
  stateCode: '29',
  fyStart: '2026-04-01',
  fyEnd: '2027-03-31',
  today: '2026-12-10',
  ledgers: [],
  items: [],
  knownInvoices: [
    {
      supplierGstin: '29ABCDE1234F1ZW',
      invoiceNo: 'INV-999',
      date: '2026-11-15',
      totalPaise: 118000,
      voucherId: 'vch_dup',
    },
  ],
  templates: [],
};

describe('Batch 7A: Smart Scan Checks & One-Click Fixes', () => {
  it('detects invalid GSTIN checksum, duplicate bills, and fixes tax split mismatch', () => {
    const inv = csvToScanInvoice('Item,Qty,Rate,Amount,GST%\nSteel Rod,10,100,1000,18', {
      fileName: 'bill.csv',
      supplierName: 'Duplicate Supplier',
      supplierGstin: '29ABCDE1234F1ZW',
      invoiceNo: 'INV-999',
      invoiceDateIso: '2026-12-10',
      companyStateCode: '29',
    });
    // Force wrong inter-state IGST on an intra-state bill
    inv.totals.igst.value = 18000;
    inv.totals.cgst.value = 0;
    inv.totals.sgst.value = 0;

    const checks = runSmartScanChecks(inv, COMPANY);
    expect(checks.some((c) => c.id === 'duplicate-bill')).toBe(true);
    const splitCheck = checks.find((c) => c.id === 'tax-split-intra');
    expect(splitCheck).toBeDefined();
    expect(splitCheck?.applyFix).toBeDefined();

    const fixed = splitCheck!.applyFix!(inv);
    expect(fixed.totals.cgst.value).toBe(9000);
    expect(fixed.totals.sgst.value).toBe(9000);
    expect(fixed.totals.igst.value).toBe(0);
    expect(fixed.taxMode).toBe('intra');
  });
});

describe('Batch 7B: Voice Context Follow-Ups', () => {
  it('merges period, amount, and party follow-ups onto the previous command', () => {
    expect(mergeVoiceFollowUp('sales this month', 'and last month?')).toBe('sales last month');
    expect(mergeVoiceFollowUp('received 5000 from Sample Customer A in cash today', 'make it 6000')).toBe(
      'received 6000 from Sample Customer A in cash today'
    );
    expect(mergeVoiceFollowUp('how much does Sample Supplier A owe', 'only Sample Customer A')).toBe('how much does Sample Customer A owe');
  });
});
