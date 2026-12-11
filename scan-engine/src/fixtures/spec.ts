// src/fixtures/spec.ts
// BillSpec = the structured TRUTH of a fake bill. computeBill() works out every amount with integer maths.
//
// ROUNDING RULE (used everywhere, stated once here):
//   * Every division rounds HALF AWAY FROM ZERO using integers only (divHalfUp).
//   * Line gross = qtyMilli x ratePaise / 1000.  Line discount = gross x discountBp / 10000.  taxable = gross - discount.
//   * Tax is rounded PER LINE.  intra: cgst = sgst = taxable x rateBp / 20000.  inter: igst = taxable x rateBp / 10000.
//   * Cess = taxable x cessBp / 10000.  Line amount = taxable + cgst + sgst + igst + cess.
//   * Prices INCLUDING tax (priceIncludesTax): the printed rate already holds the tax. tax = gross x rate / (10000 + rate),
//     split equally (an odd paisa stays in the taxable value), so line amount = gross exactly. Cess is not allowed here.
//   * A charge with a gstRateBp is taxed like a line (same rule). A charge without one is added to the total as is.
//   * Totals are sums of the rounded parts. grandTotal = sum; with roundOff on it is moved to the nearest whole rupee (50 paise goes up).
import type { Bp, DocKind, IsoDate, Paise, QtyMilli, TaxMode, ChargeLine } from '../core/types.ts';
import { paiseToWords } from '../core/numberWords.ts';
import { gstinCheckChar } from '../gst/gstin.ts';
import { Rng } from './random.ts';

export interface SpecParty {
  name: string; gstin: string | null; pan: string | null;
  stateCode: string | null; stateName: string | null; address: string[];
}
export interface SpecLine {
  description: string; hsn: string | null; qtyMilli: QtyMilli; unit: string | null; ratePaise: Paise;
  discountBp?: Bp; gstRateBp: Bp; cessBp?: Bp; batch?: string; expiry?: string; mrpPaise?: Paise;
}
export interface SpecCharge { kind: ChargeLine['kind']; label: string; amountPaise: Paise; gstRateBp?: Bp; hsn?: string }
export interface BillSpec {
  kind: DocKind; supplier: SpecParty; buyer: SpecParty | null; shipTo?: SpecParty | null;
  invoiceNo: string; invoiceDate: IsoDate;
  placeOfSupplyStateCode: string | null; placeOfSupplyState: string | null;
  reverseCharge: boolean; taxMode: TaxMode; priceIncludesTax: boolean; roundOff: boolean;
  lines: SpecLine[]; charges: SpecCharge[];
}

export interface TruthLine {
  lineNo: number; description: string; hsn: string | null; qtyMilli: QtyMilli; unit: string | null; ratePaise: Paise;
  discountBp: Bp; discountPaise: Paise; taxableValuePaise: Paise; gstRateBp: Bp;
  cgstPaise: Paise; sgstPaise: Paise; igstPaise: Paise; cessPaise: Paise; amountPaise: Paise;
  batch?: string; expiry?: string; mrpPaise?: Paise;
}
export interface TruthCharge extends ChargeLine { hsn?: string; taxablePaise: Paise; cgstPaise: Paise; sgstPaise: Paise; igstPaise: Paise }
export interface TruthTotals {
  taxableTotal: Paise; cgst: Paise; sgst: Paise; igst: Paise; cess: Paise;
  roundOff: Paise; grandTotal: Paise; grandTotalWords: string;
}
export interface HsnRow { hsn: string; gstRateBp: Bp; taxablePaise: Paise; cgstPaise: Paise; sgstPaise: Paise; igstPaise: Paise; taxPaise: Paise }
export interface BillTruth {
  kind: DocKind; direction: 'purchase';
  supplier: SpecParty; buyer: SpecParty | null; shipTo: SpecParty | null;
  invoiceNo: string; invoiceDate: IsoDate; placeOfSupplyStateCode: string | null; placeOfSupplyState: string | null;
  reverseCharge: boolean; taxMode: TaxMode; priceIncludesTax: boolean; roundOffOn: boolean;
  lines: TruthLine[]; charges: TruthCharge[]; hsnSummary: HsnRow[]; totals: TruthTotals;
}

