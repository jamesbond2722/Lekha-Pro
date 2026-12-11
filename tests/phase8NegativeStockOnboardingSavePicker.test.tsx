// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { extractStockItemGodownOpenings } from '../electron/engine/tallyNodeXmlBillParser';
import { scanNegativeStockInBundle } from '../src/shared/negativeStockImportCheck';
import { saveTextFileWithPicker } from '../src/utils/fileSaveHelper';
import type { TallyParsedBundle } from '../src/shared/tallyImportTypes';

describe('Phase 8 — Negative Stock Import Preservation, Onboarding & Save File Picker', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('preserves negative Tally godown opening stock instead of flipping sign with Math.abs', () => {
    const xml = `
      <BATCHALLOCATIONS.LIST>
        <GODOWNNAME>Main Location</GODOWNNAME>
        <OPENINGBALANCE>-15.00 PCS</OPENINGBALANCE>
        <OPENINGRATE>100.00/PCS</OPENINGRATE>
        <OPENINGVALUE>-1500.00</OPENINGVALUE>
      </BATCHALLOCATIONS.LIST>
    `;
    const list = extractStockItemGodownOpenings(xml);
    expect(list).toHaveLength(1);
    expect(list[0].openingQtyMilli).toBe(-15000);
    expect(list[0].openingValuePaise).toBe(-150000);
  });

  it('detects negative opening and projected negative closing stock in import bundle', () => {
    const bundle = {
      stockItems: [
        { name: 'PVC Elbow', unitSymbol: 'PCS', openingQtyMilli: -5000 },
        { name: 'Pipe 1 Inch', unitSymbol: 'PCS', openingQtyMilli: 2000 }
      ],
      vouchers: [
        {
          voucherType: 'Sales',
          inventoryEntries: [{ itemName: 'Pipe 1 Inch', qtyMilli: 5000 }]
        }
      ]
    } as unknown as TallyParsedBundle;

    const warnings = scanNegativeStockInBundle(bundle);
    expect(warnings).toHaveLength(2);
    expect(warnings[0].itemName).toBe('PVC Elbow');
    expect(warnings[1].projectedClosingQtyMilli).toBe(-3000);
  });

  it('uses Electron native Save dialog via lekhaDb.saveFile when available', async () => {
    const saveFile = vi.fn().mockResolvedValue({ success: true, filePath: 'C:/exports/gstr1.json' });
    (window as any).lekhaDb = { saveFile };

    const ok = await saveTextFileWithPicker({
      suggestedFileName: 'gstr1.json',
      content: '{"b2b":[]}',
      title: 'Save GST JSON'
    });
    expect(ok).toBe(true);
    expect(saveFile).toHaveBeenCalledWith(
      expect.objectContaining({
        suggestedFileName: 'gstr1.json',
        content: '{"b2b":[]}'
      })
    );
  });
});
