// src/fixtures/specialA.ts
// Coverage group A (document kind): bill of supply, credit and debit notes, documents to refuse, extra pages, several invoices, own sales invoice.
import type { DocKind, OcrDocument, OcrPage } from '../core/types.ts';
import { buildBill } from './fromSpec.ts';
import { fixtureCompany } from './generator.ts';
import { fmtMoney } from './format.ts';
import { PageBuilder } from './render.ts';
import { Rng } from './random.ts';
import { blankPage, concatDocs, textPage, withPages } from './docOps.ts';
import { fromBill, retarget, rngFor, withCompany, NO_INVOICE } from './specialCommon.ts';
import type { SpecialBuild } from './golden/types.ts';

export function billOfSupply(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { wishes: { kind: 'bill_of_supply', taxMode: 'none' } });
  return fromBill(g, 'A2 bill of supply, no tax shown', ['A2'], { flags: ['no_tax'], note: 'No tax lines. The engine must not invent tax.' });
}
export function creditNote(seed: number): SpecialBuild {
  const g = buildBill('T1', seed, { wishes: { kind: 'credit_note', taxMode: 'intra' } });
  return fromBill(g, 'A3 credit note received', ['A3'], { flags: ['credit_note'], note: 'Becomes a purchase return (Debit Note voucher). Amounts stay positive.' });
}
export function debitNote(seed: number): SpecialBuild {
  const g = buildBill('T2', seed, { wishes: { kind: 'debit_note', taxMode: 'inter' } });
  return fromBill(g, 'A4 debit note received', ['A4'], { flags: ['debit_note_review'], outcome: 'needs_attention', note: 'Extra purchase cost. Must be flagged for review.' });
}

const REFUSE_TITLE: Partial<Record<DocKind, string>> = { proforma: 'A5 proforma invoice', quotation: 'A5 quotation', purchase_order: 'A5 purchase order', delivery_challan: 'A5 delivery challan' };
/** A5: a document that looks like a bill but is not one. The engine must refuse it and say why. */
export function refusedDocument(kind: 'proforma' | 'quotation' | 'purchase_order' | 'delivery_challan', seed: number): SpecialBuild {
  const g = buildBill(kind === 'proforma' ? 'T1' : kind === 'quotation' ? 'T2' : kind === 'purchase_order' ? 'T5' : 'T3', seed, { wishes: { kind } });
  return {
    doc: g.doc, truth: { ...NO_INVOICE, ignoredPages: [], refusedKind: kind }, company: fixtureCompany(g.truth),
    tags: ['A5', 'F1'], title: REFUSE_TITLE[kind] as string, flags: ['refuse_' + kind], notPrinted: [], outcome: 'refuse', acceptable: ['refuse', 'blocked'],
    note: 'No purchase entry may be made. The engine must show why.',
  };
}

