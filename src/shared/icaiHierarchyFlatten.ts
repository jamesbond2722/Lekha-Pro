import type { IcaiReportLine } from '../../electron/engine/reports/icaiReports';
import type { ReportGroupMeta, ReportLedgerBreakdownItem } from '../../electron/engine/reports/types';
import { buildBucketSubGroupTree, type StatementSubGroupNode } from './statementTree';

export type IcaiHierarchyRow =
  | {
      kind: 'line';
      key: string;
      toggleKey: string;
      line: IcaiReportLine;
      depth: number;
      hasChildren: boolean;
      isExpanded: boolean;
      parentKey: string | null;
      text: string;
    }
  | {
      kind: 'subgroup';
      key: string;
      toggleKey: string;
      line: IcaiReportLine;
      node: StatementSubGroupNode;
      depth: number;
      hasChildren: boolean;
      isExpanded: boolean;
      parentKey: string;
      text: string;
    }
  | {
      kind: 'ledger';
      key: string;
      line: IcaiReportLine;
      ledger: ReportLedgerBreakdownItem;
      depth: number;
      parentKey: string;
      text: string;
    };

export function flattenIcaiHierarchy(params: {
  lines: IcaiReportLine[];
  groups?: ReportGroupMeta[];
  expandedKeys: Set<string>;
  forceAllExpanded: boolean;
  showZeroLines: boolean;
  filterZero?: boolean;
}): IcaiHierarchyRow[] {
  const { lines, groups, expandedKeys, forceAllExpanded, showZeroLines, filterZero = true } = params;

  const isLineVisible = (line: IcaiReportLine) => {
    if (!filterZero || showZeroLines) return true;
    if (line.isHeader || line.isTotal) return true;
    return line.currentAmountPaise !== 0 || line.previousAmountPaise !== 0;
  };

  const visibleLines = lines.filter(isLineVisible);
  const lineSet = new Set(visibleLines.map((l) => l.lineCode));
  const childrenMap = new Map<string, IcaiReportLine[]>();
  const roots: IcaiReportLine[] = [];

  for (const line of visibleLines) {
    if (line.parentLineCode && lineSet.has(line.parentLineCode)) {
      if (!childrenMap.has(line.parentLineCode)) childrenMap.set(line.parentLineCode, []);
      childrenMap.get(line.parentLineCode)!.push(line);
    } else {
      roots.push(line);
    }
  }

  const out: IcaiHierarchyRow[] = [];

  const isKeyExpanded = (k1: string, k2?: string) =>
    forceAllExpanded || expandedKeys.has(k1) || (k2 ? expandedKeys.has(k2) : false);

  const walkSubGroup = (
    node: StatementSubGroupNode,
    line: IcaiReportLine,
    depth: number,
    parentRowKey: string
  ) => {
    const toggleKey = `sg:${line.lineCode}:${node.key}`;
    const rowKey = toggleKey;
    const hasChildren = node.children.length > 0 || node.ledgers.length > 0;
    const isExpanded = isKeyExpanded(toggleKey);

    out.push({
      kind: 'subgroup',
      key: rowKey,
      toggleKey,
      line,
      node,
      depth,
      hasChildren,
      isExpanded,
      parentKey: parentRowKey,
      text: node.name
    });

    if (isExpanded) {
      for (const child of node.children) {
        walkSubGroup(child, line, depth + 1, rowKey);
      }
      node.ledgers.forEach((ledger, idx) => {
        out.push({
          kind: 'ledger',
          key: `ldg:${line.lineCode}:${node.key}:${idx}:${ledger.name}`,
          line,
          ledger,
          depth: depth + 1,
          parentKey: rowKey,
          text: ledger.name
        });
      });
    }
  };

  const walkLine = (line: IcaiReportLine, depth: number, parentRowKey: string | null) => {
    const childLines = childrenMap.get(line.lineCode) || [];
    const bucketTree = buildBucketSubGroupTree({
      ledgers: line.ledgers || [],
      groups,
      bucketLineCode: line.lineCode
    });
    const hasChildren =
      childLines.length > 0 ||
      bucketTree.subGroups.length > 0 ||
      bucketTree.directLedgers.length > 0;
    const rowKey = `ln:${line.lineCode}`;
    const isExpanded = isKeyExpanded(line.lineCode, rowKey);

    out.push({
      kind: 'line',
      key: rowKey,
      toggleKey: line.lineCode,
      line,
      depth,
      hasChildren,
      isExpanded,
      parentKey: parentRowKey,
      text: line.label
    });

    if (isExpanded) {
      for (const child of childLines) {
        walkLine(child, depth + 1, rowKey);
      }
      for (const sg of bucketTree.subGroups) {
        walkSubGroup(sg, line, depth + 1, rowKey);
      }
      bucketTree.directLedgers.forEach((ledger, idx) => {
        out.push({
          kind: 'ledger',
          key: `ldg:${line.lineCode}:direct:${idx}:${ledger.name}`,
          line,
          ledger,
          depth: depth + 1,
          parentKey: rowKey,
          text: ledger.name
        });
      });
    }
  };

  for (const r of roots) walkLine(r, 0, null);
  return out;
}

export function collectIcaiExpandableKeys(lines: IcaiReportLine[], groups?: ReportGroupMeta[]): string[] {
  const keys: string[] = [];
  for (const l of lines) keys.push(l.lineCode);
  const rows = flattenIcaiHierarchy({
    lines,
    groups,
    expandedKeys: new Set(),
    forceAllExpanded: true,
    showZeroLines: true
  });
  for (const r of rows) {
    if (r.kind === 'subgroup') keys.push(r.toggleKey);
  }
  return Array.from(new Set(keys));
}
