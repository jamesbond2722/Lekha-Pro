import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { seedCompanyDatabase } from '../electron/db/queries';
import {
  detectStockGroupCycle,
  buildStockGroupTree
} from '../electron/engine/stockGroupTree';
import {
  getAllStockGroupsQuery,
  getStockGroupByIdQuery,
  insertStockGroupQuery,
  updateStockGroupQuery,
  deleteStockGroupQuery,
  getStockGroupTreeQuery
} from '../electron/db/queries/stockGroupQueries';
import {
  insertStockItemQuery,
  updateStockItemQuery,
  deleteStockItemQuery,
  getAllStockItemsQuery
} from '../electron/db/queries/stockQueries';

describe('Task 5.3: Stock Groups and Unlimited Nesting Tree', () => {
  describe('Pure Engine: Cycle Detection & Tree Builder', () => {
    it('detectStockGroupCycle correctly catches direct and transitive cycles', () => {
      const groups = [
        { id: 'g1', name: 'Electronics', parent_group_id: null },
        { id: 'g2', name: 'Mobiles', parent_group_id: 'g1' },
        { id: 'g3', name: 'Smartphones', parent_group_id: 'g2' },
        { id: 'g4', name: 'Tablets', parent_group_id: 'g1' }
      ];

      // Self-parent is cycle
      expect(detectStockGroupCycle(groups, 'g1', 'g1')).toBe(true);

      // Setting g1's parent to g2 (child) is cycle
      expect(detectStockGroupCycle(groups, 'g1', 'g2')).toBe(true);

      // Setting g1's parent to g3 (grandchild) is cycle
      expect(detectStockGroupCycle(groups, 'g1', 'g3')).toBe(true);

      // Setting g2's parent to g3 is cycle
      expect(detectStockGroupCycle(groups, 'g2', 'g3')).toBe(true);

      // Setting g3's parent to null (making it root) is valid
      expect(detectStockGroupCycle(groups, 'g3', null)).toBe(false);

      // Setting g4's parent to g2 (sibling to child of sibling) is valid
      expect(detectStockGroupCycle(groups, 'g4', 'g2')).toBe(false);
    });

    it('buildStockGroupTree rolls up items and calculates totalItemCount recursively', () => {
      const groups = [
        { id: 'g1', name: 'Electronics', parent_group_id: null },
        { id: 'g2', name: 'Mobiles', parent_group_id: 'g1' },
        { id: 'g3', name: 'Smartphones', parent_group_id: 'g2' },
        { id: 'g4', name: 'Laptops', parent_group_id: 'g1' }
      ];

      const items = [
        { id: 'i1', name: 'iPhone 15', stock_group_id: 'g3', current_qty_milli: 10000 },
        { id: 'i2', name: 'Samsung Galaxy S24', stock_group_id: 'g3', current_qty_milli: 5000 },
        { id: 'i3', name: 'Feature Phone X', stock_group_id: 'g2', current_qty_milli: 2000 },
        { id: 'i4', name: 'Dell XPS 15', stock_group_id: 'g4', current_qty_milli: 3000 },
        { id: 'i5', name: 'Generic Cable', stock_group_id: null, current_qty_milli: 50000 }
      ];

      const result = buildStockGroupTree(groups, items);
      expect(result.totalGroups).toBe(4);
      expect(result.totalItems).toBe(5);
      expect(result.ungroupedItems.length).toBe(1);
      expect(result.ungroupedItems[0].name).toBe('Generic Cable');

      expect(result.tree.length).toBe(1);
      const root = result.tree[0];
      expect(root.name).toBe('Electronics');
      // Electronics has 0 direct items, but Mobiles (3) + Laptops (1) = 4 total
      expect(root.itemCount).toBe(0);
      expect(root.totalItemCount).toBe(4);
      expect(root.children.length).toBe(2);

      const laptops = root.children.find((c) => c.name === 'Laptops')!;
      expect(laptops.itemCount).toBe(1);
      expect(laptops.totalItemCount).toBe(1);

      const mobiles = root.children.find((c) => c.name === 'Mobiles')!;
      expect(mobiles.itemCount).toBe(1); // Feature Phone X
      expect(mobiles.totalItemCount).toBe(3); // Feature Phone X + 2 smartphones
      expect(mobiles.children.length).toBe(1);

      const smartphones = mobiles.children[0];
      expect(smartphones.name).toBe('Smartphones');
      expect(smartphones.itemCount).toBe(2);
      expect(smartphones.totalItemCount).toBe(2);
      expect(smartphones.items.map((i) => i.name)).toEqual(['iPhone 15', 'Samsung Galaxy S24']);
    });
  });

  describe('Database Operations: 3-level tree, alter, and delete guards', () => {
    const testDir = path.resolve(__dirname, '../temp_test_stock_group_db');
    let db: Database.Database;
    let dbPath: string;

    beforeEach(() => {
      if (!fs.existsSync(testDir)) {
        fs.mkdirSync(testDir, { recursive: true });
      }
      dbPath = path.join(testDir, `stock_grp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}.lekha`);
      seedCompanyDatabase({
        filePath: dbPath,
        companyName: 'Gadget World',
        state: 'Karnataka',
        stateCode: '29',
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

    it('creates 3-level stock groups (Electronics -> Mobiles -> Smartphones) and assigns items', () => {
      // 1. Level 1: Electronics
      const g1 = insertStockGroupQuery(db, {
        name: 'Electronics',
        parent_group_id: null
      });
      expect(g1.id).toBeDefined();
      expect(g1.name).toBe('Electronics');
      expect(g1.parent_group_id).toBeNull();

      // 2. Level 2: Mobiles under Electronics
      const g2 = insertStockGroupQuery(db, {
        name: 'Mobiles',
        parent_group_id: g1.id
      });
      expect(g2.name).toBe('Mobiles');
      expect(g2.parent_group_id).toBe(g1.id);
      expect(g2.parent_group_name).toBe('Electronics');

      // 3. Level 3: Smartphones under Mobiles
      const g3 = insertStockGroupQuery(db, {
        name: 'Smartphones',
        parent_group_id: g2.id
      });
      expect(g3.name).toBe('Smartphones');
      expect(g3.parent_group_id).toBe(g2.id);
      expect(g3.parent_group_name).toBe('Mobiles');

      // 4. Put item in lowest level (Smartphones)
      const unit = db.prepare("SELECT id FROM units LIMIT 1").get() as { id: string };
      const item1 = insertStockItemQuery(db, {
        id: 'item_iphone',
        name: 'iPhone 15 Pro Max',
        stock_group_id: g3.id,
        unit_id: unit.id,
        hsn_code: '8517',
        gst_rate_percent: 18,
        opening_qty_milli: 10000, // 10 pcs
        opening_rate_paise: 12000000, // 1,20,000 INR
        standard_selling_rate_paise: 13500000
      });
      expect(item1.stock_group_id).toBe(g3.id);
      expect(item1.stock_group_name).toBe('Smartphones');

      // 5. Query tree from database
      const treeResult = getStockGroupTreeQuery(db);
      expect(treeResult.totalGroups).toBe(3);
      expect(treeResult.tree.length).toBe(1);

      const rootNode = treeResult.tree[0];
      expect(rootNode.name).toBe('Electronics');
      expect(rootNode.totalItemCount).toBe(1);
      expect(rootNode.children.length).toBe(1);

      const mobilesNode = rootNode.children[0];
      expect(mobilesNode.name).toBe('Mobiles');
      expect(mobilesNode.totalItemCount).toBe(1);
      expect(mobilesNode.children.length).toBe(1);

      const smartphonesNode = mobilesNode.children[0];
      expect(smartphonesNode.name).toBe('Smartphones');
      expect(smartphonesNode.itemCount).toBe(1);
      expect(smartphonesNode.items[0].name).toBe('iPhone 15 Pro Max');
    });

    it('enforces deletion safeguards: blocks deleting parent group or group with items', () => {
      const g1 = insertStockGroupQuery(db, { name: 'Hardware', parent_group_id: null });
      const g2 = insertStockGroupQuery(db, { name: 'CPUs', parent_group_id: g1.id });

      const unit = db.prepare("SELECT id FROM units LIMIT 1").get() as { id: string };
      insertStockItemQuery(db, {
        id: 'item_cpu',
        name: 'Intel Core i9',
        stock_group_id: g2.id,
        unit_id: unit.id,
        hsn_code: '8471'
      });

      // 1. Try deleting Hardware (has sub-group CPUs)
      expect(() => deleteStockGroupQuery(db, g1.id)).toThrowError(/sub-group/i);

      // 2. Try deleting CPUs (has stock item)
      expect(() => deleteStockGroupQuery(db, g2.id)).toThrowError(/stock item/i);

      // 3. Delete stock item first
      deleteStockItemQuery(db, 'item_cpu');

      // 4. Now deleting CPUs succeeds
      const delSubRes = deleteStockGroupQuery(db, g2.id);
      expect(delSubRes.success).toBe(true);

      // 5. Now deleting Hardware succeeds
      const delParentRes = deleteStockGroupQuery(db, g1.id);
      expect(delParentRes.success).toBe(true);

      // Verify no groups left
      const remaining = getAllStockGroupsQuery(db);
      expect(remaining.length).toBe(0);
    });

    it('enforces alteration rules and circular hierarchy prevention in database', () => {
      const g1 = insertStockGroupQuery(db, { name: 'Apparel', parent_group_id: null });
      const g2 = insertStockGroupQuery(db, { name: 'Footwear', parent_group_id: g1.id });
      const g3 = insertStockGroupQuery(db, { name: 'Running Shoes', parent_group_id: g2.id });

      // Cannot make a group its own parent
      expect(() => updateStockGroupQuery(db, { id: g1.id, name: 'Apparel', parent_group_id: g1.id })).toThrowError(/own parent/i);

      // Cannot make g1 a child of g2 (descendant)
      expect(() => updateStockGroupQuery(db, { id: g1.id, name: 'Apparel', parent_group_id: g2.id })).toThrowError(/Circular/i);

      // Cannot make g1 a child of g3 (grandchild)
      expect(() => updateStockGroupQuery(db, { id: g1.id, name: 'Apparel', parent_group_id: g3.id })).toThrowError(/Circular/i);

      // Can rename group
      const renamed = updateStockGroupQuery(db, { id: g2.id, name: 'Athletic Footwear', parent_group_id: g1.id });
      expect(renamed.name).toBe('Athletic Footwear');

      // Audit log records operations
      const logs = db.prepare("SELECT * FROM audit_log WHERE entity_id = ?").all(g2.id);
      expect(logs.length).toBeGreaterThanOrEqual(2); // create and update
    });
  });
});
