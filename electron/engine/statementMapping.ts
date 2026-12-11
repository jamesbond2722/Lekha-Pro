export interface GroupMappingInput {
  id: string;
  name: string;
  parent_group_id: string | null;
  nature: string;
  fs_line_code: string | null;
}

export interface LedgerMappingInput {
  id: string;
  name: string;
  group_id: string;
  fs_line_override?: string | null;
  msme_status?: 'NONE' | 'MICRO' | 'SMALL' | 'MEDIUM' | null;
  maturity?: 'CURRENT' | 'NON_CURRENT' | 'NA' | null;
  balancePaise?: number; // Integer paise
  balanceType?: 'Dr' | 'Cr';
}

export interface ResolvedLedgerMapping {
  ledgerId: string;
  ledgerName: string;
  groupId: string;
  groupName: string;
  baseLineCode: string | null;
  effectiveLineCode: string | null;
  isOppositeBalance: boolean;
  balancePaise: number;
  balanceType: 'Dr' | 'Cr';
}

export interface UnmappedAccount {
  id: string;
  name: string;
  type: 'ledger' | 'group';
  reason: string;
}

export interface MappingResult {
  mappings: ResolvedLedgerMapping[];
  unmappedAccounts: UnmappedAccount[];
  lineBalances: Record<string, { drPaise: number; crPaise: number; netPaise: number }>;
  trialBalanceTotalPaise: { dr: number; cr: number };
}

/**
 * Resolves fs_line_code by traversing group inheritance tree
 */
export function resolveGroupLineCode(
  groupId: string,
  groupsMap: Map<string, GroupMappingInput>,
  visited: Set<string> = new Set()
): string | null {
  if (visited.has(groupId)) return null; // Avoid circular reference
  visited.add(groupId);

  const group = groupsMap.get(groupId);
  if (!group) return null;

  if (group.fs_line_code) {
    return group.fs_line_code;
  }

  if (group.parent_group_id) {
    return resolveGroupLineCode(group.parent_group_id, groupsMap, visited);
  }

  return null;
}

/**
 * Resolves base statement line for a ledger before checking opposite balance
 */
export function resolveLedgerBaseLineCode(
  ledger: LedgerMappingInput,
  groupsMap: Map<string, GroupMappingInput>
): string | null {
  // 1. Explicit override on ledger
  if (ledger.fs_line_override) {
    return ledger.fs_line_override;
  }

  const group = groupsMap.get(ledger.group_id);
  const groupLine = resolveGroupLineCode(ledger.group_id, groupsMap);

  // 2. MSME status override for creditors
  if (
    groupLine &&
    (groupLine === 'BS.L.C.TP.OTH' || group?.name === 'Sundry Creditors') &&
    ledger.msme_status &&
    ledger.msme_status !== 'NONE'
  ) {
    return 'BS.L.C.TP.MSME';
  }

  return groupLine;
}

/**
 * Applies Rule 4: Opposite-balance rule ledger-by-ledger
 */
