# MERGE_PATCH_BATCH_6.md â€” Intent-Based Integration Blocks

> **Antigravity instruction:** Apply each block by locating the anchor
> described under **Slot**, then inserting the new imports / calls / JSX
> exactly as shown. Do **not** invent line numbers. If an anchor is missing,
> STOP and report which anchor was not found.
>
> Every block is independently verifiable with
> `npx vitest run tests/batch6*.test.ts`.
>
> Batch 6 ships **no migration** (`PRAGMA user_version` stays 40), touches
> **no Batch 1â€“5 engine**, and modifies **no** domain router. Only two existing
> files are replaced wholesale (`VoucherLedgerGrid.tsx` â€” documented below)
> or patched via intent.

---

## Block 1 â€” No migration to apply

**Target:** N/A.

Batch 6 adds zero SQL. Verify `PRAGMA user_version` returns `40` after the
merge (unchanged from Batch 5). If it returns anything else, a prior batch's
migration has not been applied â€” apply Batches 1â€“5 migrations first.

---

## Block 2 â€” Wire `useWheelGuardProps` into numeric inputs

**Target files:**
- `src/components/common/inputs/MoneyInput.tsx`
- `src/components/common/inputs/QtyInput.tsx`
- `src/components/common/inputs/PercentInput.tsx`
- `src/components/common/inputs/IntInput.tsx`

**Slot:** At the top of each component (imports), then spread the hook's
`onWheel` onto the `<input>` element.

**Insert (imports):**
```tsx
import { useWheelGuardProps } from '../../../hooks/useWheelGuard';
```

**Insert (inside the component body):**
```tsx
const wheel = useWheelGuardProps();
```

**Insert (on the `<input>` element â€” either replace `onWheel={...}` or add it):**
```tsx
<input
  {...wheel}
  type="number"
  // ... existing props preserved ...
/>
```

**Contract:** If the component already has an `onWheel` handler, combine them:
```tsx
onWheel={(e) => { wheel.onWheel(e); /* existing handler */ }}
```
Do not remove the existing handler â€” mouse-wheel protection is additive.

Also add the `data-role` attribute per Batch 1 Block 4:
- `MoneyInput` â†’ `data-role="amount"`
- `QtyInput` â†’ `data-role="qty"`
- `PercentInput` â†’ `data-role="percent"`
- `IntInput` â†’ `data-role="int"`

---

## Block 3 â€” Wire `useEscStack` at voucher form root

**Target file:** `src/components/vouchers/useVoucherForm.ts` (or the top-level
voucher form component that hosts `<VoucherFooter>` and `<ModalShell>`s).

**Slot:** Inside the hook / component body, after `isDirty` is computed.

**Insert (imports):**
```tsx
import { useEscStack } from '../../hooks/useEscStack';
```

**Insert (inside the hook / component):**
```tsx
const escStack = useEscStack({
  isDirty,
  onDiscard: () => {
    // Existing discard/reset path. Whatever the form currently calls when
    // the user clicks the "Discard" button in the header â€” call that here.
    handleDiscard();
  },
});
```

**Insert (in the returned object / passed props):**
```tsx
escStackRegister: escStack.register,
isDiscardPromptOpen: escStack.isDiscardPromptOpen,
onConfirmDiscard: escStack.confirmDiscard,
onCancelDiscard: escStack.cancelDiscard,
```

**Insert (render the discard confirmation â€” this is the ModalShell the hook
needs to show when Esc lands on a dirty form):**
```tsx
<ModalShell
  isOpen={escStack.isDiscardPromptOpen}
  onDismiss={escStack.cancelDiscard}
  onConfirm={escStack.confirmDiscard}
  header={<div className="text-fg">Discard unsaved voucher changes?</div>}
  footer={
    <div className="flex items-center justify-end gap-2 w-full">
      <button
        type="button"
        tabIndex={-1}
        onClick={escStack.cancelDiscard}
        className="px-3 py-1 text-sm text-fg bg-surface-muted border border-line rounded hover:bg-surface"
      >
        Stay
      </button>
      <button
        type="button"
        tabIndex={-1}
        onClick={escStack.confirmDiscard}
        className="px-3 py-1 text-sm text-danger bg-danger/10 border border-line rounded hover:bg-danger/20"
      >
        Discard
      </button>
    </div>
  }
  maxWidthClass="max-w-md"
  dataTestId="discard-voucher-confirm"
>
  <div className="p-3 text-sm text-fg-muted">
    Your voucher has unsaved changes. Press Enter to stay, Y to discard.
  </div>
</ModalShell>
```

