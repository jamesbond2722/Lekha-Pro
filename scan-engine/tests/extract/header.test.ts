import { describe, expect, test } from 'vitest';
import { extractDueDate, extractInvoiceDate, extractInvoiceNo, extractIrn, extractPlaceOfSupply, extractReverseCharge } from '../../src/extract/header.ts';
import { G1, hint, input } from './mini.ts';

describe('invoice number', () => {
  test('D9 keeps slashes, dashes and leading zeros exactly', () => {
    for (const no of ['INV/24-25/0456', 'A-0012', '00123', 'GT/5218']) {
      const r = extractInvoiceNo(input([[40, 40, 'Invoice No : ' + no]]));
      expect(r.field.value).toBe(no); expect(r.field.status).toBe('ok');
    }
  });
  test('D9 label with and without colon, and "Inv #:" glued', () => {
    expect(extractInvoiceNo(input([[40, 40, 'Invoice No 5521']])).field.value).toBe('5521');
    expect(extractInvoiceNo(input([[40, 40, 'Inv#:AB77']])).field.value).toBe('AB77');
    expect(extractInvoiceNo(input([[40, 40, 'Bill No.: 88/B']])).field.value).toBe('88/B');
    expect(extractInvoiceNo(input([[40, 40, 'Tax Invoice No. : T-9']])).field.value).toBe('T-9');
  });
  test('label and value far apart on the same line', () => {
    expect(extractInvoiceNo(input([[40, 40, 'Invoice No :'], [420, 40, 'X-4411']])).field.value).toBe('X-4411');
  });
  test('value on the next line, under the label', () => {
    const r = extractInvoiceNo(input([[40, 40, 'Invoice No'], [200, 40, 'Dated'], [40, 56, 'SR-001'], [200, 56, '12-10-2026']]));
    expect(r.field.value).toBe('SR-001');
    expect(r.field.status).toBe('ok');
  });
  test('label split over two lines', () => {
    const r = extractInvoiceNo(input([[40, 40, 'Invoice'], [40, 54, 'No : RR-12']]));
    expect(r.field.value).toBe('RR-12');
  });
  test('D11 PO, challan, e-way bill, vehicle, LR, ack numbers are never the invoice number', () => {
    const rows = [[40, 20, 'PO No : 7788'], [40, 40, 'Challan No : 9911'], [40, 60, 'E-Way Bill No : 331122334455'], [40, 80, 'Vehicle No : KA01AB1234'], [40, 100, 'LR No : 5566'], [40, 120, 'Ack No : 1122']] as [number, number, string][];
    expect(extractInvoiceNo(input(rows)).field.status).toBe('missing');
    const r = extractInvoiceNo(input([...rows, [40, 140, 'Invoice No : B-12']]));
    expect(r.field.value).toBe('B-12');
  });
  test('D11 PO number printed ABOVE the invoice number', () => {
    expect(extractInvoiceNo(input([[40, 40, 'Order No : 4500012345'], [40, 56, 'Invoice No : 1042']])).field.value).toBe('1042');
  });
  test('"Original for Recipient" next to the number is not part of it', () => {
    const r = extractInvoiceNo(input([[40, 40, 'Invoice No : 0456'], [300, 40, 'Original for Recipient']]));
    expect(r.field.value).toBe('0456');
    expect(extractInvoiceNo(input([[40, 40, 'Invoice No : 0456 Original for Recipient']])).field.value).toBe('0456');
  });
  test('a date or a GSTIN is not an invoice number', () => {
    expect(extractInvoiceNo(input([[40, 40, 'Invoice No : 12-10-2026']])).field.value).toBeNull();
    expect(extractInvoiceNo(input([[40, 40, 'Invoice No : ' + G1]])).field.value).toBeNull();
  });
  test('two different numbers with equal label strength: conflict, null, both kept', () => {
    const r = extractInvoiceNo(input([[40, 40, 'Invoice No : 101'], [40, 60, 'Bill No : 202']]));
    expect(r.field.status).toBe('conflict'); expect(r.field.value).toBeNull();
    expect(r.field.alternatives?.map((a) => a.value).sort()).toEqual(['101', '202']);
    expect(r.issues[0]?.severity).toBe('block');
  });
  test('the same number printed twice is not a conflict', () => {
    const r = extractInvoiceNo(input([[40, 40, 'Invoice No : 101'], [40, 60, 'Bill No : 101']]));
    expect(r.field.value).toBe('101'); expect(r.field.status).toBe('ok');
  });
  test('no number gives missing and a block issue; empty page too', () => {
    expect(extractInvoiceNo(input([[40, 40, 'Hello world']])).issues[0]?.code).toBe('INVOICE_NO_MISSING');
    expect(extractInvoiceNo(input([])).field.status).toBe('missing');
  });
  test('a number without any digit is low', () => {
    expect(extractInvoiceNo(input([[40, 40, 'Invoice No : ABC']])).field.status).toBe('low');
  });
  test('Devanagari label then English label', () => {
    expect(extractInvoiceNo(input([[40, 40, 'चालान सं. / Inv # : INV39480']])).field.value).toBe('INV39480');
  });
});

