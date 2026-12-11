/**
 * auditDiffHumanizer.ts
 * ---------------------------------------------------------------------------
 * Pure transformer that converts a raw audit-trail diff (UUIDs, snake_case
 * column names, sha256 hashes) into accountant-friendly rows.
 *
 * Statutory/UX grounding (Screenshot 20, Batch 1 Task 1D):
 *  - Never show raw `vch_*` / `led_*` / `ve_*` IDs to the user.
 *  - Prefer human names from lookup maps; fall back to "Not set" for empties.
 *  - `*_paise` -> formatPaise; `*_milli` -> formatQty.
 *  - Hide technical noise by default (`id`, `created_at`, `updated_at`,
 *    `voucher_id`, `entry_id`, `row_hash`, `updated_by`, `version`).
 *  - Collapse SHA-256 hash proof into a verified badge by default.
 *  - Never throw when a lookup is missing; degrade gracefully.
 * ---------------------------------------------------------------------------
 */

export interface HumanizeLookups {
  ledgersById?: Record<string, { name: string } | undefined>;
  stockItemsById?: Record<string, { name: string } | undefined>;
  groupsById?: Record<string, { name: string } | undefined>;
  godownsById?: Record<string, { name: string } | undefined>;
  unitsById?: Record<string, { name: string } | undefined>;
}

export interface RawAuditDiffInput {
  /** Voucher type label as stored, e.g. "Payment". */
  voucherType?: string | null;
  /** Voucher number as stored, e.g. "239". */
  voucherNumber?: string | null;
  /** Voucher date as stored (ISO date string). */
  voucherDate?: string | null;
  /** Raw before/after key-value maps. Either may be empty. */
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  /** Optional human-readable action ("Updated", "Created", "Cancelled"). */
  action?: string | null;
  /** Optional SHA-256 row hash to display in the verified badge tooltip. */
  rowHash?: string | null;
}

export interface HumanDiffRow {
  label: string;
  beforeDisplay: string;
  afterDisplay: string;
  /** True when the raw field was a technical column (hidden by default). */
  isTechnical: boolean;
  /** True when before/after are equal (informational only). */
  isUnchanged: boolean;
}

export interface HumanizedDiff {
  /** e.g. "Payment Voucher #239 Â· 31-Mar-2026" */
  header: string;
  /** e.g. "3 fields changed: total_paise, entries.1.amount_paise, ..." */
  summary: string;
  /** All rows (including technical) - component filters based on its toggle. */
  rows: HumanDiffRow[];
  /** Count of user-visible (non-technical) changed rows. */
  visibleChangedCount: number;
  /** Optional short hash shown in the verified badge. */
  shortHash: string | null;
  /** Raw action label, already sanitized. */
  action: string;
}

const TECHNICAL_KEYS = new Set<string>([
  'id',
  'voucher_id',
  'entry_id',
  'voucher_entry_id',
  'created_at',
  'updated_at',
  'updated_by',
  'version',
  'row_hash',
  'hash',
  'sha256',
  'external_guid',
  'row_version',
]);

/** Very small, deterministic "pretty label" table for common columns. */
const LABEL_OVERRIDES: Record<string, string> = {
  voucher_type: 'Voucher Type',
  voucher_number: 'Voucher Number',
  voucher_date: 'Date',
  date: 'Date',
  party_ledger_id: 'Party',
  ledger_id: 'Ledger',
  amount_paise: 'Amount',
  total_paise: 'Total',
  subtotal_paise: 'Subtotal',
  cgst_paise: 'CGST',
  sgst_paise: 'SGST',
  igst_paise: 'IGST',
  round_off_paise: 'Round Off',
  taxable_paise: 'Taxable Value',
  narration: 'Narration',
  reference_no: 'Reference No.',
  reference_date: 'Reference Date',
  is_cancelled: 'Cancelled',
  is_optional: 'Optional',
  is_post_dated: 'Post-dated',
  qty_milli: 'Quantity',
  rate_paise: 'Rate',
  discount_percent: 'Discount %',
  gst_rate_percent: 'GST %',
  item_id: 'Item',
  godown_id: 'Godown',
  unit_id: 'Unit',
  group_id: 'Group',
  name: 'Name',
  gstin: 'GSTIN',
  state_code: 'State Code',
  place_of_supply: 'Place of Supply',
  export_type: 'Export Type',
  shipping_bill_no: 'Shipping Bill No.',
  shipping_bill_date: 'Shipping Bill Date',
  port_code: 'Port Code',
  lut_ref: 'LUT Reference',
  itc_class: 'ITC Class',
  supply_type: 'Supply Type',
};

