import { generateBill, fixtureCompany } from '../../src/fixtures/generator.ts';
type TemplateId = Parameters<typeof generateBill>[0];
import { extractFirstPage } from '../../src/extract/index.ts';
import { segmentPage } from '../../src/layout/zones.ts';
import { straightenPages } from '../../src/layout/skew.ts';

export const TEMPLATES: TemplateId[] = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8'];
export interface Row { t: string; seed: number; no: boolean; date: boolean; sg: boolean; bg: boolean; wrongNotOk: boolean; detail: string }

export function sweep(seeds: number, damage?: (doc: any, seed: number) => any): Row[] {
  const rows: Row[] = [];
  for (const t of TEMPLATES) for (let s = 1; s <= seeds; s++) {
    const b = generateBill(t, s);
    const company = fixtureCompany(b.truth);
    let doc = damage ? damage(b.doc, s) : b.doc;
    const page = doc.pages[0];
    const r = extractFirstPage(page, company, undefined, segmentPage(page));
    const T = b.truth;
    const no = r.invoiceNo.value === T.invoiceNo;
    const date = r.invoiceDate.value === T.invoiceDate;
    const sg = (r.supplier.gstin.value ?? null) === (T.supplier.gstin ?? null);
    const bg = T.buyer ? (r.buyer.gstin.value ?? null) === (T.buyer.gstin ?? null) : r.buyer.gstin.value === null;
    const bad = (!no && r.invoiceNo.status === 'ok') || (!date && r.invoiceDate.status === 'ok') || (!sg && r.supplier.gstin.status === 'ok') || (!bg && r.buyer.gstin.status === 'ok');
    rows.push({ t, seed: s, no, date, sg, bg, wrongNotOk: bad, detail: `no=${r.invoiceNo.value}/${T.invoiceNo} date=${r.invoiceDate.value}/${T.invoiceDate} sg=${r.supplier.gstin.value}/${T.supplier.gstin} bg=${r.buyer.gstin.value}/${T.buyer?.gstin}` });
  }
  return rows;
}
void straightenPages;
