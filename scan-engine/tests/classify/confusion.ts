// tests/classify/confusion.ts : prints the kind confusion matrix on generated bills.
// Run: node --experimental-transform-types tests/classify/confusion.ts   (rows = what the page really is, columns = what the engine said)
import { classifyPage } from '../../src/classify/kind.ts';
import { TEMPLATE_IDS } from '../../src/fixtures/templates/index.ts';
import { billPages, retitle } from './helpers.ts';

const TITLES: [string, string][] = [['tax_invoice', ''], ['proforma', 'PROFORMA INVOICE'], ['quotation', 'QUOTATION'], ['quotation', 'ESTIMATE'], ['purchase_order', 'PURCHASE ORDER'],
  ['delivery_challan', 'DELIVERY CHALLAN'], ['bill_of_supply', 'BILL OF SUPPLY'], ['credit_note', 'CREDIT NOTE'], ['debit_note', 'DEBIT NOTE'], ['eway_bill', 'E-WAY BILL']];
const m: Record<string, Record<string, number>> = {};
for (const t of TEMPLATE_IDS) for (let s = 1; s <= 25; s++) for (const [truth, title] of TITLES) {
  const p0 = billPages(t, s)[0]!;
  const got = classifyPage(title === '' ? p0 : retitle(p0, title)).kind;
  const row = (m[truth] ??= {}); row[got] = (row[got] ?? 0) + 1;
}
for (const [k, v] of Object.entries(m)) console.log(k.padEnd(18), JSON.stringify(v));