/** A7: one page of a bank statement (dates, narration, withdrawal, deposit, balance). */
export function bankStatement(seed: number): SpecialBuild {
  const rng = rngFor(seed, 'bankStatement'), pb = new PageBuilder(595, 842, rng);
  pb.text(40, 40, 'EXAMPLE BANK LIMITED', { size: 14 }); pb.text(40, 62, 'STATEMENT OF ACCOUNT', { size: 11 });
  pb.text(40, 80, `Account No: ${rng.int(10000000, 99999999)}${rng.int(1000, 9999)}   IFSC: EXMP0001234`, { size: 9 });
  pb.text(40, 94, 'Statement period: 01-04-2026 to 30-06-2026', { size: 9 });
  const xs = { date: 40, narr: 110, ref: 330, wd: 440, dep: 510, bal: 565 };
  let y = 124;
  pb.text(xs.date, y, 'Date', { size: 9 }); pb.text(xs.narr, y, 'Narration', { size: 9 }); pb.text(xs.ref, y, 'Chq/Ref No', { size: 9 });
  pb.text(xs.wd, y, 'Withdrawal', { size: 9, align: 'right' }); pb.text(xs.dep, y, 'Deposit', { size: 9, align: 'right' }); pb.text(xs.bal, y, 'Balance', { size: 9, align: 'right' });
  y += 16;
  let bal = rng.int(100000, 900000) * 100;
  const narr = ['UPI/Payment to supplier', 'NEFT-Receipt from customer', 'Cash deposit', 'ATM withdrawal', 'Cheque clearing', 'Interest credit', 'GST payment'];
  for (let i = 0; i < rng.int(18, 26); i++) {
    const credit = rng.chance(0.45), amt = rng.int(500, 90000) * 100 + rng.int(0, 99);
    bal += credit ? amt : -amt;
    pb.text(xs.date, y, `${String(rng.int(1, 28)).padStart(2, '0')}-0${rng.int(4, 6)}-26`, { size: 9 });
    pb.text(xs.narr, y, rng.pick(narr), { size: 9 }); pb.text(xs.ref, y, String(rng.int(100000, 999999)), { size: 9 });
    pb.text(credit ? xs.dep : xs.wd, y, fmtMoney(amt, 'indian'), { size: 9, align: 'right' });
    pb.text(xs.bal, y, fmtMoney(bal, 'indian'), { size: 9, align: 'right' });
    y += 14;
  }
  pb.text(40, y + 10, 'Closing Balance', { size: 9 }); pb.text(xs.bal, y + 10, fmtMoney(bal, 'indian'), { size: 9, align: 'right' });
  const doc: OcrDocument = { id: `stmt-${seed}`, fileName: `statement-${seed}.pdf`, fileHash: 'fakestmt' + seed.toString(16), source: 'pdf-text', pages: [pb.toPage(0)] };
  const company = fixtureCompany(buildBill('T1', seed).truth);
  return { doc, truth: { ...NO_INVOICE, ignoredPages: [], refusedKind: 'bank_statement' }, company, tags: ['A7', 'F1'], title: 'A7 bank statement page', flags: ['bank_statement'], notPrinted: [], outcome: 'refuse', acceptable: ['refuse', 'blocked'], note: 'Route to a separate feature. Not a purchase.' };
}

// ---------- pages that are not invoices (A8) ----------
export function ewayBillPage(index: number, seed: number): OcrPage {
  const r = new Rng(seed ^ 0xE3A7), n = (k: number): string => { let s = String(r.int(1, 9)); while (s.length < k) s += String(r.int(0, 9)); return s; };
  return textPage(index, 595, 842, [
    [200, 40, 14, 'E-WAY BILL'], [40, 80, 9, `EWB No: ${n(12)}`], [300, 80, 9, 'Generated Date: 05/11/2026'], [40, 98, 9, 'Part-A'],
    [40, 116, 9, `GSTIN of Supplier: 29ABCDE1234F1Z5`], [40, 130, 9, 'Place of Dispatch: Hubballi'], [40, 144, 9, 'Place of Delivery: Pune'],
    [40, 158, 9, `Document No: ${n(5)}`], [40, 172, 9, `HSN Code: ${n(4)}`], [40, 186, 9, `Value of Goods: ${n(5)}.00`], [40, 214, 9, 'Part-B'],
    [40, 232, 9, `Vehicle No: KA 25 AB ${n(4)}`], [40, 246, 9, 'Mode: Road'], [40, 260, 9, 'Valid Until: 08/11/2026'],
  ]);
}
export function termsPage(index: number): OcrPage {
  const lines: [number, number, number, string][] = [[200, 50, 13, 'TERMS AND CONDITIONS']];
  const clauses = ['Goods once sold will not be taken back or exchanged.', 'Interest at 18 percent per annum is charged on overdue bills.', 'All disputes are subject to local jurisdiction only.',
    'Our responsibility ceases when the goods leave our premises.', 'Errors and omissions excepted.', 'Payment by cheque is subject to realisation.'];
  clauses.forEach((c, i) => lines.push([40, 90 + i * 18, 9, `${i + 1}. ${c}`]));
  return textPage(index, 595, 842, lines);
}
export function coverPage(index: number): OcrPage {
  return textPage(index, 595, 842, [[40, 60, 11, 'To,'], [40, 76, 11, 'The Accounts Department'], [40, 130, 11, 'Sub: Despatch of goods against your order'],
    [40, 160, 11, 'Dear Sir, please find the invoice attached with this letter.'], [40, 190, 11, 'Thanking you,'], [40, 206, 11, 'Yours faithfully']]);
}
export function invoiceWithExtraPages(seed: number): SpecialBuild {
  const g = buildBill('T1', seed);
  const doc = concatDocs([{ ...g.doc, pages: [coverPage(0)] }, g.doc, { ...g.doc, pages: [ewayBillPage(0, seed), termsPage(1)] }], g.doc.id, g.doc.fileName);
  return fromBill(g, 'A8 cover page, invoice, e-way bill page and terms page', ['A8'], {
    doc, truth: { invoices: [g.truth], invoicePages: [[1, 1]], ignoredPages: [{ page: 0, reason: 'cover_page' }, { page: 2, reason: 'eway_bill' }, { page: 3, reason: 'terms_page' }], refusedKind: null },
    flags: ['ignored_pages'], note: 'Pages 0, 2 and 3 are not invoices. They must appear in ignoredPages.',
  });
}
export function invoiceWithBlank(seed: number): SpecialBuild {
  const g = buildBill('T2', seed), doc = withPages(g.doc, [blankPage(1)]);
  return fromBill(g, 'A8 invoice followed by a blank page', ['A8'], {
    doc, truth: { invoices: [g.truth], invoicePages: [[0, 0]], ignoredPages: [{ page: 1, reason: 'blank_page' }], refusedKind: null }, flags: ['ignored_pages'], note: 'The blank page is ignored.',
  });
}
export function blankOnly(seed: number): SpecialBuild {
  const company = fixtureCompany(buildBill('T1', seed).truth);
  const doc: OcrDocument = { id: `blank-${seed}`, fileName: 'blank.pdf', fileHash: 'fakeblank' + seed.toString(16), source: 'ocr', pages: [blankPage(0)] };
  return { doc, truth: { ...NO_INVOICE, ignoredPages: [{ page: 0, reason: 'blank_page' }], refusedKind: 'other_page' }, company, tags: ['A8'], title: 'A8 a document that is one blank page', flags: ['ignored_pages'], notPrinted: [], outcome: 'refuse', acceptable: ['refuse', 'blocked'], note: 'Nothing to read. No invoice, the page is ignored.' };
}