// ---------- integer helpers ----------
function safe(n: number): number {
  if (!Number.isSafeInteger(n)) throw new RangeError('fixture arithmetic left the safe integer range');
  return n;
}
/** n / d rounded half away from zero. d must be a positive integer. */
export function divHalfUp(n: number, d: number): number {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || d <= 0) throw new RangeError('divHalfUp: bad arguments');
  const a = n < 0 ? -n : n;
  const r = a % d;
  const q = (a - r) / d;
  const res = r * 2 >= d ? q + 1 : q;
  return n < 0 && res !== 0 ? -res : res;   // never returns -0
}
function divTrunc(n: number, d: number): number {
  const a = n < 0 ? -n : n;
  const q = (a - (a % d)) / d;
  return n < 0 && q !== 0 ? -q : q;
}
const mul = (a: number, b: number): number => safe(a * b);

interface TaxParts { taxable: Paise; cgst: Paise; sgst: Paise; igst: Paise; cess: Paise }
/** Tax on an amount that is entered WITHOUT tax. */
function taxExclusive(taxable: Paise, rateBp: Bp, cessBp: Bp, mode: TaxMode): TaxParts {
  const on = mode === 'intra' || mode === 'inter';
  const cgst = mode === 'intra' ? divHalfUp(mul(taxable, rateBp), 20000) : 0;
  const igst = mode === 'inter' ? divHalfUp(mul(taxable, rateBp), 10000) : 0;
  return { taxable, cgst, sgst: cgst, igst, cess: on ? divHalfUp(mul(taxable, cessBp), 10000) : 0 };
}
/** Tax hidden inside a gross amount. */
function taxInclusive(gross: Paise, rateBp: Bp, mode: TaxMode): TaxParts {
  if (mode !== 'intra' && mode !== 'inter') return { taxable: gross, cgst: 0, sgst: 0, igst: 0, cess: 0 };
  const tax = divHalfUp(mul(gross, rateBp), 10000 + rateBp);
  if (mode === 'inter') return { taxable: gross - tax, cgst: 0, sgst: 0, igst: tax, cess: 0 };
  const half = divTrunc(tax, 2);
  return { taxable: gross - 2 * half, cgst: half, sgst: half, igst: 0, cess: 0 };
}

function checkSpec(s: BillSpec): void {
  if (s.priceIncludesTax && s.lines.some((l) => (l.cessBp ?? 0) !== 0)) throw new RangeError('cess with tax-inclusive prices is not supported');
  for (const l of s.lines) {
    for (const v of [l.qtyMilli, l.ratePaise, l.gstRateBp, l.discountBp ?? 0, l.cessBp ?? 0]) {
      if (!Number.isSafeInteger(v)) throw new RangeError('spec holds a non-integer value');
    }
  }
  for (const c of s.charges) if (!Number.isSafeInteger(c.amountPaise)) throw new RangeError('charge is not an integer');
}

