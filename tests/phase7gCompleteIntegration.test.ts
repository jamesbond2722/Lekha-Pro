import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { recalculateStockVoucherEntries } from '../src/components/vouchers/voucherTaxRecalculator';

describe('Phase 7G: 100% Complete Wiring, Bill Trade Discount, Path Picker & Right-Click Parity', () => {
  it('computes pro-rata bill-level pre-tax trade discount reducing GST in voucherTaxRecalculator', () => {
    const ledgers: any[] = [
      { id: 'p1', name: 'Sample Customer A', groupId: 'grp_sundry_debtors' },
      { id: 's1', name: 'GST Sales @18%', groupId: 'grp_sales_accounts' },
      { id: 'igst', name: 'Output IGST', isTaxLedger: true },
    ];
    const stockEntries: any[] = [
      { id: 'se1', itemId: 'i1', itemName: 'Item A', qty: 1, qtyMilli: 1000, ratePaise: 100000, amountPaise: 100000, gstRatePercent: 18, cgstPaise: 0, sgstPaise: 0, igstPaise: 18000, totalPaise: 118000 },
    ];
    const res = recalculateStockVoucherEntries(
      'Sales',
      stockEntries,
      'p1',
      true,
      ledgers,
      [{ id: 'c1', ledgerId: 'd1', ledgerName: 'Bill Trade Discount (Pre-Tax)', amountPaise: -10000, discountMode: 'pre_tax_trade' }],
    );
    expect(res).not.toBeNull();
    // ₹1,000 - ₹100 trade discount = ₹900 taxable -> 18% IGST = ₹162 (16200 paise)
    expect(res?.igstPaise).toBe(16200);
    const partyEntry = res?.entries.find((e) => e.ledgerId === 'p1');
    expect(partyEntry?.amountPaise).toBe(106200);
  });

  it('mounts FixedAssetSchedule, StatutoryUpdates, BlockedItcRegister, GuidanceOverlayHost, DraftRecovery & RowContextMenu', () => {
    const gvr = fs.readFileSync(path.resolve('src/components/layout/GatewayViewRouter.tsx'), 'utf8');
    expect(gvr).toContain('FixedAssetScheduleContainer');
    expect(gvr).toContain('StatutoryUpdatesContainer');
    expect(gvr).toContain('BlockedItcRegisterContainer');

    const vv = fs.readFileSync(path.resolve('src/components/vouchers/VoucherView.tsx'), 'utf8');
    expect(vv).toContain('DraftRecoveryBanner');
    expect(vv).toContain('ItcCheckDialog');
    expect(vv).toContain('CapitalGoodsChoiceDialog');

    const dbv = fs.readFileSync(path.resolve('src/components/reports/DayBookView.tsx'), 'utf8');
    expect(dbv).toContain('RowContextMenu');
    expect(dbv).toContain('computeDayBookTypedSummary');
  });

  it('removes a.download from migrated export callers and removes legacy brand text from UI files', () => {
    const migrated = [
      'src/components/banking/bankingActionsHelper.ts',
      'src/components/tax/Form26QAnd16ASection.tsx',
      'src/components/vouchers/VoucherDispatchSection.tsx',
      'src/components/plugin/PluginReportRunnerView.tsx',
      'src/services/backupFileHelper.ts',
    ];
    for (const f of migrated) {
      const code = fs.readFileSync(path.resolve(f), 'utf8');
      expect(code).not.toContain('a.download');
      expect(code).toContain('saveTextFileWithPicker');
    }

    const wordingFiles = [
      'src/components/features/ConfigureView.tsx',
      'src/components/utilities/MigrationStatusBanner.tsx',
      'src/components/utilities/TallyImportPreviewCard.tsx',
    ];
    for (const f of wordingFiles) {
      const code = fs.readFileSync(path.resolve(f), 'utf8');
      expect(code).not.toMatch(/Tally/);
    }
  });
});