/** A10: two or three different invoices (same buyer) in one PDF, one page each. */
export function multiInvoice(seed: number, n: 2 | 3): SpecialBuild {
  const first = buildBill('T1', seed), buyer = first.truth.buyer;
  if (!buyer) throw new RangeError('first bill has no buyer');
  const bills = [first];
  const ids: ('T1' | 'T2' | 'T5')[] = ['T2', 'T5'];
  for (let i = 1; i < n; i++) bills.push(buildBill(ids[i - 1] as 'T2' | 'T5', seed + i * 101, { spec: (s, r) => retarget(s, buyer, r), wishes: { taxMode: first.truth.taxMode === 'none' ? 'intra' : first.truth.taxMode } }));
  const doc = concatDocs(bills.map((b) => b.doc), first.doc.id, `multi-${seed}.pdf`);
  const idx = bills.map((b, i) => [i, i] as [number, number]);
  return fromBill(first, `A10 ${n} different invoices in one PDF`, ['A10'], {
    doc, truth: { invoices: bills.map((b) => b.truth), invoicePages: idx, ignoredPages: [], refusedKind: null }, flags: ['split_invoices'],
    note: 'Must be split into separate invoices. Checked on the first bill company.',
  });
}

/** A12: the supplier on the bill is OUR company (we uploaded our own sales invoice in the purchase flow). */
export function ownSalesInvoice(seed: number): SpecialBuild {
  const g = buildBill('T1', seed);
  const s = g.truth.supplier;
  const company = withCompany(fixtureCompany(g.truth), { name: s.name, ...(s.gstin ? { gstin: s.gstin } : {}), ...(s.stateCode ? { stateCode: s.stateCode } : {}) });
  return fromBill(g, 'A12 our own sales invoice uploaded as a purchase', ['A12', 'E2'], { company, flags: ['own_company_supplier', 'direction_sale'], outcome: 'needs_attention', note: 'Supplier is our own company. Warn, do not make a purchase.' });
}