export function computeBill(spec: BillSpec): BillTruth {
  checkSpec(spec);
  const mode = spec.taxMode;
  const lines: TruthLine[] = spec.lines.map((l, i) => {
    const gross = divHalfUp(mul(l.qtyMilli, l.ratePaise), 1000);
    const discountBp = l.discountBp ?? 0;
    const discountPaise = divHalfUp(mul(gross, discountBp), 10000);
    const net = gross - discountPaise;
    const t = spec.priceIncludesTax ? taxInclusive(net, l.gstRateBp, mode) : taxExclusive(net, l.gstRateBp, l.cessBp ?? 0, mode);
    const out: TruthLine = {
      lineNo: i + 1, description: l.description, hsn: l.hsn, qtyMilli: l.qtyMilli, unit: l.unit, ratePaise: l.ratePaise,
      discountBp, discountPaise, taxableValuePaise: t.taxable, gstRateBp: mode === 'none' ? 0 : l.gstRateBp,
      cgstPaise: t.cgst, sgstPaise: t.sgst, igstPaise: t.igst, cessPaise: t.cess,
      amountPaise: t.taxable + t.cgst + t.sgst + t.igst + t.cess,
    };
    if (l.batch !== undefined) out.batch = l.batch;
    if (l.expiry !== undefined) out.expiry = l.expiry;
    if (l.mrpPaise !== undefined) out.mrpPaise = l.mrpPaise;
    return out;
  });
  const charges: TruthCharge[] = spec.charges.map((c) => {
    const taxed = mode !== 'none' && (c.gstRateBp ?? 0) > 0;
    const t = taxed ? taxExclusive(c.amountPaise, c.gstRateBp as Bp, 0, mode) : { taxable: 0, cgst: 0, sgst: 0, igst: 0, cess: 0 };
    const out: TruthCharge = { kind: c.kind, label: c.label, amountPaise: c.amountPaise, taxablePaise: t.taxable, cgstPaise: t.cgst, sgstPaise: t.sgst, igstPaise: t.igst };
    if (taxed) out.gstRateBp = c.gstRateBp as Bp;
    if (c.hsn !== undefined) out.hsn = c.hsn;
    return out;
  });
  const sum = (xs: number[]): number => xs.reduce((a, b) => safe(a + b), 0);
  const taxableTotal = sum(lines.map((l) => l.taxableValuePaise)) + sum(charges.map((c) => c.taxablePaise));
  const cgst = sum(lines.map((l) => l.cgstPaise)) + sum(charges.map((c) => c.cgstPaise));
  const sgst = sum(lines.map((l) => l.sgstPaise)) + sum(charges.map((c) => c.sgstPaise));
  const igst = sum(lines.map((l) => l.igstPaise)) + sum(charges.map((c) => c.igstPaise));
  const cess = sum(lines.map((l) => l.cessPaise));
  const untaxedCharges = sum(charges.filter((c) => c.taxablePaise === 0).map((c) => c.amountPaise));
  const before = taxableTotal + cgst + sgst + igst + cess + untaxedCharges;
  const rounded = spec.roundOff ? mul(divHalfUp(before, 100), 100) : before;
  const grandTotal = rounded;
  const words = grandTotal >= 0 && grandTotal < 100000000000 ? paiseToWords(grandTotal) : '';
  return {
    kind: spec.kind, direction: 'purchase', supplier: spec.supplier, buyer: spec.buyer, shipTo: spec.shipTo ?? null,
    invoiceNo: spec.invoiceNo, invoiceDate: spec.invoiceDate,
    placeOfSupplyStateCode: spec.placeOfSupplyStateCode, placeOfSupplyState: spec.placeOfSupplyState,
    reverseCharge: spec.reverseCharge, taxMode: mode, priceIncludesTax: spec.priceIncludesTax, roundOffOn: spec.roundOff,
    lines, charges, hsnSummary: buildHsnSummary(lines, charges),
    totals: { taxableTotal, cgst, sgst, igst, cess, roundOff: rounded - before, grandTotal, grandTotalWords: words },
  };
}

/** HSN summary: goods lines plus taxed charges (a charge with no hsn is listed under '-'). Order = first appearance. */
function buildHsnSummary(lines: TruthLine[], charges: TruthCharge[]): HsnRow[] {
  const rows: HsnRow[] = [];
  const add = (hsn: string, rate: Bp, taxable: Paise, cgst: Paise, sgst: Paise, igst: Paise): void => {
    let r = rows.find((x) => x.hsn === hsn && x.gstRateBp === rate);
    if (!r) { r = { hsn, gstRateBp: rate, taxablePaise: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, taxPaise: 0 }; rows.push(r); }
    r.taxablePaise += taxable; r.cgstPaise += cgst; r.sgstPaise += sgst; r.igstPaise += igst; r.taxPaise += cgst + sgst + igst;
  };
  for (const l of lines) add(l.hsn ?? '-', l.gstRateBp, l.taxableValuePaise, l.cgstPaise, l.sgstPaise, l.igstPaise);
  for (const c of charges) if (c.gstRateBp) add(c.hsn ?? '-', c.gstRateBp, c.taxablePaise, c.cgstPaise, c.sgstPaise, c.igstPaise);
  return rows;
}

// ---------- fake GSTIN with a REAL check character ----------
const PAN_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const ENTITY_LETTERS = 'CFHAT';
/** Builds a self-made GSTIN: state code + fake PAN + entity digit + 'Z' + check character from src/gst/gstin.ts. */
export function makeValidGstin(stateCode: string, seed: number): string {
  if (!/^[0-9]{2}$/.test(stateCode)) throw new RangeError('stateCode must be two digits');
  const r = new Rng((seed ^ 0x51ED270B) >>> 0);
  const L = (): string => PAN_LETTERS[r.int(0, PAN_LETTERS.length - 1)] as string;
  const D = (): string => String(r.int(0, 9));
  const pan = L() + L() + L() + (ENTITY_LETTERS[r.int(0, ENTITY_LETTERS.length - 1)] as string) + L() + D() + D() + D() + D() + L();
  const first14 = stateCode + pan + String(r.int(1, 9)) + 'Z';
  return first14 + gstinCheckChar(first14);
}
