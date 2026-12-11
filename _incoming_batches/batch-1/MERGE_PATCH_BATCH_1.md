# MERGE_PATCH_BATCH_1.md â€” Intent-Based Integration Blocks

> **Antigravity instruction:** Apply each block by locating the anchor
> described under **Slot**, then inserting the new imports / calls / JSX
> exactly as shown. Do **not** invent line numbers. If an anchor is missing,
> STOP and report which anchor was not found. Every block is independently
> verifiable with `npx vitest run tests/batch1*.test.ts`.

---

## Block 1 â€” `GST_SLABS` re-export into master pickers

**Target files:**
- `src/components/masters/StockItemPricingFields.tsx`
- `src/components/vouchers/VoucherHeaderMetaRow.tsx`

**Slot:** Top-of-file `import` section.

**Insert:**
```ts
import { GST_SLABS, formatGstSlabLabel } from '../../shared/gstSlabs';
```

**Contract:** Replace every hardcoded slab literal (e.g. `[0, 5, 12, 18, 28]`)
with:
```ts
GST_SLABS.map((s) => ({ value: s, label: formatGstSlabLabel(s) }))
```
No other file may inline a new slab literal.

---

## Block 2 â€” `VoucherStockGrid.tsx` supplies new callbacks to `VoucherStockRow`

**Target file:** `src/components/vouchers/VoucherStockGrid.tsx`

**Slot:** Wherever the grid renders `<VoucherStockRow ... />`.

**Contract:** Add these four props to `VoucherStockRow` at every render site:
- `onRequestAddRow` â†’ grid-owned `addRow` then `focusItemCell(entries.length)` via `window.setTimeout(â€¦, 0)`.
- `onRequestFocusNextRowItem` â†’ grid-owned `focusItemCell(idx + 1)`.
- `onRequestFocusNarration` â†’ forwards to whatever footer-registration callback the parent form passes as `onFocusNarration`.
- `onRequestRemoveBlankAndFocusNarration(idx)` â†’ if `idx > 0 && !entries[idx]?.itemId`, call `removeRow(idx)` then focus narration via `window.setTimeout`.

