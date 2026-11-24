/**
 * Which ledgers each voucher field may offer (Design D6.1 in docs/MASTER_PROMPT.md).
 *
 * The rules are DATA, not scattered if-statements, so the accountant can correct
 * the table in one place. Group names must be the real names from
 * electron/templates/coa/base_groups.json; a test fails on a typo.
 *
 * Sub-groups count: a ledger under "Secured Loans" inherits the "Loans (Liability)"
 * rule because its group chain is walked up to the top.
 */

export type PickerField = 'line' | 'account' | 'particulars' | 'party' | 'sales' | 'purchase' | 'tax' | 'charges';

export interface PickerLedgerLike {
  id: string;
  name: string;
  groupId?: string;
  groupName?: string;
  isActive?: boolean;
  isReserved?: boolean;
}

export interface PickerGroupLike {
  id: string;
  name: string;
  parentGroupId?: string | null;
}

export interface PickerRule {
  voucherType: string;
  field: PickerField;
  /** Offer only ledgers whose group (or a parent group) is named here. */
  allow: string[];
  /** Never offer these, even if allowed by a parent group. */
  hide?: string[];
}

const MONEY = ['Bank Accounts', 'Cash-in-Hand', 'Bank OD A/c'];
const PARTIES = ['Sundry Debtors', 'Sundry Creditors'];
const EXPENSES = ['Direct Expenses', 'Indirect Expenses'];
const INCOMES = ['Direct Incomes', 'Indirect Incomes'];
const DUTIES = ['Duties & Taxes'];
const ASSETS = ['Fixed Assets', 'Deposits (Asset)', 'Loans & Advances (Asset)', 'Investments'];
const LIABILITIES = [
  'Loans (Liability)',
  'Secured Loans',
  'Unsecured Loans',
  'Provisions',
  'Capital Account',
  'Reserves & Surplus',
  'Current Liabilities'
];
const SALES = ['Sales Accounts'];
const PURCHASE = ['Purchase Accounts'];

/** Everything a Journal may touch, before cash and bank are hidden. */
const JOURNAL_GROUPS = [
  ...PARTIES,
  ...EXPENSES,
  ...INCOMES,
  ...DUTIES,
  ...ASSETS,
  ...LIABILITIES,
  ...SALES,
  ...PURCHASE,
  'Current Assets',
  'Stock-in-Hand',
  'Misc. Expenses (Asset)',
  'Branch / Divisions',
  'Suspense A/c'
];

export const PICKER_RULES: PickerRule[] = [
  // Money moving between two of your own accounts.
  { voucherType: 'Contra', field: 'line', allow: MONEY },

  // Payment: money out of a bank or cash account...
  { voucherType: 'Payment', field: 'account', allow: MONEY },
  // ...to a party, an expense, a tax, a loan or an asset. Never Sales or Purchase.
  {
    voucherType: 'Payment',
    field: 'particulars',
    allow: [...PARTIES, ...EXPENSES, ...DUTIES, ...ASSETS, ...LIABILITIES],
    hide: MONEY
  },
  { voucherType: 'Payment', field: 'line', allow: [...MONEY, ...PARTIES, ...EXPENSES, ...DUTIES, ...ASSETS, ...LIABILITIES], hide: [...SALES, ...PURCHASE] },

  // Receipt: money into a bank or cash account...
  { voucherType: 'Receipt', field: 'account', allow: MONEY },
  // ...from a party, an income, a loan or an asset. Never Sales or Purchase.
  {
    voucherType: 'Receipt',
    field: 'particulars',
    allow: [...PARTIES, ...INCOMES, ...ASSETS, ...LIABILITIES],
    hide: MONEY
  },
  { voucherType: 'Receipt', field: 'line', allow: [...MONEY, ...PARTIES, ...INCOMES, ...ASSETS, ...LIABILITIES], hide: [...SALES, ...PURCHASE] },

  // Sales: a customer pays money or owes it; the income line is a Sales ledger.
  { voucherType: 'Sales', field: 'party', allow: ['Sundry Debtors', ...MONEY] },
  { voucherType: 'Sales', field: 'sales', allow: SALES },
  { voucherType: 'Sales', field: 'tax', allow: DUTIES },
  { voucherType: 'Sales', field: 'charges', allow: [...EXPENSES, ...INCOMES] },
  { voucherType: 'Sales', field: 'line', allow: [...MONEY, 'Sundry Debtors', ...SALES, ...DUTIES, ...EXPENSES, ...INCOMES], hide: PURCHASE },

  // Purchase: the mirror of Sales.
  { voucherType: 'Purchase', field: 'party', allow: ['Sundry Creditors', ...MONEY] },
  { voucherType: 'Purchase', field: 'purchase', allow: PURCHASE },
  { voucherType: 'Purchase', field: 'tax', allow: DUTIES },
  { voucherType: 'Purchase', field: 'charges', allow: [...EXPENSES, ...INCOMES] },
  { voucherType: 'Purchase', field: 'line', allow: [...MONEY, 'Sundry Creditors', ...PURCHASE, ...DUTIES, ...EXPENSES, ...INCOMES], hide: SALES },

  // Returns.
  { voucherType: 'Credit Note', field: 'line', allow: [...MONEY, 'Sundry Debtors', ...SALES, ...DUTIES], hide: PURCHASE },
  { voucherType: 'Debit Note', field: 'line', allow: [...MONEY, 'Sundry Creditors', ...PURCHASE, ...DUTIES], hide: SALES },

  // A journal is an adjustment: everything except cash, bank and the reserved head.
  { voucherType: 'Journal', field: 'line', allow: JOURNAL_GROUPS, hide: MONEY }
];

