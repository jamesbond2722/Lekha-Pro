import { describe, expect, it } from 'vitest';
import { parseGstr2bJson } from '../electron/engine/gst/gstr2bJsonParser';
import {
  splitCsv,
  parseGstr2bCsv,
  parseGstr2bXlsxSheet,
  sanitizeCsvCell,
} from '../electron/engine/gst/gstr2bTabularParser';
import {
  computeSec16_4Cutoff,
  isUrpRcmSelfInvoiceWithin30Days,
  gstr2bGenerationDate,
} from '../electron/engine/gst/gstr2bCutoffEngine';
import {
  matchGstr2bToBooks,
  advanceImsCnPending,
  type BooksInvoiceRecord,
  type MatchedRow,
} from '../electron/engine/gst/gstr2bMatcherEngine';
import type { ParsedGstr2bRecord } from '../electron/engine/gst/gstr2bJsonParser';

// ---------------------------------------------------------------------------
// JSON parser
// ---------------------------------------------------------------------------
describe('Batch 3 - GSTR-2B JSON parser', () => {
  const validJson = {
    gstin: '27ABCDE1234F1Z5',
    rtnprd: '032026',
    gendt: '2026-04-14',
    docdata: {
      b2b: [
        {
          ctin: '29SUPPLIER001Z9',
          cname: 'Supplier One',
          inv: [
            {
              inum: 'INV-001',
              dt: '2026-03-05',
              val: 1180.5,
              inv_typ: 'R',
              itc_avl: 'Y',
              itms: [
                { itm_det: { txval: 1000, iamt: 180, camt: 0, samt: 0, csamt: 0, rt: 18 } },
              ],
            },
          ],
        },
      ],
    },
  };

  it('parses B2B invoices and folds item tax into one record', () => {
    const r = parseGstr2bJson({ json: validJson, expectedGstin: '27ABCDE1234F1Z5' });
    expect(r.records.length).toBe(1);
    expect(r.records[0].invoiceNo).toBe('INV-001');
    expect(r.records[0].taxableValuePaise).toBe(100000);
    expect(r.records[0].igstPaise).toBe(18000);
    expect(r.records[0].invoiceValuePaise).toBe(118050);
    expect(r.records[0].docSection).toBe('B2B');
  });

  it('returns GSTIN_MISMATCH warning when file GSTIN differs', () => {
    const r = parseGstr2bJson({ json: validJson, expectedGstin: '29WRONG0000Z1Z5' });
    expect(r.records.length).toBe(0);
    expect(r.warnings.some((w) => w.code === 'GSTR2B_GSTIN_MISMATCH')).toBe(true);
  });

  it('handles invalid JSON input gracefully', () => {
    const r = parseGstr2bJson({ json: null, expectedGstin: '27ABCDE1234F1Z5' });
    expect(r.records.length).toBe(0);
    expect(r.warnings.some((w) => w.code === 'GSTR2B_INVALID_JSON')).toBe(true);
  });

  it('skips rows missing invoice number/date', () => {
    const json = {
      gstin: '27ABCDE1234F1Z5',
      rtnprd: '032026',
      docdata: {
        b2b: [{
          ctin: '29SUPPLIER001Z9',
          inv: [{ inum: '', dt: '2026-03-05', val: 100, itms: [] }],
        }],
      },
    };
    const r = parseGstr2bJson({ json, expectedGstin: '27ABCDE1234F1Z5' });
    expect(r.records.length).toBe(0);
    expect(r.warnings.some((w) => w.code === 'GSTR2B_MISSING_FIELDS')).toBe(true);
  });

  it('parses CDNR credit notes as CR type', () => {
    const json = {
      gstin: '27ABCDE1234F1Z5',
      rtnprd: '032026',
      docdata: {
        cdnr: [{
          ctin: '29SUPPLIER001Z9',
          nt: [{
            nt_num: 'CN-001',
            nt_dt: '2026-03-20',
            typ: 'C',
            val: 118,
            itms: [{ itm_det: { txval: 100, iamt: 18, camt: 0, samt: 0, csamt: 0 } }],
          }],
        }],
      },
    };
    const r = parseGstr2bJson({ json, expectedGstin: '27ABCDE1234F1Z5' });
    expect(r.records.length).toBe(1);
    expect(r.records[0].invoiceType).toBe('CR');
    expect(r.records[0].docSection).toBe('CDNR');
  });
});