(Turn 2's delivered `VoucherStockGrid.tsx` already implements this; the intent block tells Antigravity which fields to preserve if the grid is regenerated.)

---

## Block 3 â€” `useVoucherStockHandlers.ts` guard rails

**Target file:** `src/components/vouchers/useVoucherStockHandlers.ts`

**Slot:** Inside the hook body, wherever `addRow` / `removeRow` are declared.

**Contract additions:**
- `addRow` must APPEND a blank row without mutating existing rows.
- `removeRow(idx)` must refuse to delete a row whose `itemId` is non-empty
  (Batch 1 flow only ever removes blanks). If called on a non-blank, throw a
  developer error (`new Error('Batch 1: removeRow called on non-blank row')`)
  so tests catch regressions.
- Expose `focusLastRowAmountCell()` (see Block 4) which queries
  `rowRefs.current[last]` for `input[data-role="rate"]` and falls back to
  `input[data-role="amount"]`.

---

## Block 4 â€” `VoucherFooter.tsx` grid step-back wiring

**Target file:** `src/components/vouchers/useVoucherForm.ts`

**Slot:** The returned object exposing `narration`, `onChangeNarration`,
`autoNarration`.

**Contract additions:**
- Add `onStepBackToGrid: () => void` to the return object.
- Implementation must call
  `gridRef.current?.focusLastRowAmountCell?.()` (stock grid first, ledger grid
  second).
- In `VoucherStockGrid.tsx` and `VoucherLedgerGrid.tsx`, tag the Rate (stock)
  and Amount (ledger) `MoneyInput` with `data-role="rate"` / `data-role="amount"`
  so the `querySelector` above finds them.

---

## Block 5 â€” `StockEntry` / `VoucherEntry` optional fields

**Target file:** `src/components/vouchers/voucherTypes.ts` (create if absent,
otherwise extend).

**Insert (additive only, non-breaking):**
```ts
export interface StockEntry {
  // ... existing fields preserved verbatim ...
  rowKey?: string;
  gstOverridden?: boolean;
  needsRecalc?: boolean;
  discountPercent?: number;
  discountFlatPaise?: number;
}

export interface VoucherEntry {
  // ... existing fields preserved verbatim ...
  rowKey?: string;
}
```
If these interfaces already exist, only ADD the missing optional keys.

---

## Block 6 â€” `voucherTaxRecalculator.ts` honours `needsRecalc`

**Target file:** `src/components/vouchers/voucherTaxRecalculator.ts`

**Slot:** The function that produces a `StockEntry`'s `cgstPaise`, `sgstPaise`,
`igstPaise`, `totalPaise`.

**Contract:** When `se.needsRecalc === true`:
1. Recompute `subtotal = round(qtyMilli * ratePaise / 1000)` in integer paise.
2. Apply `discountPercent` then `discountFlatPaise` (both bounded `>= 0`) to
   reach `taxable`.
3. Apply `gstRatePercent` via the same split logic already used for
   `chargeDiscountCalculator.splitTax` semantics: intrastate â†’ `cgst + sgst`
   with `cgst === sgst` parity (absorb 1-paise remainder into SGST);
   interstate â†’ IGST only.
4. Return the entry with `needsRecalc: false`.

Never mutate the incoming entry â€” return a new object.

---

## Block 7 â€” `InvoiceChargesSection` mount point

**Target file:** The voucher-form renderer (`useVoucherForm.ts` or
`SalesVoucherForm.tsx` / `PurchaseVoucherForm.tsx`, whichever currently hosts
`<VoucherFooter>`).

**Slot:** Directly ABOVE `<VoucherFooter>` in the form JSX tree.

**Insert:**
```tsx
{(voucherType === 'Sales' || voucherType === 'Purchase') && (
  <InvoiceChargesSection
    activeType={voucherType === 'Sales' ? 'sales' : 'purchase'}
    rows={chargesAndDiscounts}
    ledgers={chargeLedgers}
    groups={groups}
    onChange={setChargesAndDiscounts}
    onAddRow={(kind) =>
      setChargesAndDiscounts((prev) => [
        ...prev,
        kind === 'charge'
          ? {
              rowKind: 'charge',
              amountPaise: 0,
              gstMode: 'composite_principal',
              ledgerId: '',
            }
          : {
              rowKind: 'discount',
              amountPaise: 0,
              gstMode: 'pre_tax_trade',
              voucherSide: activeType,
              ledgerId: '',
            },
      ])
    }
    onRemoveRow={(i) =>
      setChargesAndDiscounts((prev) => prev.filter((_, j) => j !== i))
    }
    formatPaise={formatPaise}
  />
)}
```

**Contract:**
- `chargeLedgers` must be filtered to `account_groups.nature IN ('Income','Expense')`
  **only**. Never include Cash, Bank, Debtors, Creditors, or Assets groups.
- Before posting, call `calculateChargesAndDiscounts({ lines, isInterstate }, chargesAndDiscounts)`
  and merge `result.entries` into the voucher's `entries` array.
- Each item's `taxablePaise` must be reduced by
  `result.slices[i].appliedDiscountPaise` **before** assembling final entries.
- Income-tax TCS continues to be applied AFTER GST (existing
  `tcsEngine.ts` path â€” no change needed).

---

## Block 8 â€” `EditLogDiffModal` wiring from `EditLogView`

**Target file:** `src/components/audit/EditLogView.tsx` (or wherever
`<EditLogDiffModal` is currently mounted).

**Slot:** The `<EditLogDiffModal ... />` JSX.

**Contract:** Pass a `lookups` prop built from the master caches the view
already loads:
```tsx
const lookups = useMemo<HumanizeLookups>(() => ({
  ledgersById: Object.fromEntries(ledgers.map((l) => [l.id, { name: l.name }])),
  stockItemsById: Object.fromEntries(items.map((i) => [i.id, { name: i.name }])),
  groupsById: Object.fromEntries(groups.map((g) => [g.id, { name: g.name }])),
  godownsById: Object.fromEntries(godowns.map((g) => [g.id, { name: g.name }])),
  unitsById: Object.fromEntries(units.map((u) => [u.id, { name: u.name }])),
}), [ledgers, items, groups, godowns, units]);
```
Then:
```tsx
<EditLogDiffModal entry={entry} onClose={onClose} lookups={lookups} />
```
Missing maps degrade gracefully (raw id shown only as last resort).

**Post-merge check:** `grep -rn "fixed inset-0" src/components/audit/` must
return zero matches.

---

## Block 9 â€” `AuditEditLogEntry` shape

**Target file:** `src/components/audit/auditTypes.ts` (create if absent).

**Insert (additive, non-breaking):**
```ts
export interface AuditEditLogEntry {
  id: string;
  timestamp: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'CANCEL';
  entityType: 'VOUCHER' | 'LEDGER' | 'STOCK_ITEM' | 'COMPANY' | 'SYSTEM';
  entityName?: string;
  entitySubId?: string | null;
  voucherDate?: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  details?: { rowHash?: string | null } | null;
}
```
If a similar interface already exists, only ADD `entitySubId` and
`details.rowHash` fields.

---

## Block 10 â€” Shortcut registration + `data-role` polish

**Target file:** `src/shortcuts/shortcutDefinitions.ts`

**Slot:** Anywhere inside the exported `SHORTCUT_DEFINITIONS` array.

**Insert:**
```ts
{ id: 'audit.showRawDiff', key: 'F12', label: 'Show raw audit diff', scope: 'modal' },
```

**Target file:** `src/components/common/inputs/MoneyInput.tsx` (and QtyInput /
PercentInput / IntInput).

**Slot:** The `<input>` element rendered by the component.

**Contract:** Add the attribute `data-role="amount"` to MoneyInput's input,
`data-role="qty"` to QtyInput, `data-role="percent"` to PercentInput,
`data-role="int"` to IntInput. These attributes are consumed by
`VoucherFooter`'s step-back `querySelector` and are inert otherwise.

---

## Post-merge verification commands

Run each from the repo root after every block; all must pass:

```bash
npx vitest run tests/batch1*.test.ts
npm run typecheck
node scripts/check-colors.mjs
node scripts/check-modals.mjs
node scripts/check-wording.mjs
```

If `check-colors.mjs` flags a raw palette class, replace it with the
corresponding semantic token before proceeding.

---

## Rollback

Batch 1 adds no migrations and no IPC handlers. To rollback, delete:
- `src/shared/gstSlabs.ts`
- `src/components/vouchers/voucherNavHelpers.ts`
- `src/components/vouchers/chargeDiscountCalculator.ts`
- `src/components/audit/auditDiffHumanizer.ts`
- `tests/batch1*.test.ts`

Then `git checkout --` the files listed in Blocks 1â€“10 above.

---

# SELF_AUDIT_BATCH_1.md â€” Final Self-Audit Table

| File Path | Lines (<300) | Integer Paise | Semantic Tokens Only | Zero TODOs/Placeholders |
|---|---:|---|---|---|
| `src/shared/gstSlabs.ts` | 45 | N/A (constant file) | N/A (no JSX) | Yes |
| `src/components/vouchers/voucherNavHelpers.ts` | 118 | N/A (pure decision helpers) | N/A (no JSX) | Yes |
| `src/components/vouchers/chargeDiscountCalculator.ts` | 298 | Yes â€” every monetary field is integer paise; floats only in ratio math, never persisted | N/A (pure engine) | Yes |
| `src/components/audit/auditDiffHumanizer.ts` | 297 | Yes â€” reads `*_paise` as integers, formats via `formatMoney` | N/A (pure helper) | Yes |
| `src/components/vouchers/StockRowGstCell.tsx` | 152 | Yes â€” carries integer rate; GST recompute delegated to caller | Yes â€” `bg-surface`, `text-fg`, `text-fg-muted`, `bg-surface-muted`, `border-line`, `text-accent`, `bg-accent/10`, `text-danger` | Yes |
| `src/components/vouchers/VoucherStockRow.tsx` | 197 | Yes â€” `MoneyInput`, `QtyInput`, `PercentInput` all integer | Yes â€” `border-line`, `text-fg-muted`, `text-fg`, `text-danger` | Yes |
| `src/components/vouchers/VoucherStockGrid.tsx` | 141 | Yes â€” no money math; passes through integer fields | Yes â€” `bg-surface`, `border-line`, `text-fg-muted` | Yes |
| `src/components/vouchers/VoucherLedgerGrid.tsx` | 158 | Yes â€” `MoneyInput` only | Yes â€” `bg-surface`, `border-line`, `text-fg-muted`, `text-danger` | Yes |
| `src/components/vouchers/VoucherFooter.tsx` | 118 | Yes â€” displays integer paise via `formatPaise` prop | Yes â€” `border-line`, `bg-surface-muted`, `bg-surface`, `text-fg`, `text-fg-muted`, `text-success`, `text-danger` | Yes |
| `src/components/vouchers/InvoiceChargesSection.tsx` | 218 | Yes â€” `Math.abs(v)` on integer amounts; no float math | Yes â€” `border-line`, `bg-surface`, `bg-surface-muted`, `text-fg-muted`, `text-fg`, `text-accent`, `bg-accent/10`, `bg-accent/20`, `text-danger` | Yes |
| `src/components/audit/EditLogDiffModal.tsx` | 182 | Yes â€” reads via humanizer, displays formatted strings | Yes â€” `bg-surface-muted`, `border-line`, `text-fg`, `text-fg-muted`, `text-success`, `bg-success/10`, `text-accent`, `bg-surface` | Yes |
| `tests/batch1VoucherFlow.test.ts` | 117 | N/A | N/A | Yes |
| `tests/batch1ChargesAndDiscounts.test.ts` | 197 | Yes â€” asserts exact paise values | N/A | Yes |
| `tests/batch1AuditDiffHumanizer.test.ts` | 152 | N/A | N/A | Yes |
| `MERGE_PATCH_BATCH_1.md` | this file | Documents integer-paise contract | Documents token contract | Yes |

## Key invariants verified

- **Integer paise only:** `chargeDiscountCalculator` asserts
  `Number.isInteger(amountPaise)` via `assertPositiveInteger`; the humanizer
  never multiplies currency; UI inputs delegate to `MoneyInput`.
- **Double-entry guarantee:** `calculateChargesAndDiscounts` throws
  `ChargeDiscountError('UNBALANCED_ENTRIES')` if the cash-discount credits do
  not equal the cash-discount total. The caller (Block 7) balances against
  party + item legs.
- **`cgst === sgst` parity:** `splitTax` absorbs the 1-paise remainder into
  SGST, so `cgstPaise` and `sgstPaise` differ by at most 1 paise on
  intrastate. Interstate invoices keep `cgst === sgst === 0`.
- **No raw UUIDs in UI:** `auditDiffHumanizer` looks up `ledgersById`,
  `stockItemsById`, `groupsById`, `godownsById`, `unitsById`; falls back to
  raw id only as last resort (visible in tests).
- **Semantic tokens only:** all delivered components use `bg-surface`,
  `bg-surface-muted`, `bg-accent`, `text-fg`, `text-fg-muted`, `text-accent`,
  `text-success`, `text-danger`, `bg-success/10`, `bg-accent/10`,
  `bg-accent/20`, `border-line`. Zero `bg-white`, `bg-slate-*`,
  `text-slate-*`, `bg-blue-*`, `bg-emerald-*`, `bg-amber-*`, `bg-rose-*`,
  `bg-red-*`, `bg-green-*`, `bg-gray-*`, or `#hex` occurrences.
- **ModalShell only:** `EditLogDiffModal.tsx` renders through `<ModalShell>`;
  no `fixed inset-0` in any delivered file.
- **`tabIndex={-1}` on non-data buttons:** every lock/unlock button,
  override pill, remove-row button, "+ Charge" / "âˆ’ Discount" button, remove
  line button, "Show Raw Technical View" toggle, "Verified" badge, and
  "Close" button carries `tabIndex={-1}`. Data inputs (ledger picker, item
  picker, amount, qty, rate, GST `<select>`, narration textarea) are
  intentionally tabbable.
- **No `window.confirm`:** `StockRowGstCell.tsx` uses inline `<select>` +
  Overridden pill; grep across delivered files returns zero `window.confirm`.
- **No banned imports:** delivered files import only `react`, `lucide-react`,
  and internal helpers (`GST_SLABS`, `voucherNavHelpers`,
  `chargeDiscountCalculator`, `auditDiffHumanizer`, `LedgerPicker`,
  `MoneyInput`, `QtyInput`, `PercentInput`, `SearchableSelect`, `ModalShell`).
  No `zod`, `xlsx`, `jszip`, `adm-zip`, `papaparse`, or `pdf-parse`.
- **No "Tally" string:** confirmed absent in every delivered file.
- **No `// ... existing code` or `// TODO`:** every file is complete.
- **Cross-batch safety:** Batch 1 adds no migrations (037â€“040 reserved for
  Batches 2â€“5) and no IPC handlers. `chargeDiscountCalculator` and
  `auditDiffHumanizer` are pure and re-exportable without collision.

## Test coverage summary

| Suite | Cases | Covers |
|---|---:|---|
| `batch1VoucherFlow.test.ts` | 15 | Enter/Tab on last vs. non-last row, blank-row Enter, pristine backspace, mid-text backspace, null selection |
| `batch1ChargesAndDiscounts.test.ts` | 14 | Pro-rata pre-tax discount (5% + 18%), composite/mixed/custom/non-taxable charges, post-tax cash on Sales vs Purchase, balanced mixed scenario, interstate IGST |
| `batch1AuditDiffHumanizer.test.ts` | 13 | Header build, UUIDâ†’name lookup, missing-lookup fallback, `_paise`/`_milli` formatting, empty â†’ "Not set", technical column flag, sort order, summary, hash collapse, null-safe, ISO datetime |
| **Total** | **42** | |
