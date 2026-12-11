import type { SqliteDatabase } from '../types';
import type { GroupRecord } from './groupQueries';

export interface GroupSummaryLedgerItem {
  id: string;
  name: string;
  closingDebitPaise: number;
  closingCreditPaise: number;
  netBalancePaise: number;
  balanceType: 'Dr' | 'Cr';
}

export interface GroupSummaryNode {
  id: string;
  name: string;
  parentGroupId: string | null;
  nature: string;
  affectsGrossProfit: boolean;
  isSystem: boolean;
  fsLineCode: string | null;
  ledgerCount: number;
  closingDebitPaise: number;
  closingCreditPaise: number;
  netBalancePaise: number;
  balanceType: 'Dr' | 'Cr';
  children: GroupSummaryNode[];
  ledgers?: GroupSummaryLedgerItem[];
}

export function getGroupSummaryTreeQuery(db: SqliteDatabase): GroupSummaryNode[] {
  const groups = db.prepare('SELECT * FROM account_groups ORDER BY name ASC').all() as GroupRecord[];
  const ledgerRows = db
    .prepare(
      `
    SELECT l.id, l.name, l.group_id, l.opening_balance_paise, l.opening_balance_type,
      COALESCE(SUM(CASE WHEN ve.type = 'Dr' AND v.is_cancelled = 0 THEN ve.amount_paise ELSE 0 END), 0) as voucher_dr,
      COALESCE(SUM(CASE WHEN ve.type = 'Cr' AND v.is_cancelled = 0 THEN ve.amount_paise ELSE 0 END), 0) as voucher_cr
    FROM ledgers l
    LEFT JOIN voucher_entries ve ON l.id = ve.ledger_id
    LEFT JOIN vouchers v ON ve.voucher_id = v.id
    WHERE l.is_active = 1
    GROUP BY l.id ORDER BY l.name ASC
  `
    )
    .all() as any[];

  const direct = new Map<string, { dr: number; cr: number; count: number; ledgers: GroupSummaryLedgerItem[] }>();
  for (const g of groups) direct.set(g.id, { dr: 0, cr: 0, count: 0, ledgers: [] });

  for (const l of ledgerRows) {
    const entry = direct.get(l.group_id);
    if (!entry) continue;
    const dr = (l.opening_balance_type === 'Dr' ? l.opening_balance_paise : 0) + l.voucher_dr;
    const cr = (l.opening_balance_type === 'Cr' ? l.opening_balance_paise : 0) + l.voucher_cr;
    entry.dr += dr;
    entry.cr += cr;
    entry.count += 1;
    entry.ledgers.push({
      id: l.id,
      name: l.name,
      closingDebitPaise: dr,
      closingCreditPaise: cr,
      netBalancePaise: Math.abs(dr - cr),
      balanceType: dr >= cr ? 'Dr' : 'Cr'
    });
  }

  const nodeMap = new Map<string, GroupSummaryNode>();
  for (const g of groups) {
    const d = direct.get(g.id)!;
    nodeMap.set(g.id, {
      id: g.id,
      name: g.name,
      parentGroupId: g.parent_group_id || null,
      nature: g.nature,
      affectsGrossProfit: g.affects_gross_profit === 1,
      isSystem: g.is_system === 1,
      fsLineCode: g.fs_line_code || null,
      ledgerCount: d.count,
      closingDebitPaise: d.dr,
      closingCreditPaise: d.cr,
      netBalancePaise: Math.abs(d.dr - d.cr),
      balanceType: d.dr >= d.cr ? 'Dr' : 'Cr',
      children: [],
      ledgers: d.ledgers
    });
  }

  const rootNodes: GroupSummaryNode[] = [];
  for (const g of groups) {
    const node = nodeMap.get(g.id)!;
    if (g.parent_group_id && nodeMap.has(g.parent_group_id)) nodeMap.get(g.parent_group_id)!.children.push(node);
    else rootNodes.push(node);
  }

  const rollUp = (node: GroupSummaryNode): { dr: number; cr: number; count: number } => {
    let totDr = node.closingDebitPaise;
    let totCr = node.closingCreditPaise;
    let totCount = node.ledgerCount;
    for (const c of node.children) {
      const r = rollUp(c);
      totDr += r.dr;
      totCr += r.cr;
      totCount += r.count;
    }
    node.closingDebitPaise = totDr;
    node.closingCreditPaise = totCr;
    node.ledgerCount = totCount;
    node.netBalancePaise = Math.abs(totDr - totCr);
    node.balanceType = totDr >= totCr ? 'Dr' : 'Cr';
    return { dr: totDr, cr: totCr, count: totCount };
  };
  for (const r of rootNodes) rollUp(r);
  return rootNodes;
}
