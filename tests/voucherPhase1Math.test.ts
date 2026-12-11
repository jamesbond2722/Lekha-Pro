import { describe, it, expect } from 'vitest';
import { computeInclusiveTaxSplit } from '../src/shared/taxInclusiveHelper';
import { computeUpdatedStockEntry } from '../src/components/vouchers/voucherExtrasHelpers';
import { recalculateStockVoucherEntries } from '../src/components/vouchers/voucherTaxRecalculator';
import type { Ledger, StockEntry } from '../src/types';

const sampleLedgers: Ledger[] = [
  { id: 'led_party', companyId: 'c1', name: 'Global Vendors Pvt Ltd', groupId: 'grp_creditors', openingBalancePaise: 0, openingBalanceType: 'Cr' },
  { id: 'led_purchase', companyId: 'c1', name: 'Local Purchases', groupId: 'grp_purchase_accounts', openingBalancePaise: 0, openingBalanceType: 'Dr' },
  { id: 'led_cgst', companyId: 'c1', name: 'CGST', groupId: 'grp_duties', openingBalancePaise: 0, openingBalanceType: 'Dr', isTaxLedger: true },
  { id: 'led_sgst', companyId: 'c1', name: 'SGST', groupId: 'grp_duties', openingBalancePaise: 0, openingBalanceType: 'Dr', isTaxLedger: true },
  { id: 'led_igst', companyId: 'c1', name: 'IGST', groupId: 'grp_duties', openingBalancePaise: 0, openingBalanceType: 'Dr', isTaxLedger: true },
  { id: 'led_rcm', companyId: 'c1', name: 'RCM GST Payable', groupId: 'grp_duties', openingBalancePaise: 0, openingBalanceType: 'Cr', isTaxLedger: true }
];

describe('Phase 1: Tax-Inclusive Calculation & RCM Ledger Balancing', () => {
  it('computes clean intrastate breakup from Rs 1,180 inclusive rate at 18% GST', () => {
    const split = computeInclusiveTaxSplit(118000, 1000, 0, 18, false);
    expect(split.totalPaise).toBe(118000);
    expect(split.amountPaise).toBe(100000);
    expect(split.exclusiveRatePaise).toBe(100000);
    expect(split.cgstPaise).toBe(9000);
    expect(split.sgstPaise).toBe(9000);
    expect(split.igstPaise).toBe(0);
    expect(split.amountPaise + split.cgstPaise + split.sgstPaise).toBe(split.totalPaise);
  });

  it('guarantees zero paise drift on odd inclusive totals like Rs 100.00 incl. 18% GST', () => {
    const split = computeInclusiveTaxSplit(10000, 1000, 0, 18, false);
    expect(split.totalPaise).toBe(10000);
    expect(split.amountPaise + split.cgstPaise + split.sgstPaise + split.igstPaise).toBe(10000);
  });

  it('supports interstate IGST and discount % with fractional qty_milli (2.5 kg)', () => {
    const split = computeInclusiveTaxSplit(10000, 2500, 10, 12, true);
    // gross = 250.00 (25000p), 10% disc = 2500p, net = 22500p
    expect(split.totalPaise).toBe(22500);
    expect(split.cgstPaise).toBe(0);
    expect(split.sgstPaise).toBe(0);
    expect(split.amountPaise + split.igstPaise).toBe(22500);
  });

  it('updates StockEntry in tax-inclusive mode cleanly via computeUpdatedStockEntry', () => {
    const base: StockEntry = {
      id: 'se_1',
      itemId: 'item_1',
      itemName: 'LED Bulb',
      hsnCode: '8539',
      qty: 1,
      qtyMilli: 1000,
      unitSymbol: 'Pcs',
      ratePaise: 10000,
      amountPaise: 10000,
      gstRatePercent: 18,
      cgstPaise: 900,
      sgstPaise: 900,
      igstPaise: 0,
      totalPaise: 11800
    };

    const updated = computeUpdatedStockEntry(
      base,
      { isTaxInclusive: true, inclusiveRatePaise: 11800, qtyMilli: 2000 },
      false
    );
    expect(updated.inclusiveRatePaise).toBe(11800);
    expect(updated.ratePaise).toBe(10000);
    expect(updated.amountPaise).toBe(20000);
    expect(updated.cgstPaise).toBe(1800);
    expect(updated.sgstPaise).toBe(1800);
    expect(updated.totalPaise).toBe(23600);
  });

  it('posts Reverse Charge (RCM) Purchase with supplier credited only taxable amount and Total Dr === Total Cr', () => {
    const stockLines: StockEntry[] = [
      {
        id: 'se_rcm',
        itemId: 'srv_1',
        itemName: 'GTA Freight Service',
        hsnCode: '9965',
        qty: 1,
        qtyMilli: 1000,
        unitSymbol: 'Nos',
        ratePaise: 100000,
        amountPaise: 100000,
        gstRatePercent: 5,
        cgstPaise: 2500,
        sgstPaise: 2500,
        igstPaise: 0,
        totalPaise: 105000
      }
    ];

    const res = recalculateStockVoucherEntries(
      'Purchase',
      stockLines,
      'led_party',
      false,
      sampleLedgers,
      [],
      'none',
      '',
      true
    )!;

    expect(res).not.toBeNull();
    const supplierCr = res.entries.find((e) => e.ledgerId === 'led_party');
    expect(supplierCr?.type).toBe('Cr');
    expect(supplierCr?.amountPaise).toBe(100000); // Supplier not paid GST!

    const rcmCredits = res.entries.filter((e) => e.ledgerId === 'led_rcm' && e.type === 'Cr');
    expect(rcmCredits.reduce((s, e) => s + e.amountPaise, 0)).toBe(5000);

    const drSum = res.entries.filter((e) => e.type === 'Dr').reduce((s, e) => s + e.amountPaise, 0);
    const crSum = res.entries.filter((e) => e.type === 'Cr').reduce((s, e) => s + e.amountPaise, 0);
    expect(drSum).toBe(105000);
    expect(crSum).toBe(105000);
  });
});