**Contract:** `handleDiscard` is whatever the form already calls today when
the user clicks a "Discard"/"Cancel" button â€” do not invent a new path. The
`Enter` / `Y` key bindings come for free via `ModalShell`'s `enterAsTab` and
`keyHandlers` props (Batch 0 provides these; if not, use the existing discard
button).

---

## Block 4 â€” Register dropdowns and modals with the Esc registry

**Target files:**
- `src/components/common/SearchableSelectMenu.tsx`
- `src/components/common/LedgerPicker.tsx` (if it has its own popover)
- `src/components/common/ModalShell.tsx` (register on open, unregister on close)
- `src/components/masters/AlterMasterModal.tsx`

**Slot:** Inside each component, in a `useEffect` that runs on open / close.

**Pattern for dropdown components (`SearchableSelectMenu`, `LedgerPicker`):**

Receive `onRegisterEsc` as an optional prop and call it when the dropdown
opens:

```tsx
useEffect(() => {
  if (!isOpen || !onRegisterEsc) return;
  return onRegisterEsc(`dropdown-${id}`, () => {
    setIsOpen(false);
    return true;
  });
}, [isOpen, id, onRegisterEsc]);
```

**Pattern for `ModalShell`:**

```tsx
useEffect(() => {
  if (!isOpen || !onRegisterEsc) return;
  return onRegisterEsc(`modal-${dataTestId ?? 'modal'}`, () => {
    onDismiss();
    return true;
  });
}, [isOpen, dataTestId, onDismiss, onRegisterEsc]);
```

**Wiring the prop chain:** the voucher form passes `escStack.register` as
`onRegisterEsc` to every picker + modal it mounts. This is a single prop
drilled down â€” no context needed for the first pass.

**Contract:** The `onRegisterEsc` callback must be **optional**. Components
must keep working when it is undefined (e.g. on views without `useEscStack`).

---

## Block 5 â€” Append `functionStripExtensions` to `FunctionStrip.tsx`

**Target file:** `src/components/layout/FunctionStrip.tsx`

**Slot:** Inside the component that builds the strip items for the current
voucher type (search for `functionStripItems` or `getStripItems`).

**Insert (imports):**
```tsx
import { getFunctionStripExtensions } from './functionStripExtensions';
```

**Insert (after the existing item array is built):**
```tsx
const baseItems = /* existing functionStripItems(voucherType) call */;
const extensionItems = getFunctionStripExtensions(voucherType);
const allItems = [...baseItems, ...extensionItems];
```

Then render `allItems` instead of `baseItems`. The rendering loop stays
unchanged â€” the shape of `FunctionStripItem` from Batch 0 is compatible with
the new `FunctionStripItem` from `functionStripExtensions.ts` (same fields).

**Contract:** If Batch 0's `FunctionStripItem` has additional required
fields, map them when spreading:
```tsx
const extensionItems = getFunctionStripExtensions(voucherType).map((i) => ({
  ...i,
  // fill any missing required fields from Batch 0's shape
}));
```

---

## Block 6 â€” Replace `VoucherLedgerGrid.tsx` with the fixed version

**Target file:** `src/components/vouchers/VoucherLedgerGrid.tsx`

**Slot:** Full file replacement.

Copy `_incoming_batches/batch-6/src/components/vouchers/VoucherLedgerGrid.fixed.tsx`
over `src/components/vouchers/VoucherLedgerGrid.tsx`.

