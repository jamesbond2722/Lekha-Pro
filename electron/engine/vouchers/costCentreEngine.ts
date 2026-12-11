import type { SqliteDatabase } from '../types';
import { ensureFinancialYearForDate } from '../fyHelper';

export interface CostCategoryRecord {
  id: string;
  name: string;
  allocate_revenue: number;
  allocate_non_revenue: number;
}

export interface CostCentreRecord {
  id: string;
  category_id: string;
  parent_id?: string | null;
  name: string;
  kind: 'cost' | 'project' | 'branch' | 'fund' | 'class' | 'department' | 'vehicle';
}

export function createCostCategory(
  db: SqliteDatabase,
  opts: { name: string; allocateRevenue?: boolean; allocateNonRevenue?: boolean }
): CostCategoryRecord {
  const id = `ccat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO cost_categories (id, name, allocate_revenue, allocate_non_revenue, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    id,
    opts.name,
    opts.allocateRevenue === false ? 0 : 1,
    opts.allocateNonRevenue ? 1 : 0,
    now,
    now
  );

  return db.prepare(`SELECT * FROM cost_categories WHERE id = ?`).get(id) as CostCategoryRecord;
}

export function ensureDefaultCostCategory(db: SqliteDatabase): CostCategoryRecord {
  const existing = db.prepare('SELECT * FROM cost_categories ORDER BY created_at ASC LIMIT 1').get() as CostCategoryRecord | undefined;
  if (existing) return existing;
  return createCostCategory(db, { name: 'Primary Cost Category', allocateRevenue: true, allocateNonRevenue: false });
}

export function listCostCategories(db: SqliteDatabase): CostCategoryRecord[] {
  return db.prepare('SELECT * FROM cost_categories ORDER BY name ASC').all() as CostCategoryRecord[];
}

export function listCostCentres(db: SqliteDatabase): Array<CostCentreRecord & { category_name: string }> {
  return db.prepare(`
    SELECT cc.*, cat.name as category_name
    FROM cost_centres cc
    JOIN cost_categories cat ON cc.category_id = cat.id
    ORDER BY cat.name ASC, cc.name ASC
  `).all() as Array<CostCentreRecord & { category_name: string }>;
}

export function createCostCentre(
  db: SqliteDatabase,
  opts: {
    categoryId?: string;
    parentId?: string | null;
    name: string;
    kind?: 'cost' | 'project' | 'branch' | 'fund' | 'class' | 'department' | 'vehicle';
  }
): CostCentreRecord {
  const catId = opts.categoryId?.trim() ? opts.categoryId : ensureDefaultCostCategory(db).id;
  const id = `cc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO cost_centres (id, category_id, parent_id, name, kind, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    catId,
    opts.parentId ?? null,
    opts.name,
    opts.kind || 'cost',
    now,
    now
  );

  return db.prepare(`SELECT * FROM cost_centres WHERE id = ?`).get(id) as CostCentreRecord;
}

export function recordEntryCostCentres(
  db: SqliteDatabase,
  entryId: string,
  allocations: Array<{ costCentreId: string; amountPaise: number }>
): void {
  const stmt = db.prepare(`
    INSERT INTO voucher_entry_costcentres (id, entry_id, cost_centre_id, amount_paise, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const now = new Date().toISOString();
  for (const alloc of allocations) {
    if (alloc.amountPaise <= 0) continue;
    const id = `vecc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    stmt.run(id, entryId, alloc.costCentreId, alloc.amountPaise, now, now);
  }
}

