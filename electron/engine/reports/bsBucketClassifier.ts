import type { GroupMappingInput } from '../statementMapping';

export interface BsGroupChainRow extends GroupMappingInput {
  affects_gross_profit?: number;
}

export type BsBucketKey =
  | 'capital'
  | 'loans'
  | 'creditors'
  | 'duties'
  | 'fixedAssets'
  | 'investments'
  | 'debtors'
  | 'bank'
  | 'cash'
  | 'otherLiabilities'
  | 'otherAssets';

const CAPITAL_LINES = new Set([
  'BS.L.OF',
  'BS.L.OF.CAP',
  'BS.L.OF.CUR',
  'BS.L.OF.RES',
  'SCH3.BS.L.SHARE_CAP',
  'SCH3.BS.L.RES_SURPLUS',
  'TR.BS.L.CORPUS',
  'TR.BS.L.GEN_FUND',
  'SOC.BS.L.MEMCAP',
  'SOC.BS.L.RESERVE',
  'SOC.BS.L.GEN'
]);

const CREDITOR_LINES = new Set(['BS.L.C.TP', 'BS.L.C.TP.MSME', 'BS.L.C.TP.OTH', 'SCH3.BS.L.C_TP']);

const LOAN_LINES = new Set([
  'BS.L.NC.BOR',
  'BS.L.NC.PBOR',
  'BS.L.C.BOR',
  'SCH3.BS.L.NC_BORR',
  'SCH3.BS.L.C_BORR',
  'TR.BS.L.BORR',
  'SOC.BS.L.BORR'
]);

const FIXED_ASSET_LINES = new Set([
  'BS.A.NC.PPE',
  'BS.A.NC.INT',
  'BS.A.NC.CWIP',
  'BS.A.NC.IAUD',
  'SCH3.BS.A.PPE',
  'SCH3.BS.A.CWIP',
  'TR.BS.A.FIX',
  'SOC.BS.A.FIX'
]);

const INVESTMENT_LINES = new Set([
  'BS.A.NC.INV',
  'BS.A.C.CINV',
  'SCH3.BS.A.NC_INV',
  'TR.BS.A.INV',
  'SOC.BS.A.INV'
]);

const DEBTOR_LINES = new Set(['BS.A.C.TR', 'SCH3.BS.A.TR']);
const CASH_BANK_LINES = new Set(['BS.A.C.CASH', 'SCH3.BS.A.CASH', 'SOC.BS.A.CASH']);

export function collectGroupAncestorMeta(
  groupId: string,
  map: Map<string, BsGroupChainRow>
): { ids: Set<string>; namesLower: string[] } {
  const ids = new Set<string>();
  const namesLower: string[] = [];
  let currId: string | null = groupId;
  while (currId && !ids.has(currId)) {
    ids.add(currId);
    const grp = map.get(currId);
    if (!grp) break;
    namesLower.push(grp.name.toLowerCase());
    currId = grp.parent_group_id;
  }
  return { ids, namesLower };
}

/**
 * Classifies a ledger into a horizontal Balance Sheet bucket primarily by its
 * statement line mapping (`fs_line_code` / override) and accounting nature,
 * falling back to group chain names only when unmapped (e.g. legacy fixtures)
 * or when two T-format rows share a statement line (e.g. Cash vs Bank, Duties vs Other Current Liabilities).
 */
export function classifyBalanceSheetBucket(params: {
  groupId: string;
  ledgerName: string;
  nature: string;
  effectiveLineCode: string | null;
  isTaxLedger: number;
  groupsMap: Map<string, BsGroupChainRow>;
}): BsBucketKey {
  const { groupId, ledgerName, nature, effectiveLineCode, isTaxLedger, groupsMap } = params;
  const { ids, namesLower } = collectGroupAncestorMeta(groupId, groupsMap);
  const has = (needle: string) => namesLower.some((n) => n.includes(needle));
  const ledgerLower = ledgerName.toLowerCase();

  const isDuties =
    isTaxLedger === 1 ||
    ids.has('grp_duties___taxes') ||
    ids.has('grp_duties_taxes') ||
    has('duties') ||
    has('tax');

  if (effectiveLineCode) {
    if (CAPITAL_LINES.has(effectiveLineCode)) return 'capital';
    if (CREDITOR_LINES.has(effectiveLineCode)) return 'creditors';
    if (LOAN_LINES.has(effectiveLineCode)) return 'loans';
    if (FIXED_ASSET_LINES.has(effectiveLineCode)) return 'fixedAssets';
    if (INVESTMENT_LINES.has(effectiveLineCode)) {
      if (effectiveLineCode === 'SCH3.BS.A.NC_INV' && (has('deposit') || has('loan'))) {
        return 'otherAssets';
      }
      return 'investments';
    }
    if (DEBTOR_LINES.has(effectiveLineCode)) return 'debtors';
    if (CASH_BANK_LINES.has(effectiveLineCode)) {
      if (ids.has('grp_cash_in_hand') || has('cash') || (!ids.has('grp_bank_accounts') && !has('bank') && ledgerLower.includes('cash'))) {
        return 'cash';
      }
      return 'bank';
    }
    if (isDuties && nature === 'Liability') return 'duties';
    if (effectiveLineCode.startsWith('BS.L.') || effectiveLineCode.includes('.BS.L.')) {
      return 'otherLiabilities';
    }
    if (effectiveLineCode.startsWith('BS.A.') || effectiveLineCode.includes('.BS.A.')) {
      return 'otherAssets';
    }
  }

  // Fallback for minimal fixtures without fs_line_code
  if (has('capital') || has('drawing') || has('reserves') || has('surplus')) return 'capital';
  if (has('loan') && nature === 'Liability') return 'loans';
  if (has('creditor')) return 'creditors';
  if (isDuties) return 'duties';
  if (has('fixed asset')) return 'fixedAssets';
  if (has('investment')) return 'investments';
  if (has('debtor')) return 'debtors';
  if (has('bank od') || has('bank occ')) return 'loans';
  if (has('bank')) return 'bank';
  if (has('cash')) return 'cash';
  return nature === 'Liability' ? 'otherLiabilities' : 'otherAssets';
}