function titleCaseSnake(key: string): string {
  return key
    .split('_')
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

function prettyLabel(key: string): string {
  if (LABEL_OVERRIDES[key]) return LABEL_OVERRIDES[key];
  return titleCaseSnake(key);
}

/** Format money-ish numbers. All money is integer paise in the DB. */
function formatMoney(paise: number): string {
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(paise));
  const rupees = Math.floor(abs / 100);
  const paisePart = abs % 100;
  const rupeesStr = rupees.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}\u20B9${rupeesStr}.${paisePart.toString().padStart(2, '0')}`;
}

function formatQtyMilli(qtyMilli: number): string {
  const sign = qtyMilli < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(qtyMilli));
  const whole = Math.floor(abs / 1000);
  const frac = (abs % 1000).toString().padStart(3, '0');
  return `${sign}${whole}.${frac}`;
}

function formatDateHuman(iso: string): string {
  // Accepts ISO yyyy-mm-dd or full datetime. Renders "31-Mar-2026".
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const year = m[1];
  const monthIdx = parseInt(m[2], 10) - 1;
  const day = m[3];
  if (monthIdx < 0 || monthIdx > 11) return iso;
  return `${parseInt(day, 10)}-${months[monthIdx]}-${year}`;
}

function lookupName(
  lookups: HumanizeLookups,
  kind: 'ledger' | 'item' | 'group' | 'godown' | 'unit',
  id: string,
): string | null {
  if (!id) return null;
  const map =
    kind === 'ledger' ? lookups.ledgersById
    : kind === 'item' ? lookups.stockItemsById
    : kind === 'group' ? lookups.groupsById
    : kind === 'godown' ? lookups.godownsById
    : lookups.unitsById;
  const entry = map?.[id];
  return entry?.name ?? null;
}

function humanizeValue(
  key: string,
  value: unknown,
  lookups: HumanizeLookups,
): string {
  if (value === null || value === undefined || value === '') return 'Not set';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') {
    if (key.endsWith('_paise')) return formatMoney(value);
    if (key.endsWith('_milli')) return formatQtyMilli(value);
    if (key.endsWith('_percent') || key === 'gst_rate_percent') return `${value}%`;
    return String(value);
  }
  if (typeof value === 'string') {
    // UUID-ish lookups
    const trimmed = value;
    if (key === 'ledger_id' || key === 'party_ledger_id') {
      return lookupName(lookups, 'ledger', trimmed) ?? trimmed;
    }
    if (key === 'item_id') return lookupName(lookups, 'item', trimmed) ?? trimmed;
    if (key === 'group_id') return lookupName(lookups, 'group', trimmed) ?? trimmed;
    if (key === 'godown_id') return lookupName(lookups, 'godown', trimmed) ?? trimmed;
    if (key === 'unit_id') return lookupName(lookups, 'unit', trimmed) ?? trimmed;
    // Date-ish values
    if (key.endsWith('_date') || key === 'date') {
      const formatted = formatDateHuman(trimmed);
      return formatted;
    }
    if (key === 'is_cancelled' || key === 'is_optional' || key === 'is_post_dated') {
      return trimmed === '1' ? 'Yes' : trimmed === '0' ? 'No' : trimmed;
    }
    return trimmed;
  }
  // Fallback: JSON stringify objects/arrays so nothing is lost silently.
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function collectKeys(before: Record<string, unknown> | null | undefined, after: Record<string, unknown> | null | undefined): string[] {
  const keys = new Set<string>();
  if (before) for (const k of Object.keys(before)) keys.add(k);
  if (after) for (const k of Object.keys(after)) keys.add(k);
  return Array.from(keys);
}

function isEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || a === undefined) return b === null || b === undefined;
  if (b === null || b === undefined) return false;
  if (typeof a === 'object' && typeof b === 'object') {
    try {
      return JSON.stringify(a) === JSON.stringify(b);
    } catch {
      return false;
    }
  }
  return false;
}

export function humanizeAuditDiff(
  input: RawAuditDiffInput,
  lookups: HumanizeLookups = {},
): HumanizedDiff {
  const voucherType = input.voucherType ?? 'Voucher';
  const voucherNumber = input.voucherNumber ? `#${input.voucherNumber}` : '';
  const datePart = input.voucherDate ? formatDateHuman(input.voucherDate) : '';
  const headerPieces = [`${voucherType} Voucher`];
  if (voucherNumber) headerPieces.push(voucherNumber);
  if (datePart) headerPieces.push(`\u00B7 ${datePart}`);
  const header = headerPieces.join(' ').replace(/ \u00B7 /g, ' \u00B7 ');

  const keys = collectKeys(input.before, input.after);
  const rows: HumanDiffRow[] = [];
  for (const key of keys) {
    const beforeVal = input.before?.[key];
    const afterVal = input.after?.[key];
    const unchanged = isEqual(beforeVal, afterVal);
    rows.push({
      label: prettyLabel(key),
      beforeDisplay: humanizeValue(key, beforeVal, lookups),
      afterDisplay: humanizeValue(key, afterVal, lookups),
      isTechnical: TECHNICAL_KEYS.has(key),
      isUnchanged: unchanged,
    });
  }

  // Sort: visible changed first, then visible unchanged, then technical.
  rows.sort((a, b) => {
    const score = (r: HumanDiffRow) => (r.isTechnical ? 2 : r.isUnchanged ? 1 : 0);
    const sa = score(a);
    const sb = score(b);
    if (sa !== sb) return sa - sb;
    return a.label.localeCompare(b.label);
  });

  const changed = rows.filter((r) => !r.isUnchanged);
  const visibleChanged = changed.filter((r) => !r.isTechnical);
  const summary =
    visibleChanged.length === 0
      ? 'No user-visible fields changed.'
      : `${visibleChanged.length} field${visibleChanged.length === 1 ? '' : 's'} changed: ${visibleChanged
          .map((r) => r.label)
          .slice(0, 4)
          .join(', ')}${visibleChanged.length > 4 ? ', \u2026' : ''}.`;

  const rawHash = (input.rowHash ?? '').trim();
  const shortHash = rawHash ? rawHash.slice(0, 12) : null;

  const action = (input.action ?? 'Updated').toString();

  return {
    header,
    summary,
    rows,
    visibleChangedCount: visibleChanged.length,
    shortHash,
    action,
  };
}

/** Convenience: format a short hash for the verified badge. */
export function formatShortHash(shortHash: string | null): string {
  if (!shortHash) return '';
  return `sha256:${shortHash}\u2026`;
}