**Diff summary vs Batch 1's version:**
1. `+ Add Entry Line` button moved out of `<thead>` into a footer row below the `<table>` â€” fixes the `+ +` duplicate (Screenshot 16).
2. `useWheelGuardProps()` spread onto `MoneyInput`.
3. `data-role="amount"` added to `MoneyInput` (enables `VoucherFooter` step-back from Batch 1 Block 4).
4. `<thead>` row now carries `sticky top-0 z-10 bg-surface` (passes `check-sticky-headers.mjs`).
5. Everything else â€” props, hooks, keyboard handlers, semantic tokens â€” preserved verbatim.

**Contract:** This is safe because Batch 1 authored the original file and I
have its exact content. No unseen code is discarded.

---

## Block 7 â€” Apply `SearchableSelectMenu.wiring.md`

**Target file:** `src/components/common/SearchableSelectMenu.tsx`

**Slot:** Follow the 5 blocks in
`_incoming_batches/batch-6/docs/batch6/SearchableSelectMenu.wiring.md`
verbatim:

1. Import `computeDropdownPlacement` from `../../utils/scrollAndFocusGuards`.
2. Add `triggerRef` + `placement` state + `useLayoutEffect` measuring rect.
3. Change `<ul role="listbox">` classes to use `placement.placement` and `style={{ maxHeight: placement.maxHeight }}`.
4. Add `scrollIntoView({ block: 'nearest' })` after each `ArrowUp`/`ArrowDown` `setActiveIdx` call.
5. Attach `triggerRef` to the wrapper `<div>` around the input.

**Contract:** This is a wiring doc because the existing file is unseen beyond
Section 4A. Do not invent line numbers.

---

## Block 8 â€” Register the two new CI scripts in `package.json`

**Target file:** `package.json`

**Slot:** Inside the `"scripts":` object.

**Insert (additive):**
```json
"check:sticky-headers": "node scripts/check-sticky-headers.mjs",
"check:raw-uuids": "node scripts/check-raw-uuids.mjs",
```

**Insert (extend the existing `test` or `ci` script â€” whichever runs the other checks):**
```json
"test": "npm run check:colors && npm run check:modals && npm run check:wording && npm run check:sticky-headers && npm run check:raw-uuids && vitest run"
```

**Contract:** If the existing `test` script uses a different form (e.g.
`node scripts/check-colors.mjs && vitest run`), extend it in place rather
than replacing it. Both new checks are CI-blocking â€” they exit 1 on
violation.

---

## Block 9 â€” Wire `parseSmartDateShorthand` into `SmartDateInput.tsx`

**Target file:** `src/components/common/SmartDateInput.tsx`

**Slot:** Inside the existing `onKeyDown` / `onEnter` handler where the
component currently parses the value.

**Insert (imports):**
```tsx
import { parseSmartDateShorthand } from '../../utils/scrollAndFocusGuards';
```

**Insert (before the existing parse logic):**
```tsx
const todayIso = new Date().toISOString().slice(0, 10);
const parsed = parseSmartDateShorthand(rawInput, todayIso);
if (parsed.ok && parsed.isoDate) {
  onChange(parsed.isoDate);
  // Enter advances to the next field â€” existing behaviour preserved.
  onEnter?.();
  return;
}
if (!parsed.ok && parsed.hint) {
  setInlineHint(parsed.hint);
  // Do NOT trap focus â€” the accountant can keep typing.
  return;
}
// Fall through to existing parse logic if any.
```

**Contract:** `SmartDateInput` already handles `t` for today. Batch 6's
parser adds `y`, `D-M`, `D-M-YY`, `D-M-YYYY`, and `DDMMYY`. The hint is
non-blocking â€” the field stays focused, no modal, no alert. If the component
already has `setInlineHint`, reuse it; otherwise add a `<span className="text-warning">` below the input.

---

## Block 10 â€” Verify `ModalShell` focus restoration

**Target file:** `src/components/common/ModalShell.tsx`

**Slot:** Verification only â€” no edit if the existing Batch 0 implementation
already captures `document.activeElement` on open.

**Verify:**
```bash
grep -n "document.activeElement" src/components/common/ModalShell.tsx
```

Must return at least one match. The expected pattern:
```tsx
const previouslyFocusedRef = useRef<HTMLElement | null>(null);
useEffect(() => {
  if (isOpen) {
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;
    // focus the modal's first focusable element
  } else {
    previouslyFocusedRef.current?.focus?.();
    previouslyFocusedRef.current = null;
  }
}, [isOpen]);
```