export function applyOppositeBalanceRule(
  baseLineCode: string | null,
  group: GroupMappingInput | undefined,
  balanceType: 'Dr' | 'Cr',
  balancePaise: number
): { effectiveLineCode: string | null; isOppositeBalance: boolean } {
  if (!baseLineCode || balancePaise === 0) {
    return { effectiveLineCode: baseLineCode, isOppositeBalance: false };
  }

  const groupName = group?.name || '';

  // 1. Sundry Debtors: normal is Dr. If Cr -> Other current liabilities (advances from customers)
  if (baseLineCode === 'BS.A.C.TR' || groupName === 'Sundry Debtors') {
    if (balanceType === 'Cr') {
      return { effectiveLineCode: 'BS.L.C.OTH', isOppositeBalance: true };
    }
  }

  // 2. Sundry Creditors: normal is Cr. If Dr -> Other current assets (advances to suppliers)
  if (
    baseLineCode === 'BS.L.C.TP.OTH' ||
    baseLineCode === 'BS.L.C.TP.MSME' ||
    groupName === 'Sundry Creditors'
  ) {
    if (balanceType === 'Dr') {
      return { effectiveLineCode: 'BS.A.C.OTH', isOppositeBalance: true };
    }
  }

  // 3. Bank Accounts: normal is Dr. If Cr -> Short-term borrowings (bank overdraft)
  if (
    baseLineCode === 'BS.A.C.CASH' &&
    (group?.id === 'grp_bank_accounts' || (groupName.includes('Bank') && !groupName.includes('OD')))
  ) {
    if (balanceType === 'Cr') {
      return { effectiveLineCode: 'BS.L.C.BOR', isOppositeBalance: true };
    }
  }

  // 4. Duties & Taxes: normal is Cr. If Dr -> Other current assets (GST input credit / revenue balances)
  if (baseLineCode === 'BS.L.C.OTH' && (groupName === 'Duties & Taxes' || group?.nature === 'Liability')) {
    if (balanceType === 'Dr') {
      return { effectiveLineCode: 'BS.A.C.OTH', isOppositeBalance: true };
    }
  }

  return { effectiveLineCode: baseLineCode, isOppositeBalance: false };
}

/**
 * Evaluates full mapping for ledgers and groups, checks validity, and aggregates balances
 */
export function mapLedgersToStatementLines(
  ledgers: LedgerMappingInput[],
  groups: GroupMappingInput[],
  validFormatLineCodes?: Set<string>
): MappingResult {
  const groupsMap = new Map<string, GroupMappingInput>();
  for (const g of groups) {
    groupsMap.set(g.id, g);
  }

  const mappings: ResolvedLedgerMapping[] = [];
  const unmappedAccounts: UnmappedAccount[] = [];
  const lineBalances: Record<string, { drPaise: number; crPaise: number; netPaise: number }> = {};
  let totalDr = 0;
  let totalCr = 0;

  for (const l of ledgers) {
    const balPaise = Math.abs(Math.round(l.balancePaise || 0));
    const balType = l.balanceType || 'Dr';

    if (balType === 'Dr') totalDr += balPaise;
    else totalCr += balPaise;

    const group = groupsMap.get(l.group_id);
    const groupName = group?.name || 'Unknown Group';
    const baseLine = resolveLedgerBaseLineCode(l, groupsMap);
    const { effectiveLineCode, isOppositeBalance } = applyOppositeBalanceRule(
      baseLine,
      group,
      balType,
      balPaise
    );

    mappings.push({
      ledgerId: l.id,
      ledgerName: l.name,
      groupId: l.group_id,
      groupName,
      baseLineCode: baseLine,
      effectiveLineCode,
      isOppositeBalance,
      balancePaise: balPaise,
      balanceType: balType
    });

    if (!effectiveLineCode || (validFormatLineCodes && !validFormatLineCodes.has(effectiveLineCode))) {
      unmappedAccounts.push({
        id: l.id,
        name: l.name,
        type: 'ledger',
        reason: groupName === 'Suspense A/c'
          ? 'Ledger under Suspense A/c must be cleared before year-end'
          : `No valid statement line found (group: ${groupName})`
      });
    } else {
      if (!lineBalances[effectiveLineCode]) {
        lineBalances[effectiveLineCode] = { drPaise: 0, crPaise: 0, netPaise: 0 };
      }
      if (balType === 'Dr') {
        lineBalances[effectiveLineCode].drPaise += balPaise;
      } else {
        lineBalances[effectiveLineCode].crPaise += balPaise;
      }
      lineBalances[effectiveLineCode].netPaise =
        lineBalances[effectiveLineCode].drPaise - lineBalances[effectiveLineCode].crPaise;
    }
  }

  return {
    mappings,
    unmappedAccounts,
    lineBalances,
    trialBalanceTotalPaise: { dr: totalDr, cr: totalCr }
  };
}