/** Lower-case, drop punctuation, treat "&" as "and", collapse spaces. */
export function normalizeGroupName(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

const RESERVED_HEAD = /profit\s*(&|and)\s*loss/i;

/** The group's own name, or the nearest parent's name, for display and matching. */
export function groupChainNames(
  ledger: PickerLedgerLike,
  groups: PickerGroupLike[]
): string[] {
  const byId = new Map(groups.map((g) => [g.id, g]));
  const names: string[] = [];
  let current = ledger.groupId;
  let guard = 0;

  while (current && guard < 10) {
    const group = byId.get(current);
    if (!group) break;
    names.push(group.name);
    current = group.parentGroupId || undefined;
    guard += 1;
  }

  // A real group name may already be on the ledger; a raw id must never be used.
  const fallback = ledger.groupName || '';
  if (names.length === 0 && fallback && !fallback.startsWith('grp_')) {
    names.push(fallback);
  }

  return names;
}

/** Group name for display. Returns '' rather than leaking an internal id. */
export function groupNameFor(ledger: PickerLedgerLike, groups: PickerGroupLike[] = []): string {
  return groupChainNames(ledger, groups)[0] || '';
}

function findRule(voucherType: string, field: PickerField): PickerRule | undefined {
  return (
    PICKER_RULES.find((r) => r.voucherType === voucherType && r.field === field) ||
    PICKER_RULES.find((r) => r.voucherType === voucherType && r.field === 'line')
  );
}

export interface PickerQuery<T extends PickerLedgerLike = PickerLedgerLike> {
  voucherType: string;
  field?: PickerField;
  ledgers: T[];
  groups?: PickerGroupLike[];
  /** Contra: hide the account already chosen on the other side. */
  otherSideLedgerId?: string;
  /** The "Show all ledgers" escape hatch. Using it is logged by the screen. */
  showAll?: boolean;
}

/**
 * The ledgers a field may offer. Unknown voucher types and ledgers with an
 * unresolvable group are shown rather than blocked, so a data problem never
 * stops the accountant from recording a real entry.
 */
export function getPickerLedgers<T extends PickerLedgerLike = PickerLedgerLike>({
  voucherType,
  field = 'line',
  ledgers,
  groups = [],
  otherSideLedgerId,
  showAll = false
}: PickerQuery<T>): T[] {
  const usable = ledgers.filter((ledger) => {
    if (ledger.isActive === false) return false;
    if (ledger.isReserved) return false;
    if (RESERVED_HEAD.test(ledger.name)) return false;
    if (otherSideLedgerId && ledger.id === otherSideLedgerId) return false;
    return true;
  });

  if (showAll) return usable;

  const rule = findRule(voucherType, field);
  if (!rule) return usable;

  const allow = new Set(rule.allow.map(normalizeGroupName));
  const hide = new Set((rule.hide || []).map(normalizeGroupName));

  return usable.filter((ledger) => {
    const chain = groupChainNames(ledger, groups).map(normalizeGroupName);
    if (chain.length === 0) return true;
    if (chain.some((name) => hide.has(name))) return false;
    return chain.some((name) => allow.has(name));
  });
}
