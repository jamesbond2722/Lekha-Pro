// src/extract/index.ts : S5 entry point. One call per invoice's first page.
import type { CompanyContext, Field, Issue, IsoDate, OcrPage, Party } from '../core/types.ts';
import { segmentPage, type PageZones } from '../layout/zones.ts';
import { extractHeader, type HeaderResult } from './header.ts';
import { extractParties } from './parties.ts';
import { crossCheckQr, parseEInvoiceQr } from './qr.ts';

export * from './header.ts';
export * from './parties.ts';
export * from './qr.ts';
export { findGstin } from './partyBlock.ts';

export interface HeaderAndParties extends Omit<HeaderResult, 'issues'> { supplier: Party; buyer: Party; consignee: Party | null; issues: Issue[] }

export function extractFirstPage(page: OcrPage, company: CompanyContext, qrText?: string, zones?: PageZones): HeaderAndParties {
  const z = zones ?? segmentPage(page);
  const hint = { fyStart: company.fyStart, fyEnd: company.fyEnd, today: company.today };
  const h = extractHeader(page, z, hint);
  const p = extractParties(z, company);
  let invoiceNo: Field<string> = h.invoiceNo, invoiceDate: Field<IsoDate> = h.invoiceDate, irn = h.irn;
  const issues = [...h.issues, ...p.issues];
  if (qrText) {
    const qr = parseEInvoiceQr(qrText);
    const c = crossCheckQr(qr, { invoiceNo, invoiceDate, supplierGstin: p.supplier.gstin, buyerGstin: p.buyer.gstin, irn });
    invoiceNo = c.fields.invoiceNo ?? invoiceNo; invoiceDate = c.fields.invoiceDate ?? invoiceDate; irn = c.fields.irn ?? irn;
    if (c.fields.supplierGstin) p.supplier.gstin = c.fields.supplierGstin;
    if (c.fields.buyerGstin) p.buyer.gstin = c.fields.buyerGstin;
    issues.push(...c.issues);
  }
  return { invoiceNo, invoiceDate, dueDate: h.dueDate, placeOfSupply: h.placeOfSupply, reverseCharge: h.reverseCharge, irn, supplier: p.supplier, buyer: p.buyer, consignee: p.consignee, issues };
}
