/**
 * LekhaPro: Phase P17 — Audit Columnar Register & Structured GST Excel Export Tests
 */

import { describe, it, expect } from 'vitest';
import {
  buildColumnarExcelBytes,
  buildColumnarRegister
} from '../src/shared/columnarRegisterEngine';
import {
  buildGstr1StructuredExcelBytes,
  buildGstr3bStructuredExcelBytes
} from '../src/shared/gstStructuredExcelBuilder';

describe('Phase P17: Audit Columnar Register & Structured GST Excel', () => {
  it('pivots voucher ledger/tax heads into dynamic columns with exact totals and PKZIP .xlsx output', () => {
    const ledgers = [
      { id: 'l_cust', name: 'Sharma Enterprises', gstin: '29ABCDE1234F1Z5', state: 'Karnataka' },
      { id: 'l_sales', name: 'Sales @ 18%' },
      { id: 'l_cgst', name: 'Output CGST' },
      { id: 'l_sgst', name: 'Output SGST' }
    ];
    const vouchers = [
      {
        id: 'v1',
        date: '2026-04-10',
        voucherType: 'Sales',
        voucherNumber: 'S-1',
        partyLedgerId: 'l_cust',
        partyName: 'Sharma Enterprises',
        totalAmountPaise: 118000,
        entries: [
          { ledgerId: 'l_cust', ledgerName: 'Sharma Enterprises', type: 'Dr' as const, amountPaise: 118000 },
          { ledgerId: 'l_sales', ledgerName: 'Sales @ 18%', type: 'Cr' as const, amountPaise: 100000 },
          { ledgerId: 'l_cgst', ledgerName: 'Output CGST', type: 'Cr' as const, amountPaise: 9000 },
          { ledgerId: 'l_sgst', ledgerName: 'Output SGST', type: 'Cr' as const, amountPaise: 9000 }
        ]
      }
    ];

    const res = buildColumnarRegister(vouchers, ledgers, { voucherTypeFilter: 'Sales', includeGstin: true });
    expect(res.rows.length).toBe(1);
    expect(res.rows[0].gstin).toBe('29ABCDE1234F1Z5');
    expect(res.ledgerColumns).toEqual(['Sales @ 18%', 'Output CGST', 'Output SGST']);
    expect(res.columnTotalsPaise['Sales @ 18%']).toBe(100000);
    expect(res.columnTotalsPaise['Output CGST']).toBe(9000);

    const bytes = buildColumnarExcelBytes(res, { includeGstin: true, reportTitle: 'Sales_Columnar' });
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
  });

  it('builds structured multi-sheet Excel workbooks for GSTR-1 and GSTR-3B', () => {
    const g1Bytes = buildGstr1StructuredExcelBytes(
      {
        b2bInvoices: [
          {
            recipientGstin: '29ABCDE1234F1Z5',
            partyName: 'Sharma Enterprises',
            invoiceNumber: 'S-1',
            invoiceDate: '2026-04-10',
            taxablePaise: 100000,
            cgstPaise: 9000,
            sgstPaise: 9000,
            igstPaise: 0
          }
        ]
      } as any,
      { companyName: 'Demo Co', gstin: '29ZZZZZ9999Z1Z5', periodLabel: '042026' }
    );
    expect(g1Bytes[0]).toBe(0x50);
    expect(g1Bytes[1]).toBe(0x4b);

    const g3Bytes = buildGstr3bStructuredExcelBytes(
      {
        outwardTaxablePaise: 100000,
        outwardCgstPaise: 9000,
        outwardSgstPaise: 9000,
        outwardIgstPaise: 0,
        itcAvailableCgstPaise: 4000,
        itcAvailableSgstPaise: 4000,
        itcAvailableIgstPaise: 0
      },
      { companyName: 'Demo Co', gstin: '29ZZZZZ9999Z1Z5', periodLabel: '042026' }
    );
    expect(g3Bytes[0]).toBe(0x50);
    expect(g3Bytes[1]).toBe(0x4b);
  });
});
