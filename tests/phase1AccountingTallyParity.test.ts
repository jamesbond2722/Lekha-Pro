import { describe, expect, it } from 'vitest';
import {
  evaluateValuationByMethod,
  evaluateWeightedAvgFromTrace,
  resolveEffectiveValuationMethod
} from '../electron/engine/inventory/valuationMethods';
import { inferStandardRootGroupName } from '../electron/engine/tallyGroupResolver';
import { mapTallyCostingMethod } from '../src/shared/tallyImportTypes';
import { buildTFormatBalanceSheetRows } from '../src/shared/tformatReportRows';
import { EMPTY_BS } from '../src/components/reports/reportViewModels';
import { parseTallyXmlInNode } from '../electron/engine/tallyNodeXmlParser';

describe('Phase 1: Accounting, Stock Valuation & Tally Parity', () => {
  it('defaults valuation method to WEIGHTED_AVG (Tally Avg. Cost) and maps Tally COSTINGMETHOD tags', () => {
    expect(resolveEffectiveValuationMethod(null, null)).toBe('WEIGHTED_AVG');
    expect(mapTallyCostingMethod('Avg. Cost')).toBe('WEIGHTED_AVG');
    expect(mapTallyCostingMethod('FIFO')).toBe('FIFO');
    expect(mapTallyCostingMethod('LIFO Perpetual')).toBe('LIFO');
    expect(mapTallyCostingMethod('Last Purchase Cost')).toBe('LAST_PURCHASE');
    expect(mapTallyCostingMethod('Std. Cost')).toBe('STANDARD');
    expect(mapTallyCostingMethod('At Zero Cost')).toBe('AT_ZERO_COST');
  });

  it('computes Weighted Average without intermediate rate rounding drift and values negative stock at avg rate', () => {
    const res = evaluateWeightedAvgFromTrace(
      { id: 'itm1', opening_qty_milli: 3000, opening_rate_paise: 3333, opening_value_paise: 10000 },
      [
        { id: 'm1', item_id: 'itm1', movement_type: 'IN', qty_milli: 2000, rate_paise: 5000, amount_paise: 10000, eff_date: '2025-04-02' },
        { id: 'm2', item_id: 'itm1', movement_type: 'OUT', qty_milli: 1000, rate_paise: 0, amount_paise: 0, eff_date: '2025-04-03' }
      ]
    );
    // 3 Pcs @ ₹100 + 2 Pcs @ ₹100 = 5 Pcs for ₹200 (20000 paise); 1 Pc out = ₹40 (4000 paise); 4 Pcs left = ₹160 (16000 paise)
    expect(res.closingQtyMilli).toBe(4000);
    expect(res.closingValuePaise).toBe(16000);

    // Negative closing stock carries negative value at avg rate instead of clamping to 0
    const negRes = evaluateWeightedAvgFromTrace(
      { id: 'itm2', opening_qty_milli: 2000, opening_rate_paise: 10000, opening_value_paise: 20000 },
      [{ id: 'm3', item_id: 'itm2', movement_type: 'OUT', qty_milli: 3000, rate_paise: 0, amount_paise: 0, eff_date: '2025-04-03' }]
    );
    expect(negRes.closingQtyMilli).toBe(-1000);
    expect(negRes.closingValuePaise).toBe(-10000);
  });

  it('uses net discounted amount_paise in FIFO lots rather than gross pre-discount rate_paise', () => {
    const fifoRes = evaluateValuationByMethod(
      'FIFO',
      { id: 'itm3', opening_qty_milli: 0, opening_rate_paise: 0, opening_value_paise: 0 },
      [{ id: 'm1', item_id: 'itm3', movement_type: 'IN', qty_milli: 10000, rate_paise: 10000, amount_paise: 90000, eff_date: '2025-04-05' }]
    );
    expect(fifoRes.closingValuePaise).toBe(90000);
  });

  it('classifies GST Receivable under Duties & Taxes rather than Sundry Debtors', () => {
    expect(inferStandardRootGroupName('GST Receivable')).toBe('Duties & Taxes');
    expect(inferStandardRootGroupName('Input CGST Receivable')).toBe('Duties & Taxes');
    expect(inferStandardRootGroupName('Trade Receivables')).toBe('Sundry Debtors');
  });

  it('parses COSTINGMETHOD and INVENTORYENTRIESIN/OUT in Node Tally XML parser', () => {
    const xml = `
      <ENVELOPE><BODY><IMPORTDATA><REQUESTDATA><TALLYMESSAGE>
        <STOCKITEM NAME="Pipe 1 Inch">
          <BASEUNITS>PCS</BASEUNITS>
          <COSTINGMETHOD>Avg. Cost</COSTINGMETHOD>
          <OPENINGBALANCE>10 PCS</OPENINGBALANCE>
          <OPENINGVALUE>-1500.00</OPENINGVALUE>
        </STOCKITEM>
        <VOUCHER VCHTYPE="Stock Journal">
          <DATE>20250410</DATE>
          <VOUCHERNUMBER>SJ-1</VOUCHERNUMBER>
          <INVENTORYENTRIESOUT.LIST><STOCKITEMNAME>Pipe 1 Inch</STOCKITEMNAME><BILLEDQTY>2 PCS</BILLEDQTY><RATE>150.00/PCS</RATE><AMOUNT>300.00</AMOUNT></INVENTORYENTRIESOUT.LIST>
          <INVENTORYENTRIESIN.LIST><STOCKITEMNAME>Pipe 1 Inch</STOCKITEMNAME><BILLEDQTY>2 PCS</BILLEDQTY><RATE>150.00/PCS</RATE><AMOUNT>-300.00</AMOUNT></INVENTORYENTRIESIN.LIST>
        </VOUCHER>
      </TALLYMESSAGE></REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;
    const bundle = parseTallyXmlInNode(xml, 'test');
    expect(bundle.stockItems[0].valuationMethod).toBe('WEIGHTED_AVG');
    expect(bundle.stockItems[0].openingValuePaise).toBe(150000);
    expect(bundle.vouchers[0].inventoryEntries?.map((e) => e.movementType)).toEqual(['IN', 'OUT']);
  });

  it('separates Suspense A/c and renders Difference in Opening Balances in T-Format Balance Sheet', () => {
    const bs = {
      ...EMPTY_BS,
      liabilities: {
        ...EMPTY_BS.liabilities,
        openingDiffPaise: -573216,
        otherLiabilitiesPaise: 379673600,
        items: {
          ...EMPTY_BS.liabilities.items,
          otherLiabilities: [
            { ledgerId: 'l1', name: 'Upi', amountPaise: 284382200, groupId: 'g1', groupName: 'Current Liabilities' },
            { ledgerId: 'l2', name: 'PKGB 4309', amountPaise: 95291400, groupId: 'g2', groupName: 'Suspense A/c' }
          ]
        }
      }
    };
    const { liabilityRows, assetRows } = buildTFormatBalanceSheetRows({
      bs,
      expandedIds: new Set(),
      isDetailed: false,
      tr: (s) => s
    });
    expect(liabilityRows.find((r) => r.id === 'l-suspense')?.amountPaise).toBe(95291400);
    expect(liabilityRows.find((r) => r.id === 'l-oth')?.amountPaise).toBe(284382200);
    expect(assetRows.find((r) => r.id === 'a-opdiff')?.amountPaise).toBe(573216);
  });
});
