import { describe, expect, it } from 'vitest';
import { evaluateWeightedAvgFromTrace } from '../electron/engine/inventory/valuationMethods';
import { parseTallyXmlInNode } from '../electron/engine/tallyNodeXmlParser';
import { buildTFormatBalanceSheetRows } from '../src/shared/tformatReportRows';
import { EMPTY_BS } from '../src/components/reports/reportViewModels';

describe('Phase 6: Periodic Avg. Cost, BS Opening Diff Side & GST Tax Rate Import', () => {
  it('uses Tally Periodic Avg. Cost (ignores Credit Note selling price & mid-year negative dips, deducts Debit Note cost)', () => {
    const res = evaluateWeightedAvgFromTrace(
      { id: 'itm1', opening_qty_milli: 10000, opening_rate_paise: 10000, opening_value_paise: 100000 },
      [
        { id: 'm1', item_id: 'itm1', movement_type: 'OUT', qty_milli: 12000, rate_paise: 0, amount_paise: 0, eff_date: '2025-04-02', voucher_type: 'Sales' },
        { id: 'm2', item_id: 'itm1', movement_type: 'IN', qty_milli: 10000, rate_paise: 20000, amount_paise: 200000, eff_date: '2025-04-03', voucher_type: 'Purchase' },
        { id: 'm3', item_id: 'itm1', movement_type: 'IN', qty_milli: 2000, rate_paise: 50000, amount_paise: 100000, eff_date: '2025-04-04', voucher_type: 'Credit Note' }
      ]
    );
    // Opening 10 @ 100 + Purchase 10 @ 200 = 20 @ 150 (300000p). Sales 12 + Credit Note 2 = net 10 PCS left @ 150 = ₹1,500 (150000p)
    expect(res.closingQtyMilli).toBe(10000);
    expect(res.closingValuePaise).toBe(150000);
  });

  it('places Difference in Opening Balances on the Assets side when Liabilities > Assets (openingDiffPaise < 0)', () => {
    const bs = {
      ...EMPTY_BS,
      liabilities: { ...EMPTY_BS.liabilities, openingDiffPaise: -573216 }
    };
    const { liabilityRows, assetRows } = buildTFormatBalanceSheetRows({ bs, expandedIds: new Set(), isDetailed: false, tr: (s) => s });
    expect(liabilityRows.find((r) => r.id === 'l-opdiff')).toBeUndefined();
    expect(assetRows.find((r) => r.id === 'a-opdiff')?.amountPaise).toBe(573216);
  });

  it('parses RATEOFTAXCALCULATION on Tally XML LEDGER blocks', () => {
    const xml = `
      <ENVELOPE><BODY><IMPORTDATA><REQUESTDATA><TALLYMESSAGE>
        <LEDGER NAME="CGST @9%*">
          <PARENT>Duties &amp; Taxes</PARENT>
          <RATEOFTAXCALCULATION>9</RATEOFTAXCALCULATION>
        </LEDGER>
      </TALLYMESSAGE></REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;
    const bundle = parseTallyXmlInNode(xml, 'test');
    expect(bundle.ledgers[0].rateBp).toBe(900);
  });
});