// ---------------------------------------------------------------------------
// CSV parser
// ---------------------------------------------------------------------------
describe('Batch 3 - GSTR-2B CSV parser', () => {
  it('splitCsv handles quotes, commas, CRLF', () => {
    const text = 'a,b\r\n"x,y","z""q"\r\n';
    const rows = splitCsv(text);
    expect(rows.length).toBe(2);
    expect(rows[1]).toEqual(['x,y', 'z"q']);
  });

  it('parses a valid CSV with canonical headers', () => {
    const csv = [
      'GSTIN,Supplier Name,Invoice No,Invoice Date,Taxable Value,IGST,CGST,SGST,Cess,ITC Available',
      '29SUP001Z9,Supplier One,INV-001,2026-03-05,1000,180,0,0,0,Yes',
      '29SUP001Z9,Supplier One,INV-002,2026-03-10,500,90,0,0,0,Yes',
    ].join('\r\n');
    const r = parseGstr2bCsv({ csvText: csv, expectedGstin: '27ABCDE1234F1Z5', filingPeriod: '032026' });
    expect(r.records.length).toBe(2);
    expect(r.records[0].taxableValuePaise).toBe(100000);
    expect(r.records[0].igstPaise).toBe(18000);
  });

  it('empty CSV -> danger warning', () => {
    const r = parseGstr2bCsv({ csvText: '', expectedGstin: 'X', filingPeriod: '032026' });
    expect(r.records.length).toBe(0);
    expect(r.warnings.some((w) => w.code === 'GSTR2B_CSV_EMPTY')).toBe(true);
  });

  it('missing required columns -> danger warning', () => {
    const csv = 'GSTIN,Supplier Name\r\n29SUP001Z9,X\r\n';
    const r = parseGstr2bCsv({ csvText: csv, expectedGstin: 'X', filingPeriod: '032026' });
    expect(r.records.length).toBe(0);
    expect(r.warnings.some((w) => w.code === 'GSTR2B_CSV_MISSING_COLUMNS')).toBe(true);
  });

  it('GSTIN mismatch in row -> danger warning', () => {
    const csv = [
      'GSTIN,Invoice No,Invoice Date,Taxable Value,IGST,CGST,SGST,Cess,ITC Available',
      '29WRONG0000Z1Z5,INV-001,2026-03-05,1000,180,0,0,0,Yes',
    ].join('\r\n');
    const r = parseGstr2bCsv({ csvText: csv, expectedGstin: '27ABCDE1234F1Z5', filingPeriod: '032026' });
    expect(r.warnings.some((w) => w.code === 'GSTR2B_GSTIN_MISMATCH')).toBe(true);
  });

  it('parses amounts with rupee symbol and commas', () => {
    const csv = [
      'GSTIN,Invoice No,Invoice Date,Taxable Value,IGST,CGST,SGST,Cess,ITC Available',
      '27ABCDE1234F1Z5,INV-001,2026-03-05,"1,234.50",â‚¹"222.21",0,0,0,Yes',
    ].join('\r\n');
    const r = parseGstr2bCsv({ csvText: csv, expectedGstin: '27ABCDE1234F1Z5', filingPeriod: '032026' });
    expect(r.records.length).toBe(1);
    expect(r.records[0].taxableValuePaise).toBe(123450);
    expect(r.records[0].igstPaise).toBe(22221);
  });

  it('XLSX sheet parser mirrors CSV semantics', () => {
    const headers = ['GSTIN', 'Invoice No', 'Invoice Date', 'Taxable Value', 'IGST', 'CGST', 'SGST', 'Cess', 'ITC Available'];
    const rows = [['29SUP001Z9', 'INV-001', '2026-03-05', '1000', '180', '0', '0', '0', 'Yes']];
    const r = parseGstr2bXlsxSheet(headers, rows, '27ABCDE1234F1Z5', '032026');
    expect(r.records.length).toBe(1);
    expect(r.records[0].taxableValuePaise).toBe(100000);
  });
});

