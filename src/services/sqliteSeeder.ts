import { DEFAULT_COMPANY, DEFAULT_GROUPS, DEFAULT_UNITS, DEFAULT_STOCK_ITEMS } from './seedMasters';
import { DEFAULT_LEDGERS } from './seedLedgers';
import { DEFAULT_VOUCHERS } from './seedVouchers';

/**
 * Migrate seed data into SQLite on first run if database is empty
 */
export async function seedSqliteDatabaseIfEmpty(db: any): Promise<void> {
  try {
    const existingLedgers = await db.query('ledger:getAll');
    if (existingLedgers && existingLedgers.length > 0) {
      return; // Already populated
    }

    // 1. Seed Company Settings
    await db.query('company:saveSettings', {
      id: DEFAULT_COMPANY.id,
      company_name: DEFAULT_COMPANY.name,
      trade_name: DEFAULT_COMPANY.tradeName,
      gstin: DEFAULT_COMPANY.gstin,
      state: DEFAULT_COMPANY.state,
      state_code: DEFAULT_COMPANY.stateCode,
      pan_number: DEFAULT_COMPANY.panNumber,
      address: DEFAULT_COMPANY.address,
      phone: DEFAULT_COMPANY.phone,
      email: DEFAULT_COMPANY.email,
      financial_year_start: DEFAULT_COMPANY.financialYearStart,
      financial_year_end: DEFAULT_COMPANY.financialYearEnd,
      books_beginning_from: DEFAULT_COMPANY.booksBeginningFrom,
      base_currency_symbol: DEFAULT_COMPANY.baseCurrencySymbol
    });

    // 2. Seed Account Groups
    for (const g of DEFAULT_GROUPS) {
      await db.query('group:insert', {
        id: g.id,
        name: g.name,
        parent_group_id: g.parentGroupId,
        nature: g.nature,
        affects_gross_profit: g.affectsGrossProfit
      });
    }

    // 3. Seed Units
    for (const u of DEFAULT_UNITS) {
      await db.query('unit:insert', {
        id: u.id,
        name: u.name,
        symbol: u.symbol,
        decimal_places: u.decimalPlaces
      });
    }

    // 4. Seed Stock Items
    for (const item of DEFAULT_STOCK_ITEMS) {
      await db.query('stock:insert', {
        id: item.id,
        name: item.name,
        alias: item.alias,
        unit_id: item.unitId,
        hsn_code: item.hsnCode,
        gst_rate_percent: item.gstRatePercent,
        opening_qty_milli: Math.round(item.openingQty * 1000),
        opening_rate_paise: item.openingRatePaise,
        opening_value_paise: item.openingValuePaise,
        min_stock_level_milli: Math.round((item.minStockLevel || 10) * 1000),
        standard_selling_rate_paise: item.standardSellingPricePaise,
        standard_purchase_rate_paise: item.standardPurchasePricePaise,
        is_active: 1
      });
    }

    // 5. Seed Ledgers
    for (const l of DEFAULT_LEDGERS) {
      await db.query('ledger:insert', {
        id: l.id,
        name: l.name,
        alias: l.alias,
        group_id: l.groupId,
        opening_balance_paise: l.openingBalancePaise,
        opening_balance_type: l.openingBalanceType,
        is_bank_or_cash: l.isBankOrCash ? 1 : 0,
        is_tax_ledger: l.isTaxLedger ? 1 : 0,
        tax_rate_percent: l.taxRatePercent || 0,
        gstin: l.gstin,
        state: l.state,
        state_code: l.stateCode,
        pan: (l as any).pan || (l.gstin ? l.gstin.slice(2, 12) : null),
        address: l.address,
        phone: l.phone,
        email: l.email,
        is_active: 1
      });
    }

    // 6. Seed Vouchers through posting engine
    for (const vch of DEFAULT_VOUCHERS) {
      const stockMovements = vch.stockEntries?.map((se) => ({
        itemId: se.itemId,
        movementType: (vch.voucherType === 'Purchase' ? 'IN' : 'OUT') as 'IN' | 'OUT',
        qtyMilli: Math.round(se.qty * 1000),
        ratePaise: se.ratePaise,
        amountPaise: se.amountPaise,
        discountPercent: se.discountPercent || 0,
        gstRatePercent: se.gstRatePercent,
        cgstPaise: se.cgstPaise,
        sgstPaise: se.sgstPaise,
        igstPaise: se.igstPaise,
        totalPaise: se.totalPaise
      }));

      await db.postVoucher({
        id: vch.id,
        voucherTypeId: `vtype_${vch.voucherType.toLowerCase()}`,
        voucherType: vch.voucherType,
        voucherNumber: vch.voucherNumber,
        date: vch.date,
        referenceNo: vch.referenceNo,
        referenceDate: vch.referenceDate,
        partyLedgerId: vch.partyLedgerId,
        isInterState: vch.isInterState,
        narration: vch.narration,
        subtotalPaise: vch.subtotalPaise,
        cgstPaise: vch.cgstTotalPaise,
        sgstPaise: vch.sgstTotalPaise,
        igstPaise: vch.igstTotalPaise,
        roundOffPaise: vch.roundOffPaise,
        totalPaise: vch.totalAmountPaise,
        entries: vch.entries.map((e) => ({
          id: e.id,
          ledgerId: e.ledgerId,
          type: e.type,
          amountPaise: e.amountPaise,
          narration: e.narration
        })),
        stockMovements,
        performedBy: 'InitialSeed'
      });
    }
  } catch (err) {
    console.error('Error seeding SQLite database:', err);
  }
}