describe('dates', () => {
  test('D10 invoice date with FY hint, position and raw kept', () => {
    const r = extractInvoiceDate(input([[40, 40, 'Invoice Date : 20th August 2026']]), hint);
    expect(r.field.value).toBe('2026-08-20'); expect(r.field.where).toBeDefined(); expect(r.field.raw).toContain('August');
  });
  test('two dates: invoice date and due date stay apart', () => {
    const rows: [number, number, string][] = [[40, 40, 'Invoice Date : 10-10-2026'], [40, 56, 'Due Date : 09-11-2026']];
    expect(extractInvoiceDate(input(rows), hint).field.value).toBe('2026-10-10');
    expect(extractDueDate(input(rows), hint).field.value).toBe('2026-11-09');
  });
  test('D10 PO date, e-way date and ack date are never the invoice date', () => {
    const rows: [number, number, string][] = [[40, 20, 'PO Date : 01-09-2026'], [40, 36, 'E-Way Bill Date : 02-09-2026'], [40, 52, 'Ack Date : 03-09-2026'], [40, 68, 'Challan Date : 04-09-2026']];
    expect(extractInvoiceDate(input(rows), hint).field.status).toBe('missing');
  });
  test('bare "Date" printed right after a PO number is the PO date', () => {
    const rows: [number, number, string][] = [[40, 20, 'PO No : 4411 Date : 01-09-2026'], [40, 40, 'Invoice No : 9 Dated : 12-10-2026']];
    expect(extractInvoiceDate(input(rows), hint).field.value).toBe('2026-10-12');
  });
  test('F12 date after today is low with a warning', () => {
    const r = extractInvoiceDate(input([[40, 40, 'Date : 15-12-2026']]), hint);
    expect(r.field.status).toBe('low'); expect(r.issues.some((i) => i.code === 'INVOICE_DATE_FUTURE')).toBe(true);
  });
  test('F12 date before the financial year is low with a warning', () => {
    const r = extractInvoiceDate(input([[40, 40, 'Date : 15-02-2026']]), hint);
    expect(r.field.status).toBe('low'); expect(r.issues.some((i) => i.code === 'INVOICE_DATE_BEFORE_FY')).toBe(true);
  });
  test('ambiguous day and month is never silent', () => {
    const r = extractInvoiceDate(input([[40, 40, 'Date : 04-05-2026']]), hint);
    expect(r.field.status).toBe('low'); expect(r.field.alternatives!.length).toBe(2);
  });
  test('junk after the date is ignored; garbage is missing', () => {
    expect(extractInvoiceDate(input([[40, 40, 'Date : 22-09-2026 Original']]), hint).field.value).toBe('2026-09-22');
    expect(extractInvoiceDate(input([[40, 40, 'Date : soon']]), hint).field.status).toBe('missing');
  });
  test('two different invoice dates of equal strength are a conflict', () => {
    const r = extractInvoiceDate(input([[40, 40, 'Invoice Date : 10-10-2026'], [40, 60, 'Bill Date : 11-10-2026']]), hint);
    expect(r.field.status).toBe('conflict'); expect(r.field.value).toBeNull();
  });
  test('no due date is not an issue', () => {
    expect(extractDueDate(input([[40, 40, 'Date : 10-10-2026']]), hint).issues).toEqual([]);
  });
});

describe('place of supply, reverse charge, IRN', () => {
  test('B6 place of supply from name, code, both, and a clash', () => {
    expect(extractPlaceOfSupply(input([[40, 40, 'Place of Supply : Telangana (36)']])).field.value).toBe('36');
    expect(extractPlaceOfSupply(input([[40, 40, 'Place of Supply : 27-Maharashtra']])).field.value).toBe('27');
    expect(extractPlaceOfSupply(input([[40, 40, 'POS : Tamil Nadu']])).field.value).toBe('33');
    expect(extractPlaceOfSupply(input([[40, 40, 'Place of Supply : Andhra Pradesh']])).field.value).toBe('37');
    const c = extractPlaceOfSupply(input([[40, 40, 'Place of Supply : Kerala (36)']]));
    expect(c.field.status).toBe('conflict'); expect(c.field.value).toBeNull();
    expect(extractPlaceOfSupply(input([[40, 40, 'Place of Supply : Mars']])).field.status).toBe('low');
    expect(extractPlaceOfSupply(input([[40, 40, 'nothing']])).field.status).toBe('missing');
  });
  test('reverse charge Yes / No / Y / N / tick boxes / unclear', () => {
    const f = (t: string) => extractReverseCharge(input([[40, 40, t]])).field;
    expect(f('Reverse Charge : No').value).toBe(false);
    expect(f('Tax Payable on Reverse Charge : Yes').value).toBe(true);
    expect(f('RCM : Y').value).toBe(true);
    expect(f('RCM: N').value).toBe(false);
    expect(f('Reverse Charge : [X] Yes [ ] No').value).toBe(true);
    expect(f('Reverse Charge : ☐ Yes ☑ No').value).toBe(false);
    expect(f('Reverse Charge : ☐ Yes ☐ No').status).toBe('low');
    expect(f('Reverse Charge : maybe').value).toBeNull();
    expect(f('nothing').status).toBe('missing');
  });
  test('IRN: 64 hex, with spaces, wrapped, too short, unlabelled', () => {
    const irn = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';
    expect(irn.length).toBe(64);
    expect(extractIrn(input([[40, 40, 'IRN : ' + irn]])).field.value).toBe(irn);
    expect(extractIrn(input([[40, 40, 'IRN : ' + irn.slice(0, 32) + ' ' + irn.slice(32)]])).field.value).toBe(irn);
    expect(extractIrn(input([[40, 40, 'IRN :'], [40, 54, irn.slice(0, 40)], [40, 68, irn.slice(40)]])).field.value).toBe(irn);
    const bad = extractIrn(input([[40, 40, 'IRN : ' + irn.slice(0, 60)]]));
    expect(bad.field.value).toBeNull(); expect(bad.field.status).toBe('low');
    const un = extractIrn(input([[40, 40, irn]]));
    expect(un.field.value).toBe(irn); expect(un.field.status).toBe('low');
    expect(extractIrn(input([[40, 40, 'IRN : hello']])).field.value).toBeNull();
  });
});