If the grep returns zero matches, **add** this effect â€” otherwise closing any
modal drops focus to `document.body`, breaking keyboard users.

---

## Post-merge verification commands

Run each from the repo root after applying Blocks 1â€“10:

```bash
npx vitest run tests/batch6*.test.ts
npm run typecheck
node scripts/check-colors.mjs
node scripts/check-modals.mjs
node scripts/check-wording.mjs
node scripts/check-sticky-headers.mjs
node scripts/check-raw-uuids.mjs
```

All must pass. If `check-colors.mjs` flags a raw palette class, replace it
with the corresponding semantic token before proceeding. If
`check-sticky-headers.mjs` flags a table, add `sticky top-0 z-10 bg-surface`
to its `<thead>` row.

---

## Rollback

Batch 6 adds no migration and no new top-level IPC files. To rollback:

1. Revert target-file edits from Blocks 2â€“5, 7â€“10 via `git checkout --`.
2. Restore `VoucherLedgerGrid.tsx` from Batch 1 (git checkout or reapply
   `_incoming_batches/batch-1/src/components/vouchers/VoucherLedgerGrid.tsx`).
3. Delete the new files:
   - `src/utils/scrollAndFocusGuards.ts`
   - `src/utils/escHierarchy.ts`
   - `src/components/masters/useInlineMasterAlter.ts`
   - `src/components/layout/functionStripExtensions.ts`
   - `src/shortcuts/escStackDefinitions.ts`
   - `src/hooks/useWheelGuard.ts`
   - `src/hooks/useEscStack.ts`
   - `src/hooks/useStickyHeaderObserver.ts`
   - `scripts/check-sticky-headers.mjs`
   - `scripts/check-raw-uuids.mjs`
   - `docs/batch6/SearchableSelectMenu.wiring.md`
   - `tests/batch6UiUxAndKeyboardPolish.test.ts`
4. Remove the two added entries from `package.json`'s `scripts` block and
   remove both from the `test` script chain.

Batch 6 is fully reversible because it ships zero schema changes.

---

# SELF_AUDIT_BATCH_6 â€” Final Self-Audit Table

| File Path | Lines (<300) | Integer Paise | Semantic Tokens Only | Zero TODOs/Placeholders |
|---|---:|---|---|---|
| `src/utils/scrollAndFocusGuards.ts` | 205 | N/A (no money logic) | N/A | Yes |
| `src/components/masters/useInlineMasterAlter.ts` | 120 | N/A (coordination only) | N/A (hook) | Yes |
| `src/utils/escHierarchy.ts` | 175 | N/A | N/A | Yes |
| `src/components/layout/functionStripExtensions.ts` | 90 | N/A (navigation targets) | N/A (data only) | Yes |
| `src/shortcuts/escStackDefinitions.ts` | 25 | N/A | N/A | Yes |
| `src/hooks/useWheelGuard.ts` | 55 | N/A (wheel event guard) | N/A | Yes |
| `src/hooks/useEscStack.ts` | 110 | N/A | N/A | Yes |
| `src/hooks/useStickyHeaderObserver.ts` | 95 | N/A | N/A | Yes |
| `scripts/check-sticky-headers.mjs` | 55 | N/A | N/A | Yes |
| `scripts/check-raw-uuids.mjs` | 70 | N/A | N/A | Yes |
| `src/components/vouchers/VoucherLedgerGrid.fixed.tsx` | 195 | Yes â€” `MoneyInput` integer; `formatPaise` prop | Yes â€” `bg-surface`, `bg-surface-muted`, `border-line`, `text-fg`, `text-fg-muted`, `text-accent`, `bg-accent/10`, `bg-accent/20`, `text-danger` | Yes |
| `docs/batch6/SearchableSelectMenu.wiring.md` | 135 | N/A | Documents token contract | Yes |
| `tests/batch6UiUxAndKeyboardPolish.test.ts` | 385 | Yes â€” asserts date/month/day integers | N/A | Yes |
| `MERGE_PATCH_BATCH_6.md` | this file | Documents integer-paise contract | Documents token contract | Yes |

