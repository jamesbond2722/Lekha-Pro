import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { seedCompanyDatabase } from '../electron/db/queries';
import {
  formatCompoundQuantity,
  parseCompoundQuantityToMilli
} from '../electron/engine/compoundUnit';
import {
  getAllUnitsQuery,
  insertUnitQuery,
  deleteUnitQuery
} from '../electron/db/queries/unitQueries';
import {
  getAllGodownsQuery,
  insertGodownQuery,
  deleteGodownQuery,
  getItemGodownOpeningBalancesQuery,
  saveItemGodownOpeningBalancesQuery
} from '../electron/db/queries/godownQueries';
import {
  getAllStockCategoriesQuery,
  insertStockCategoryQuery,
  deleteStockCategoryQuery
} from '../electron/db/queries/categoryQueries';
import {
  insertStockItemQuery,
  getStockItemByIdQuery
} from '../electron/db/queries/stockQueries';
import { generateStockSummaryReport } from '../electron/engine/reports/stockSummaryReport';

describe('Task 5.4: Stock Categories, Compound Units, and Godowns', () => {
  describe('Pure Engine: Compound Unit Formatting & Parsing', () => {
    it('formats simple unit quantities directly', () => {
      const res = formatCompoundQuantity(25000, 'Kg', null);
      expect(res.baseQty).toBe(25);
      expect(res.baseString).toBe('25 Kg');
      expect(res.displayString).toBe('25 Kg');
      expect(res.compoundString).toBeUndefined();
    });

    it('formats compound unit quantities showing both base and compound breakdown', () => {
      // 28 Nos, 1 Box = 12 Nos => 2 Box 4 Nos
      const res = formatCompoundQuantity(28000, 'Nos', {
        firstUnitSymbol: 'Box',
        conversionFactor: 12,
        secondUnitSymbol: 'Nos'
      });
      expect(res.baseQty).toBe(28);
      expect(res.baseString).toBe('28 Nos');
      expect(res.compoundString).toBe('2 Box 4 Nos');
      expect(res.displayString).toBe('28 Nos (2 Box 4 Nos)');
    });

    it('formats exact multiple in compound unit without zero remainder', () => {
      // 24 Nos, 1 Box = 12 Nos => 2 Box
      const res = formatCompoundQuantity(24000, 'Nos', {
        firstUnitSymbol: 'Box',
        conversionFactor: 12,
        secondUnitSymbol: 'Nos'
      });
      expect(res.baseQty).toBe(24);
      expect(res.compoundString).toBe('2 Box');
      expect(res.displayString).toBe('24 Nos (2 Box)');
    });

    it('parses compound input strings to integer thousandths milli', () => {
      // "2-4" with factor 12 => 2 * 12 + 4 = 28 => 28,000 milli
      expect(parseCompoundQuantityToMilli('2-4', 12)).toBe(28000);
      expect(parseCompoundQuantityToMilli('2/4', 12)).toBe(28000);
      expect(parseCompoundQuantityToMilli('28', 12)).toBe(28000);
    });
  });

  describe('Database Operations: Units, Godowns, Categories & Opening Stock', () => {
    const testDir = path.resolve(__dirname, '../temp_test_cat_unit_db');
    let db: Database.Database;
    let dbPath: string;

    beforeEach(() => {
      if (!fs.existsSync(testDir)) {
        fs.mkdirSync(testDir, { recursive: true });
      }
      dbPath = path.join(testDir, `cat_unit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}.lekha`);
      seedCompanyDatabase({
        filePath: dbPath,
        companyName: 'Wholesale Depot',
        state: 'Delhi',
        stateCode: '07',
        financialYearStart: '2024-04-01',
        financialYearEnd: '2025-03-31',
        booksBeginningFrom: '2024-04-01',
        entityType: 'PROPRIETORSHIP',
        businessType: 'TRADING',
        icaiLevel: 'LEVEL_IV',
        gstScheme: 'REGULAR'
      });
      db = new Database(dbPath);
    });

    afterEach(() => {
      try {
        if (db) db.close();
        if (fs.existsSync(testDir)) {
          fs.rmSync(testDir, { recursive: true, force: true });
        }
      } catch {}
    });

    it('creates compound units (1 Box = 12 Nos) and enforces relationship guards', () => {
      const allUnits = getAllUnitsQuery(db);
      const uNos = allUnits.find(u => u.symbol.toUpperCase() === 'NOS') || insertUnitQuery(db, {
        name: 'Numbers',
        symbol: 'Nos',
        formal_name: 'NUMBERS',
        decimal_places: 0
      });

      const uBox = allUnits.find(u => u.symbol.toUpperCase() === 'BOX') || insertUnitQuery(db, {
        name: 'Box',
        symbol: 'Box',
        formal_name: 'BOX',
        decimal_places: 0
      });

      // Compound unit: 1 Box = 12 Nos
      const uCompound = insertUnitQuery(db, {
        name: 'Box of 12',
        symbol: 'Box of 12 Nos',
        is_compound: 1,
        first_unit_id: uBox.id,
        conversion_factor: 12,
        second_unit_id: uNos.id
      });

      expect(uCompound.is_compound).toBe(1);
      expect(uCompound.first_unit_symbol).toBe('BOX');
      expect(uCompound.conversion_factor).toBe(12);
      expect(uCompound.second_unit_symbol).toBe('NOS');

      // Cannot delete base unit that is part of a compound unit
      expect(() => deleteUnitQuery(db, uNos.id)).toThrowError(/compound unit/i);
    });

    it('verifies default Main Location godown and creates additional godowns', () => {
      const godowns = getAllGodownsQuery(db);
      expect(godowns.length).toBeGreaterThanOrEqual(1);
      const main = godowns.find((g) => g.is_default === 1);
      expect(main).toBeDefined();
      expect(main?.name).toBe('Main Location');

      // Cannot delete default godown
      expect(() => deleteGodownQuery(db, main!.id)).toThrowError(/default/i);

      // Create new godown
      const gShop = insertGodownQuery(db, {
        name: 'Shop Godown',
        location: 'Ground Floor Showroom'
      });
      expect(gShop.name).toBe('Shop Godown');
      expect(gShop.is_default).toBe(0);
    });

    it('records opening stock per godown and reflects total in stock item and stock report', () => {
      // 1. Setup units: Nos, Box, and compound Box of 12 Nos
      const allUnits = getAllUnitsQuery(db);
      const uNos = allUnits.find(u => u.symbol.toUpperCase() === 'NOS') || insertUnitQuery(db, { name: 'Numbers', symbol: 'Nos' });
      const uBox = allUnits.find(u => u.symbol.toUpperCase() === 'BOX') || insertUnitQuery(db, { name: 'Box', symbol: 'Box' });
      const uCompound = insertUnitQuery(db, {
        name: 'Box of 12',
        symbol: 'Box of 12 Nos',
        is_compound: 1,
        first_unit_id: uBox.id,
        conversion_factor: 12,
        second_unit_id: uNos.id
      });

      // 2. Setup godowns
      const godowns = getAllGodownsQuery(db);
      const gMain = godowns.find((g) => g.is_default === 1)!;
      const gShop = insertGodownQuery(db, { name: 'Retail Outlet' });

      // 3. Setup category
      const cat = insertStockCategoryQuery(db, { name: 'Confectionery' });

      // 4. Create stock item using compound unit
      const item = insertStockItemQuery(db, {
        id: 'item_choc_box',
        name: 'Dark Chocolate Bars',
        unit_id: uCompound.id,
        stock_category_id: cat.id,
        hsn_code: '1806',
        gst_rate_percent: 18,
        standard_selling_rate_paise: 5000 // Rs 50 per bar
      });

      // 5. Allocate opening balances per godown:
      // Main Location: 16 Nos @ Rs 40 (4000 paise) = Rs 640
      // Retail Outlet: 12 Nos @ Rs 40 (4000 paise) = Rs 480
      // Total = 28 Nos (2 Box 4 Nos), Total Value = Rs 1,120
      const saveRes = saveItemGodownOpeningBalancesQuery(db, item.id, [
        {
          godown_id: gMain.id,
          opening_qty_milli: 16000,
          opening_rate_paise: 4000,
          opening_value_paise: 64000
        },
        {
          godown_id: gShop.id,
          opening_qty_milli: 12000,
          opening_rate_paise: 4000,
          opening_value_paise: 48000
        }
      ]);

      expect(saveRes.totalQtyMilli).toBe(28000);
      expect(saveRes.totalValuePaise).toBe(112000);

      // Verify item opening total synced
      const updatedItem = getStockItemByIdQuery(db, item.id)!;
      expect(updatedItem.opening_qty_milli).toBe(28000);
      expect(updatedItem.opening_value_paise).toBe(112000);

      // 6. Generate stock summary report
      const report = generateStockSummaryReport(db);
      const reportItem = report.find((r) => r.id === item.id);
      expect(reportItem).toBeDefined();

      // Verify both simple and compound representations are shown in the stock report!
      expect(reportItem?.closingQtyMilli).toBe(28000);
      expect(reportItem?.compoundDisplay).toBe(`2 ${uBox.symbol} 4 ${uNos.symbol}`);
      expect(reportItem?.displayClosingQty).toBe(`28 ${uNos.symbol} (2 ${uBox.symbol} 4 ${uNos.symbol})`);
      expect(reportItem?.closingValuePaise).toBe(112000);
    });

    it('enforces category creation, update, and deletion guards', () => {
      const cat = insertStockCategoryQuery(db, { name: 'Stationery' });
      expect(cat.name).toBe('Stationery');

      const unit = insertUnitQuery(db, { name: 'Piece', symbol: 'Pc' });
      insertStockItemQuery(db, {
        id: 'item_pen',
        name: 'Gel Pen Blue',
        unit_id: unit.id,
        stock_category_id: cat.id,
        hsn_code: '9608'
      });

      // Refuse deleting category when item is assigned
      expect(() => deleteStockCategoryQuery(db, cat.id)).toThrowError(/assigned/i);
    });
  });
});
