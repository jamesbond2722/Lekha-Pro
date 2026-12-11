import type { SqliteDatabase } from '../types';
import { getBudgetVsActual } from './costCentreEngine';

export interface BudgetSummaryRow {
  id: string;
  scope: 'group' | 'ledger' | 'cost_centre';
  refId: string;
  targetName: string;
  fyId: string;
  period: string;
  budgetedPaise: number;
  actualPaise: number;
  variancePaise: number;
  utilizationPct: number;
}

export function listBudgetsWithActuals(
  db: SqliteDatabase,
  fyId?: string
): BudgetSummaryRow[] {
  const rows = (
    fyId
      ? db.prepare('SELECT * FROM budgets WHERE fy_id = ? ORDER BY scope ASC, period DESC').all(fyId)
      : db.prepare('SELECT * FROM budgets ORDER BY fy_id DESC, scope ASC, period DESC').all()
  ) as Array<{
    id: string;
    scope: 'group' | 'ledger' | 'cost_centre';
    ref_id: string;
    fy_id: string;
    period: string;
    amount_paise: number;
  }>;

  const groupNames = new Map<string, string>(
    (db.prepare('SELECT id, name FROM account_groups').all() as Array<{ id: string; name: string }>)
      .map((r) => [r.id, r.name])
  );
  const ledgerNames = new Map<string, string>(
    (db.prepare('SELECT id, name FROM ledgers').all() as Array<{ id: string; name: string }>)
      .map((r) => [r.id, r.name])
  );
  const ccNames = new Map<string, string>(
    (db.prepare('SELECT id, name FROM cost_centres').all() as Array<{ id: string; name: string }>)
      .map((r) => [r.id, r.name])
  );

  return rows.map((r) => {
    const { actualPaise } = getBudgetVsActual(db, {
      scope: r.scope,
      refId: r.ref_id,
      fyId: r.fy_id
    });
    const budgetedPaise = r.amount_paise || 0;
    const variancePaise = budgetedPaise - actualPaise;
    const utilizationPct =
      budgetedPaise > 0 ? Math.round((actualPaise * 1000) / budgetedPaise) / 10 : 0;

    const targetName =
      r.scope === 'group'
        ? groupNames.get(r.ref_id) || r.ref_id
        : r.scope === 'ledger'
          ? ledgerNames.get(r.ref_id) || r.ref_id
          : ccNames.get(r.ref_id) || r.ref_id;

    return {
      id: r.id,
      scope: r.scope,
      refId: r.ref_id,
      targetName,
      fyId: r.fy_id,
      period: r.period,
      budgetedPaise,
      actualPaise,
      variancePaise,
      utilizationPct
    };
  });
}

export function deleteBudget(db: SqliteDatabase, id: string): { deleted: boolean } {
  const res = db.prepare('DELETE FROM budgets WHERE id = ?').run(id);
  return { deleted: (res?.changes || 0) > 0 };
}
