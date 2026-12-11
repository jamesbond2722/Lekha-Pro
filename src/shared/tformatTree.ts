import type { ReportGroupMeta, ReportLedgerBreakdownItem } from '../../electron/engine/reports/types';
import { buildBucketSubGroupTree, type StatementSubGroupNode } from './statementTree';

export interface TFormatTreeRow {
  id: string;
  toggleKey?: string;
  label: string;
  amountPaise?: number;
  tone?: 'default' | 'muted' | 'success' | 'accent' | 'section';
  depth: number;
  hasChildren: boolean;
  isExpanded: boolean;
  bold?: boolean;
  divider?: boolean;
  ledgerName?: string;
  isOppositeBalance?: boolean;
}

export function appendTFormatBucketRows(params: {
  out: TFormatTreeRow[];
  id: string;
  label: string;
  amountPaise: number;
  items?: ReportLedgerBreakdownItem[];
  groups?: ReportGroupMeta[];
  unwrapRootName?: string;
  stopParentNames?: string[];
  expandedKeys: Set<string>;
  forceExpand: boolean;
  depth?: number;
  tone?: TFormatTreeRow['tone'];
  bold?: boolean;
  divider?: boolean;
}): void {
  const {
    out,
    id,
    label,
    amountPaise,
    items = [],
    groups = [],
    unwrapRootName,
    stopParentNames,
    expandedKeys,
    forceExpand,
    depth = 0,
    tone,
    bold,
    divider
  } = params;

  const tree = buildBucketSubGroupTree({
    ledgers: items,
    groups,
    unwrapRootName,
    stopParentNames
  });

  const hasChildren = tree.subGroups.length > 0 || tree.directLedgers.length > 0;
  const isExpanded = hasChildren && (forceExpand || expandedKeys.has(id));

  out.push({
    id,
    toggleKey: hasChildren ? id : undefined,
    label,
    amountPaise,
    tone,
    depth,
    hasChildren,
    isExpanded,
    bold,
    divider
  });

  if (!isExpanded) return;

  const walkSubGroup = (node: StatementSubGroupNode, d: number, prefix: string) => {
    const sgKey = `${prefix}:sg:${node.key}`;
    const sgHasKids = node.children.length > 0 || node.ledgers.length > 0;
    const sgOpen = sgHasKids && (forceExpand || expandedKeys.has(sgKey));

    out.push({
      id: sgKey,
      toggleKey: sgHasKids ? sgKey : undefined,
      label: node.name,
      amountPaise: node.amountPaise,
      depth: d,
      hasChildren: sgHasKids,
      isExpanded: sgOpen,
      bold: true
    });

    if (!sgOpen) return;

    for (const child of node.children) {
      walkSubGroup(child, d + 1, sgKey);
    }
    node.ledgers.forEach((l, idx) => {
      out.push({
        id: `${sgKey}:l:${idx}:${l.name}`,
        label: l.name,
        amountPaise: l.amountPaise,
        tone: 'muted',
        depth: d + 1,
        hasChildren: false,
        isExpanded: false,
        ledgerName: l.name,
        isOppositeBalance: l.isOppositeBalance
      });
    });
  };

  for (const sg of tree.subGroups) {
    walkSubGroup(sg, depth + 1, id);
  }

  tree.directLedgers.forEach((l, idx) => {
    out.push({
      id: `${id}:l:${idx}:${l.name}`,
      label: l.name,
      amountPaise: l.amountPaise,
      tone: 'muted',
      depth: depth + 1,
      hasChildren: false,
      isExpanded: false,
      ledgerName: l.name,
      isOppositeBalance: l.isOppositeBalance
    });
  });
}
