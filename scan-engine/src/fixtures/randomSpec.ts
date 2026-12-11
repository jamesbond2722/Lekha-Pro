// src/fixtures/randomSpec.ts
// Draws a random but valid BillSpec (all data fake) from a seeded generator.
import type { Bp, DocKind, IsoDate, TaxMode } from '../core/types.ts';
import { fromDayNumber, toDayNumber } from '../core/dates.ts';
import { BUSINESS_WORDS, CITIES, FIRST_NAMES, GENERATOR_RATES_BP, ITEMS, LEGAL_SUFFIX, Rng, STREETS } from './random.ts';
import type { CitySeed, Theme } from './random.ts';
import { divHalfUp, makeValidGstin } from './spec.ts';
import type { BillSpec, SpecCharge, SpecLine, SpecParty } from './spec.ts';

export const FIXTURE_FY_START: IsoDate = '2026-04-01';
export const FIXTURE_FY_END: IsoDate = '2027-03-31';
export const FIXTURE_TODAY: IsoDate = '2026-12-09';

export interface RandomSpecOptions {
  taxMode: TaxMode; roundOff: boolean; lineCount: number; theme: Theme;
  kind?: DocKind; withBuyer?: boolean; withShipTo?: boolean; withSupplierGstin?: boolean; priceIncludesTax?: boolean;
  allowDiscount?: boolean; withCharges?: boolean;
}

function makeParty(rng: Rng, city: CitySeed, withGstin: boolean): SpecParty {
  const name = `${rng.pick(FIRST_NAMES)} ${rng.pick(BUSINESS_WORDS)}${rng.pick(LEGAL_SUFFIX)}`;
  const gstin = withGstin ? makeValidGstin(city.stateCode, rng.int(1, 2147483647)) : null;
  return {
    name, gstin, pan: gstin ? gstin.slice(2, 12) : null, stateCode: city.stateCode, stateName: city.stateName,
    address: [`No. ${rng.int(1, 480)}, ${rng.pick(STREETS)}`, `${city.city} - ${city.pinFirst}${String(rng.int(0, 99999)).padStart(5, '0')}`],
  };
}

function invoiceNumber(rng: Rng): string {
  const n = rng.int(1, 9999);
  switch (rng.int(0, 5)) {
    case 0: return String(n);
    case 1: return `INV/26-27/${String(n).padStart(4, '0')}`;
    case 2: return `A-${String(n).padStart(4, '0')}`;
    case 3: return String(n).padStart(5, '0');
    case 4: return `${rng.pick(['GT', 'SB', 'KR'])}/${n}`;
    default: return `${rng.pick(['INV', 'BILL'])}${rng.int(10000, 99999)}`;
  }
}

const VARIANTS = ['', '', '', 'Type A', 'Type B', 'Heavy Duty', 'Standard', 'Premium'];
const LONG_TAIL = ' - ISI marked heavy duty as per approved sample';

export function makeRandomSpec(rng: Rng, o: RandomSpecOptions): BillSpec {
  const buyerCity = rng.pick(CITIES);
  let supplierCity: CitySeed;
  if (o.taxMode === 'inter') supplierCity = rng.pick(CITIES.filter((c) => c.stateCode !== buyerCity.stateCode));
  else if (o.taxMode === 'intra') supplierCity = rng.pick(CITIES.filter((c) => c.stateCode === buyerCity.stateCode));
  else supplierCity = rng.pick(CITIES);
  const withBuyer = o.withBuyer ?? true;
  const supplier = makeParty(rng, supplierCity, o.withSupplierGstin ?? true);
  const buyer = withBuyer ? makeParty(rng, buyerCity, true) : null;
  let shipTo: SpecParty | null = null;
  if (buyer && o.withShipTo) {
    const alt = makeParty(rng, rng.pick(CITIES.filter((c) => c.stateCode === buyerCity.stateCode)), true);
    shipTo = rng.chance(0.5) ? { ...buyer, address: alt.address } : alt;
  }
  const day0 = toDayNumber(FIXTURE_FY_START), day1 = toDayNumber('2026-12-01');
  const invoiceDate = fromDayNumber(rng.int(day0, day1));

  const pool: Bp[] = o.taxMode === 'none' ? [0] : rng.shuffle([0, 500, 500, 500, 1200, 1200, 1800, 1800, 1800, 1800, 1800, 2800].filter((r) => GENERATOR_RATES_BP.includes(r))).slice(0, rng.int(1, 2));
  const items = ITEMS[o.theme];
  const lines: SpecLine[] = [];
  for (let i = 0; i < o.lineCount; i++) {
    const it = rng.pick(items);
    const ratePaise = rng.int(it.rateLo * 4, it.rateHi * 4) * 25;
    let qtyMilli: number;
    if (it.unit === null) qtyMilli = 1000;
    else if (it.fractional && rng.chance(0.5)) qtyMilli = rng.int(100, 25000);
    else qtyMilli = (rng.chance(0.2) ? rng.int(50, 200) : rng.int(1, 60)) * 1000;
    const v = rng.pick(VARIANTS);
    const line: SpecLine = {
      description: it.name + (v ? ` ${v}` : '') + (rng.chance(0.2) ? LONG_TAIL : ''), hsn: it.hsn, qtyMilli, unit: it.unit,
      ratePaise, gstRateBp: rng.pick(pool),
    };
    if (o.allowDiscount && rng.chance(0.3)) line.discountBp = rng.pick([200, 500, 1000]);
    if (o.theme === 'pharma') { line.batch = `B${rng.int(1000, 9999)}`; line.mrpPaise = divHalfUp(ratePaise * 13, 10); }
    lines.push(line);
  }
  const charges: SpecCharge[] = [];
  if (o.withCharges && rng.chance(0.3)) {
    const taxed = o.taxMode !== 'none' && rng.chance(0.3);
    const packing = rng.chance(0.4);
    charges.push({ kind: packing ? 'packing' : 'freight', label: packing ? 'Packing & Forwarding' : 'Freight Charges', amountPaise: rng.int(10, 120) * 500, ...(taxed ? { gstRateBp: 1800 } : {}) });
  }
  return {
    kind: o.kind ?? 'tax_invoice', supplier, buyer, shipTo, invoiceNo: invoiceNumber(rng), invoiceDate,
    placeOfSupplyStateCode: buyer ? buyer.stateCode : null, placeOfSupplyState: buyer ? buyer.stateName : null,
    reverseCharge: false, taxMode: o.taxMode, priceIncludesTax: o.priceIncludesTax ?? false, roundOff: o.roundOff, lines, charges,
  };
}
