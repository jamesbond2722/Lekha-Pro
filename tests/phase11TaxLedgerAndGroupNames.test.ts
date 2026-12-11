import { describe, expect, it } from 'vitest';
import { recalculateStockVoucherEntries } from '../src/components/vouchers/voucherTaxRecalculator';
import { mapMasterRows } from '../src/services/storageMasterMapper';

describe('Phase 11: Output/Input GST Ledger Selection & Clean Group Names', () => {
  it('picks Output CGST/SGST (not Input SGST @ 14%) on Sales invoices and Input on Purchase', () => {
    const ledgers: any[] = [
      { id: 'l_cash', name: 'Cash', groupId: 'grp_cash', isTaxLedger: false },
      { id: 'l_in_cgst', name: 'Input CGST @ 14%', groupId: 'grp_duties', isTaxLedger: true },
      { id: 'l_in_sgst', name: 'Input SGST @ 14%', groupId: 'grp_duties', isTaxLedger: true },
      { id: 'l_out_cgst', name: 'Output CGST @ 9%', groupId: 'grp_duties', isTaxLedger: true },
      { id: 'l_out_sgst', name: 'Output SGST @ 9%', groupId: 'grp_duties', isTaxLedger: true },
      { id: 'l_sales', name: 'GST STATE SALES @18%', groupId: 'grp_sales_accounts', isTaxLedger: false },
      { id: 'l_pur', name: 'GST STATE PUR @18%', groupId: 'grp_purchase_accounts', isTaxLedger: false }
    ];
    const stockEntries: any[] = [
      { id: 'se1', itemId: 'i1', itemName: 'Pipe', qty: 1, ratePaise: 100000, amountPaise: 100000, gstRatePercent: 18, cgstPaise: 9000, sgstPaise: 9000, igstPaise: 0, totalPaise: 118000 }
    ];

    const salesRes = recalculateStockVoucherEntries('Sales', stockEntries, 'l_cash', false, ledgers, [], 'none', '', false, undefined, 'l_sales');
    const salesTaxNames = salesRes!.entries.filter((e) => e.ledgerName.includes('GST')).map((e) => e.ledgerName);
    expect(salesTaxNames).toContain('Output CGST @ 9%');
    expect(salesTaxNames).toContain('Output SGST @ 9%');
    expect(salesTaxNames.some((n) => n.includes('Input'))).toBe(false);

    const purRes = recalculateStockVoucherEntries('Purchase', stockEntries, 'l_cash', false, ledgers, [], 'none', '', false, undefined, 'l_pur');
    const purTaxNames = purRes!.entries.filter((e) => e.ledgerName.includes('GST')).map((e) => e.ledgerName);
    expect(purTaxNames).toContain('Input CGST @ 14%');
    expect(purTaxNames).toContain('Input SGST @ 14%');
  });

  it('resolves human groupName from accountGroups instead of exposing raw grp_sundry_debtors IDs', () => {
    const mapped = mapMasterRows({
      companyId: 'c1',
      groupsRaw: [{ id: 'grp_sundry_debtors', name: 'Sundry Debtors', nature: 'Asset' }],
      ledgersRaw: [{ id: 'l1', name: 'Dr Sanjay', group_id: 'grp_sundry_debtors', opening_balance_paise: 0, opening_balance_type: 'Dr' }],
      unitsRaw: [],
      stockGroupsRaw: [],
      categoriesRaw: [],
      godownsRaw: [],
      stockItemsRaw: []
    });
    expect(mapped.ledgers[0].groupName).toBe('Sundry Debtors');
  });
});