export function getCostCentreSummary(
  db: SqliteDatabase,
  opts?: { categoryId?: string; fromDate?: string; toDate?: string }
): any[] {
  let sql = `
    SELECT cc.id, cc.name, cc.kind, cat.name as category_name, SUM(vecc.amount_paise) as total_amount_paise
    FROM cost_centres cc
    JOIN cost_categories cat ON cc.category_id = cat.id
    JOIN voucher_entry_costcentres vecc ON cc.id = vecc.cost_centre_id
    JOIN voucher_entries ve ON vecc.entry_id = ve.id
    JOIN vouchers v ON ve.voucher_id = v.id
    WHERE v.is_cancelled = 0 AND v.is_optional = 0
  `;
  const params: any[] = [];

  if (opts?.categoryId) {
    sql += ' AND cc.category_id = ?';
    params.push(opts.categoryId);
  }
  if (opts?.fromDate) {
    sql += ' AND v.date >= ?';
    params.push(opts.fromDate);
  }
  if (opts?.toDate) {
    sql += ' AND v.date <= ?';
    params.push(opts.toDate);
  }

  sql += ' GROUP BY cc.id ORDER BY cat.name ASC, cc.name ASC';
  return db.prepare(sql).all(...params);
}

export function setBudget(
  db: SqliteDatabase,
  opts: {
    scope: 'group' | 'ledger' | 'cost_centre';
    refId: string;
    fyId: string;
    period: string;
    amountPaise: number;
  }
): void {
  const existingFy = db.prepare('SELECT id FROM financial_years WHERE id = ?').get(opts.fyId);
  if (!existingFy) {
    const match = opts.fyId.match(/^fy_(\d{4})_/);
    if (match) {
      ensureFinancialYearForDate(db, `${match[1]}-04-01`);
    } else {
      db.prepare(`
        INSERT OR IGNORE INTO financial_years (id, label, start_date, end_date, status, created_at, updated_at)
        VALUES (?, ?, '2026-04-01', '2027-03-31', 'open', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `).run(opts.fyId, opts.fyId);
    }
  }

  const id = `bgt_${opts.scope}_${opts.refId}_${opts.fyId}_${opts.period}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO budgets (id, scope, ref_id, fy_id, period, amount_paise, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      amount_paise = excluded.amount_paise,
      updated_at = excluded.updated_at
  `).run(id, opts.scope, opts.refId, opts.fyId, opts.period, Math.round(opts.amountPaise), now, now);
}

export function getBudgetVsActual(
  db: SqliteDatabase,
  opts: { scope: 'group' | 'ledger' | 'cost_centre'; refId: string; fyId: string }
): { budgetedPaise: number; actualPaise: number; variancePaise: number } {
  const budget = db.prepare(`
    SELECT SUM(amount_paise) as total_budget
    FROM budgets
    WHERE scope = ? AND ref_id = ? AND fy_id = ?
  `).get(opts.scope, opts.refId, opts.fyId) as any;

  const budgetedPaise = budget?.total_budget || 0;
  let actualPaise = 0;

  if (opts.scope === 'cost_centre') {
    const act = db.prepare(`
      SELECT SUM(vecc.amount_paise) as total_actual
      FROM voucher_entry_costcentres vecc
      JOIN voucher_entries ve ON vecc.entry_id = ve.id
      JOIN vouchers v ON ve.voucher_id = v.id
      WHERE vecc.cost_centre_id = ? AND v.is_cancelled = 0
    `).get(opts.refId) as any;
    actualPaise = act?.total_actual || 0;
  } else if (opts.scope === 'ledger') {
    const act = db.prepare(`
      SELECT SUM(ve.amount_paise) as total_actual
      FROM voucher_entries ve
      JOIN vouchers v ON ve.voucher_id = v.id
      WHERE ve.ledger_id = ? AND v.is_cancelled = 0
    `).get(opts.refId) as any;
    actualPaise = act?.total_actual || 0;
  } else if (opts.scope === 'group') {
    const act = db.prepare(`
      SELECT SUM(ve.amount_paise) as total_actual
      FROM voucher_entries ve
      JOIN ledgers l ON ve.ledger_id = l.id
      JOIN vouchers v ON ve.voucher_id = v.id
      WHERE l.group_id = ? AND v.is_cancelled = 0
    `).get(opts.refId) as any;
    actualPaise = act?.total_actual || 0;
  }

  return {
    budgetedPaise,
    actualPaise,
    variancePaise: budgetedPaise - actualPaise
  };
}
