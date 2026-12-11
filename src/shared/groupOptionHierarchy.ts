import type { AccountGroup } from '../types';
import type { SearchableOption } from '../components/common/SearchableSelect';
import { STATEMENT_LINE_LABELS } from '../utils/statementLines';

export const PRIMARY_PARENT_SENTINEL = '__PRIMARY__';

export interface DbStatementLineItem {
  lineCode: string;
  label: string;
  section: string;
  nature: 'Asset' | 'Liability' | 'Income' | 'Expense';
  formatCode: string;
}

export function getDescendantGroupIdSet(groups: AccountGroup[], rootId: string): Set<string> {
  const byParent = new Map<string, string[]>();
  for (const g of groups) {
    const pid = g.parentGroupId ?? (g as any).parent_group_id ?? null;
    if (!pid) continue;
    if (!byParent.has(pid)) byParent.set(pid, []);
    byParent.get(pid)!.push(g.id);
  }
  const excluded = new Set<string>([rootId]);
  const queue = [...(byParent.get(rootId) || [])];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (excluded.has(id)) continue;
    excluded.add(id);
    for (const cid of byParent.get(id) || []) queue.push(cid);
  }
  return excluded;
}

export function buildHierarchicalGroupOptions(params: {
  groups: AccountGroup[];
  tm: (name: string, localName?: string) => string;
  tr: (s: string) => string;
  excludeSubtreeOfId?: string;
  includePrimaryOption?: boolean;
}): SearchableOption[] {
  const { groups, tm, tr, excludeSubtreeOfId, includePrimaryOption } = params;
  const excludedIds = excludeSubtreeOfId ? getDescendantGroupIdSet(groups, excludeSubtreeOfId) : new Set<string>();
  const allowed = groups.filter((g) => !excludedIds.has(g.id));

  const byId = new Map<string, AccountGroup>(allowed.map((g) => [g.id, g]));
  const childrenMap = new Map<string, AccountGroup[]>();
  const roots: AccountGroup[] = [];

  for (const g of allowed) {
    const pid = g.parentGroupId ?? (g as any).parent_group_id ?? null;
    if (pid && byId.has(pid)) {
      if (!childrenMap.has(pid)) childrenMap.set(pid, []);
      childrenMap.get(pid)!.push(g);
    } else {
      roots.push(g);
    }
  }

  const byName = (a: AccountGroup, b: AccountGroup) => a.name.localeCompare(b.name);
  roots.sort(byName);
  for (const list of childrenMap.values()) list.sort(byName);

  const options: SearchableOption[] = [];
  if (includePrimaryOption) {
    options.push({
      id: PRIMARY_PARENT_SENTINEL,
      label: tr('None — Top-Level (Primary) Group'),
      subLabel: tr('Independent main heading'),
      badge: tr('Primary'),
      searchText: 'none primary top level independent root'
    });
  }

  const walk = (node: AccountGroup, depth: number, ancestorPath: string[]) => {
    const loc = tm(node.name, node.localName);
    const prefix = depth > 0 ? `${'  '.repeat(depth - 1)}↳ ` : '';
    options.push({
      id: node.id,
      label: `${prefix}${loc}`,
      subLabel: ancestorPath.length > 0 ? ancestorPath.join(' › ') : undefined,
      badge: tr(node.nature),
      searchText: `${node.name} ${loc} ${node.nature} ${ancestorPath.join(' ')}`
    });
    const children = childrenMap.get(node.id) || [];
    for (const c of children) walk(c, depth + 1, [...ancestorPath, loc]);
  };

  for (const r of roots) walk(r, 0, []);
  return options;
}

export function getFallbackStatementLines(nature: string): Array<{ lineCode: string; label: string; statement: string }> {
  const HEADER_CODES = new Set(['BS.L.OF', 'BS.L.NC', 'BS.L.C', 'BS.A.NC', 'BS.A.C', 'PL.III.TOT', 'PL.IV.TOT', 'PL.V', 'PL.XV', 'PL.XI']);
  return Object.entries(STATEMENT_LINE_LABELS)
    .filter(([code]) => {
      if (code.endsWith('.TOT') || HEADER_CODES.has(code)) return false;
      if (nature === 'Asset') return code.startsWith('BS.A.');
      if (nature === 'Liability') return code.startsWith('BS.L.');
      if (nature === 'Income') return code.startsWith('PL.I.') || code.startsWith('PL.II.');
      return code.startsWith('PL.IV.') || code.startsWith('PL.X.') || code.startsWith('PL.XII');
    })
    .map(([lineCode, info]) => ({ lineCode, label: info.label, statement: info.statement }));
}

export function pickDefaultLineForNature(
  nature: 'Asset' | 'Liability' | 'Income' | 'Expense',
  affectsGrossProfit: boolean,
  availableLines: Array<{ lineCode: string; nature?: string }>
): string | null {
  const preferredOrder =
    nature === 'Asset'
      ? ['BS.A.C.OTH', 'BS.A.NC.OTH', 'SCH3.BS.A.ST_LOANS', 'TR.BS.A.CURR', 'SOC.BS.A.OTH']
      : nature === 'Liability'
      ? ['BS.L.C.OTH', 'BS.L.NC.OTH', 'SCH3.BS.L.C_OTH', 'TR.BS.L.CURR', 'SOC.BS.L.CURR']
      : nature === 'Income'
      ? affectsGrossProfit
        ? ['PL.I.REV', 'SCH3.PL.REV', 'TR.IE.INC.OTH', 'SOC.IE.INC.MAINT']
        : ['PL.II.OI', 'SCH3.PL.OTH_INC', 'TR.IE.INC.INV', 'SOC.IE.INC.INT']
      : affectsGrossProfit
      ? ['PL.IV.COGS', 'SCH3.PL.COGS', 'TR.IE.EXP.CHARITABLE', 'SOC.IE.EXP.REP']
      : ['PL.IV.OTH', 'SCH3.PL.OTH_EXP', 'TR.IE.EXP.ADM', 'SOC.IE.EXP.ADM'];

  const set = new Set(availableLines.map((l) => l.lineCode));
  for (const code of preferredOrder) {
    if (set.has(code)) return code;
  }
  const firstMatching = availableLines.find((l) => !l.nature || l.nature === nature);
  return firstMatching?.lineCode || preferredOrder[0] || null;
}