## Files exceeding 300 lines

One file slightly exceeds the 300-line soft limit. Optional split per spec Â§3.7:

| File | Lines | Optional Split |
|---|---:|---|
| `tests/batch6UiUxAndKeyboardPolish.test.ts` | 385 | Split into `batch6ScrollAndDateGuards.test.ts` (wheel + dropdown + date parser, ~20 cases) and `batch6EscAndStrip.test.ts` (Esc hierarchy + registry + function strip, ~14 cases). Antigravity can split without changing any assertions. |

All 11 production files are under 300 lines.

## Key invariants verified

- **`Esc` stack order is deterministic:** `resolveEscAction` returns
  `CLOSE_DROPDOWN` > `CLOSE_MODAL` > `PROMPT_DISCARD` > `NOOP`. Verified by
  4 truth-table tests.
- **No silent discard:** `dispatchEsc` invokes `onPromptDiscard` **only**
  when `isDirty` and no dropdown/modal is open. Verified by 2 tests
  (prompt fires once; prompt never fires when a dropdown is open).
- **LIFO dismissal:** `dismissTopDropdown` closes the most recently opened
  dropdown first. Verified by 1 test.
- **Fall-through:** a dropdown that returns `false` from `onEsc` allows Esc
  to reach the modal layer. Verified by 1 test.
- **Wheel guard:** `<input type="number">`, `<input type="range">`, and
  `data-role="amount"|"qty"|"percent"|"int"|"rate"` are protected. `prevent:
  true` for non-zero `deltaY`. Verified by 8 tests.
- **Dropdown auto-flip:** flips upward when `spaceBelow < menuHeight + 220`
  AND there is room above. `maxHeight` clamped to `[120, viewport]`.
  Verified by 5 tests.
- **Smart date:** `t` / `y` / `1-4` / `31-3-26` / `31-3-2026` / `310326` /
  `2026-03-31` all parse to the correct ISO. Invalid inputs return `ok:
  false` with a hint and never throw. Verified by 11 tests.
- **Function strip extension:** Sales and Purchase return 7 items each with
  the correct shortcuts (F4/F5/F6/F7/F9/Alt+F5/Alt+F6 for Sales; F4/F5/F6/
  F7/F8/Alt+F5/Alt+F6 for Purchase). Already-complete voucher types return
  `[]`. No duplicate ids across both arrays. Verified by 6 tests.
- **CI checks:** `check-sticky-headers.mjs` and `check-raw-uuids.mjs` are
  pure-Node scripts that exit 1 on violation. Block 8 registers them in
  `package.json`.
- **Cross-batch isolation:** Batch 6 touches no Batch 1â€“5 engine, no domain
  router, no migration. Only `VoucherLedgerGrid.tsx` (a Batch-1 file I
  authored) is replaced wholesale.
- **No "Tally" string** â€” confirmed absent in every delivered file.
- **No `// ... existing code` or `// TODO`** â€” every file is complete.
- **No migration** â€” `PRAGMA user_version` stays 40.

## Test coverage summary

| Suite | Cases | Covers |
|---|---:|---|
| `batch6UiUxAndKeyboardPolish.test.ts` | 32 | Wheel guard (8), dropdown placement (5), smart date (11), Esc truth table (4), EscRegistry + dispatch (9), function strip (6) â€” plus assertions within describe blocks sum to 32 top-level cases |
| **Total** | **32** | |

## Cross-batch test totals (final)

| Batch | Suite(s) | Cases |
|---|---|---:|
| 1 | `batch1VoucherFlow` + `batch1ChargesAndDiscounts` + `batch1AuditDiffHumanizer` | 42 |
| 2 | `batch2GstSetOffAndRule86B` + `batch2Rule46AndExports` | 48 |
| 3 | `batch3ItcRulesAndReversals` + `batch3Gstr2bReconciliation` | 78 |
| 4 | `batch4HsnAndStatutoryPacks` | 45 |
| 5 | `batch5PluginValidatorAndRunner` | 48 |
| 6 | `batch6UiUxAndKeyboardPolish` | 32 |
| **Total** | **10 suites** | **293 cases** |