// ---------------------------------------------------------------------------
// CSV sanitization
// ---------------------------------------------------------------------------
describe('Batch 3 - CSV sanitization', () => {
  it('prefixes = + - @ with single quote', () => {
    expect(sanitizeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(sanitizeCsvCell('+1+2')).toBe("'+1+2");
    expect(sanitizeCsvCell('-10')).toBe("'-10");
    expect(sanitizeCsvCell('@cmd')).toBe("'@cmd");
  });

  it('prefixes tab and CR with single quote', () => {
    expect(sanitizeCsvCell('\tfield')).toBe("'\tfield");
    expect(sanitizeCsvCell('\rfield')).toBe("'\rfield");
  });

  it('leaves plain text untouched', () => {
    expect(sanitizeCsvCell('INV-001')).toBe('INV-001');
    expect(sanitizeCsvCell('')).toBe('');
    expect(sanitizeCsvCell('123')).toBe('123');
  });
});

// ---------------------------------------------------------------------------
// Sec 16(4) cutoff engine
// ---------------------------------------------------------------------------
describe('Batch 3 - Sec 16(4) cutoff engine', () => {
  it('standard invoice: 30-Nov of succeeding FY', () => {
    const r = computeSec16_4Cutoff({
      invoiceDate: '2026-04-15',
      fiscalYearStartIso: '2026-04-01',
      isDebitNote: false,
      isUrpRcm: false,
      isReavailment: false,
    }, '2027-10-01');
    expect(r.cutoffIso).toBe('2027-11-30');
    expect(r.timeBarred).toBe(false);
  });

  it('GSTR-9 filing date earlier than 30-Nov overrides cutoff', () => {
    const r = computeSec16_4Cutoff({
      invoiceDate: '2026-04-15',
      fiscalYearStartIso: '2026-04-01',
      isDebitNote: false,
      isUrpRcm: false,
      isReavailment: false,
      gstr9FilingDate: '2027-09-15',
    }, '2027-10-01');
    expect(r.cutoffIso).toBe('2027-09-15');
  });

  it('Debit Note anchors to its own date, not original invoice', () => {
    const r = computeSec16_4Cutoff({
      invoiceDate: '2025-04-10',
      fiscalYearStartIso: '2025-04-01',
      isDebitNote: true,
      debitNoteDate: '2026-05-20',
      isUrpRcm: false,
      isReavailment: false,
    }, '2027-12-01');
    // DN dated 2026-05-20 -> FY 2026-27 -> cutoff 2027-11-30, so NOT time-barred
    expect(r.anchorDateIso).toBe('2026-05-20');
    expect(r.timeBarred).toBe(false);
    expect(r.warnings.some((w) => w.code === 'SEC_16_4_DN_ANCHOR')).toBe(true);
  });

  it('URP-RCM anchors to self_invoice_date', () => {
    const r = computeSec16_4Cutoff({
      invoiceDate: '2026-01-10',
      fiscalYearStartIso: '2026-04-01',
      isDebitNote: false,
      isUrpRcm: true,
      selfInvoiceDate: '2026-02-05',
      isReavailment: false,
    }, '2027-12-01');
    expect(r.anchorDateIso).toBe('2026-02-05');
  });

  it('re-availment has no Sec 16(4) bar', () => {
    const r = computeSec16_4Cutoff({
      invoiceDate: '2020-04-01',
      fiscalYearStartIso: '2020-04-01',
      isDebitNote: false,
      isUrpRcm: false,
      isReavailment: true,
    }, '2099-01-01');
    expect(r.reavailmentExempt).toBe(true);
    expect(r.timeBarred).toBe(false);
  });

  it('time-barred detection when asOf > cutoff', () => {
    const r = computeSec16_4Cutoff({
      invoiceDate: '2026-04-15',
      fiscalYearStartIso: '2026-04-01',
      isDebitNote: false,
      isUrpRcm: false,
      isReavailment: false,
    }, '2028-01-01');
    expect(r.timeBarred).toBe(true);
    expect(r.warnings.some((w) => w.code === 'SEC_16_4_TIME_BARRED')).toBe(true);
  });

  it('IMS CN pending 1 period -> deemed accepted warning', () => {
    const r = computeSec16_4Cutoff({
      invoiceDate: '2026-04-15',
      fiscalYearStartIso: '2026-04-01',
      isDebitNote: false,
      isUrpRcm: false,
      isReavailment: false,
      isCreditNote: true,
      cnPendingPeriods: 1,
    }, '2027-10-01');
    expect(r.warnings.some((w) => w.code === 'IMS_CN_PENDING')).toBe(true);
  });

  it('URP-RCM 30-day self-invoice within limit', () => {
    const r = isUrpRcmSelfInvoiceWithin30Days('2026-04-01', '2026-04-25');
    expect(r.ok).toBe(true);
    expect(r.warning).toBeNull();
  });

  it('URP-RCM self-invoice past 30 days -> warning', () => {
    const r = isUrpRcmSelfInvoiceWithin30Days('2026-04-01', '2026-05-15');
    expect(r.ok).toBe(false);
    expect(r.warning?.code).toBe('URP_RCM_SELF_INVOICE_LATE');
  });

  it('gstr2bGenerationDate returns 14th of next month', () => {
    expect(gstr2bGenerationDate('032026')).toBe('2026-04-14');
    expect(gstr2bGenerationDate('122025')).toBe('2026-01-14');
  });
});

// ---------------------------------------------------------------------------
// 3-pass matcher
// ---------------------------------------------------------------------------
describe('Batch 3 - GSTR-2B matcher', () => {
  const mkTwoB = (over: Partial<ParsedGstr2bRecord> = {}): ParsedGstr2bRecord => ({
    gstin: '29SUP001Z9',
    supplierName: 'Supplier One',
    invoiceNo: 'INV-001',
    invoiceDate: '2026-03-05',
    invoiceType: 'R',
    invoiceValuePaise: 118050,
    taxableValuePaise: 100000,
    igstPaise: 18000,
    cgstPaise: 0,
    sgstPaise: 0,
    cessPaise: 0,
    filingPeriod: '032026',
    docSection: 'B2B',
    itcAvailable: true,
    ...over,
  });

  const mkBooks = (over: Partial<BooksInvoiceRecord> = {}): BooksInvoiceRecord => ({
    voucherId: 'vch_1',
    supplierGstin: '29SUP001Z9',
    invoiceNo: 'INV-001',
    invoiceDate: '2026-03-05',
    taxablePaise: 100000,
    igstPaise: 18000,
    cgstPaise: 0,
    sgstPaise: 0,
    cessPaise: 0,
    isRcm: false,
    isCancelled: false,
    ...over,
  });

  it('exact match', () => {
    const r = matchGstr2bToBooks({
      twoBRecords: [mkTwoB()],
      booksRecords: [mkBooks()],
      filingPeriod: '032026',
    });
    expect(r.summary.matchedCount).toBe(1);
    expect(r.rows[0].matchBucket).toBe('matched');
  });

  it('mismatch when taxable within tolerance but not exact', () => {
    const r = matchGstr2bToBooks({
      twoBRecords: [mkTwoB({ taxableValuePaise: 100000 })],
      booksRecords: [mkBooks({ taxablePaise: 100050 })],
      filingPeriod: '032026',
      mismatchTolerancePaise: 100,
    });
    expect(r.summary.mismatchCount).toBe(1);
  });

  it('probable when date drifts within 15 days', () => {
    const r = matchGstr2bToBooks({
      twoBRecords: [mkTwoB({ invoiceDate: '2026-03-15' })],
      booksRecords: [mkBooks({ invoiceDate: '2026-03-05' })],
      filingPeriod: '032026',
    });
    expect(r.summary.probableCount).toBe(1);
    expect(r.warnings.some((w) => w.code === 'PROBABLE_MATCH')).toBe(true);
  });

  it('in_books_only when 2B has no matching invoice', () => {
    const r = matchGstr2bToBooks({
      twoBRecords: [],
      booksRecords: [mkBooks()],
      filingPeriod: '032026',
    });
    expect(r.summary.inBooksOnlyCount).toBe(1);
  });

  it('in_2b_only when books have no matching invoice', () => {
    const r = matchGstr2bToBooks({
      twoBRecords: [mkTwoB()],
      booksRecords: [],
      filingPeriod: '032026',
    });
    expect(r.summary.in2bOnlyCount).toBe(1);
    expect(r.summary.itcAtRiskPaise).toBe(18000);
  });

  it('RCM purchase bypasses 2B (not in_books_only)', () => {
    const r = matchGstr2bToBooks({
      twoBRecords: [],
      booksRecords: [mkBooks({ isRcm: true })],
      filingPeriod: '032026',
    });
    expect(r.summary.inBooksOnlyCount).toBe(0);
  });

  it('cancelled voucher is skipped', () => {
    const r = matchGstr2bToBooks({
      twoBRecords: [],
      booksRecords: [mkBooks({ isCancelled: true })],
      filingPeriod: '032026',
    });
    expect(r.rows.length).toBe(0);
  });

  it('merge-preserving: existing actionTaken survives re-match', () => {
    const existing: MatchedRow = {
      filingPeriod: '032026',
      docSection: 'B2B',
      supplierGstin: '29SUP001Z9',
      normalizedInvoiceNo: 'INV001',
      invoiceDate: '2026-03-05',
      twoB: mkTwoB(),
      books: mkBooks(),
      matchBucket: 'matched',
      actionTaken: 'accept',
      cnPendingPeriods: 0,
      declaredReversalPaise: 0,
      taxableDeltaPaise: 0,
      daysDelta: 0,
      warnings: [],
    };
    const r = matchGstr2bToBooks({
      twoBRecords: [mkTwoB()],
      booksRecords: [mkBooks()],
      filingPeriod: '032026',
      existingRows: [existing],
    });
    expect(r.rows[0].actionTaken).toBe('accept');
  });

  it('IMS CN pending count advances and warns at 1 period', () => {
    const row: MatchedRow = {
      filingPeriod: '032026',
      docSection: 'CDNR',
      supplierGstin: '29SUP001Z9',
      normalizedInvoiceNo: 'CN001',
      invoiceDate: '2026-03-20',
      twoB: mkTwoB({ invoiceType: 'CR', invoiceNo: 'CN-001' }),
      books: null,
      matchBucket: 'matched',
      actionTaken: null,
      cnPendingPeriods: 0,
      declaredReversalPaise: 0,
      taxableDeltaPaise: 0,
      daysDelta: 0,
      warnings: [],
    };
    const next = advanceImsCnPending(row);
    expect(next.cnPendingPeriods).toBe(1);
    expect(next.warnings.some((w) => w.code === 'IMS_CN_DEEMED_ACCEPTED')).toBe(true);
  });

  it('advanceImsCnPending does NOT increment non-CN rows', () => {
    const row: MatchedRow = {
      filingPeriod: '032026',
      docSection: 'B2B',
      supplierGstin: '29SUP001Z9',
      normalizedInvoiceNo: 'INV001',
      invoiceDate: '2026-03-05',
      twoB: mkTwoB({ invoiceType: 'R' }),
      books: null,
      matchBucket: 'matched',
      actionTaken: null,
      cnPendingPeriods: 0,
      declaredReversalPaise: 0,
      taxableDeltaPaise: 0,
      daysDelta: 0,
      warnings: [],
    };
    const next = advanceImsCnPending(row);
    expect(next.cnPendingPeriods).toBe(0);
  });
});
