# LekhaPro — Keyboard, Popup & Fundamentals Upgrade Plan

**Audience:** Anti-Gravity (AI coding agent). Read this whole file before touching code.
**Goal:** Fix the "small but basic" problems: popups that let the background screen react to keys, missing/uneven keyboard behaviour, and other fundamentals a Tally-style accounting app must get right.
**Method used to produce this plan:** The core keyboard infrastructure was read in full (`src/shortcuts/*`, `keyboardListHandlers.ts`, `ExitConfirmModal.tsx`, `VoucherModal.tsx`, `electron/main.cjs`), and the rest of the codebase was scanned with pattern searches (greps). Every finding below lists its evidence. Items marked **(verify)** were inferred from a scan and must be confirmed by you in the actual code/UI before fixing.

---

## 0. Rules for Anti-Gravity (read first)

The owner's main complaint: *many basic things were reported "done" but are not actually done.* To prevent that:

1. **Work one section at a time**, in the order given in Section 6. Do not start the next section until the current one passes its acceptance checks.
2. **No item is "done" without an automated test.** Each item below has an *Acceptance* line. Write a Vitest and/or Playwright test that proves exactly that line. If it cannot be automated, say so explicitly.
3. **Fix the class, not the instance.** If one modal has a bug, find every modal with the same bug using the Discovery commands in Section 5, and fix them all in the same change.
4. **Never invent a second keyboard system.** Everything goes through `useShortcut` / `useKeyboardListNav` / `typingGuard.ts` (engineering rule in `AGENTS.md`). Extend them; do not bypass them.
5. **At the end of each section, print a table**: `Item | Files changed | Test file | PASS/FAIL`. Do not write "all done" without this table.
6. Run `npm run check` after each section. Do not weaken or delete existing tests to make them pass.
7. Do not change accounting logic, migrations or money/quantity handling unless the item says so.

---

## 1. What is already good (do not rebuild)

- `src/shortcuts/typingGuard.ts` + `useShortcut.ts` is a sound design: typing guard, topmost-modal ownership for Esc, scope system, capture-phase listener.
- Only `useKeyboardListNav.ts` registers its own window `keydown` listener (no stray raw listeners elsewhere).
- No same-scope duplicate key combos were found in the shortcut definitions (Esc and F12 repeat only across different scopes, which is intended).
- `main.cjs` already has single-instance lock, `minWidth/minHeight`, removed menu bar, and a close-interception (`app:request-close`).

The problems are **not** in the core guard. They are in the ~45 popups that each hand-build their own behaviour, and in a few fundamentals around them.

---

## 2. The Keyboard Contract (the single rulebook)

Implement and test against this table. If a screen violates a row, it is a bug.

| Situation | Required behaviour |
| :--- | :--- |
| Any popup open | **The background screen receives zero keys**: no shortcuts, no list navigation, no typing, no Tab. |
| Popup opens | Focus moves inside it immediately: first input, else its main list, else the *safe* button. Destructive confirms ("Delete", "Quit") focus the safe button (No / Stay). |
| `Esc` | Closes **only the top-most popup**. If the popup has unsaved edits, ask "Discard changes?" first. With no popup open, existing back-navigation applies. |
| `Ctrl+Enter` | Confirms/saves the popup from any field. |
| `Enter` in a form field | Moves to the next field; on the last field, runs the primary action. `Shift+Enter` moves back. In a list: opens the row. On a button: presses that button. |
| `Tab` / `Shift+Tab` | Cycles **inside the top-most popup only**. Never reaches the background. |
| Arrow keys | Move in lists/grids; move the caret inside text fields. |
| Popup closes | Focus returns to the element that opened it (or the nearest sensible control if it no longer exists). |
| Clicking the dark backdrop | Must not break keyboard control (focus must stay inside the popup). Whether it closes the popup is per-popup; destructive and data-entry popups must **not** close on backdrop click. |
| Stacked popups (popup opened from a popup) | Only the newest one reacts. Closing it hands control back to the one below. |

---

## 3. P0 — Popup / background-key problems (the owner's main complaint)

### P0-1. There is no shared popup component (root cause)

- **Evidence:** ~46 files use `fixed inset-0` overlays; each re-implements `data-modal-root`, ref, focus, Esc. There is no `ModalShell`, no focus-trap hook, no focus-restore anywhere (searches for focus trap / `previouslyFocused` / `returnFocus` return nothing outside grid and calculator code).
- **Fix:** Create `src/components/common/ModalShell.tsx` and a hook `src/shortcuts/useModalBehavior.ts`. The shell must:
  1. Render the backdrop + dialog with `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, and `data-modal-root="true"`.
  2. Register itself in a **modal stack** (push on mount, pop on unmount) — see P0-7.
  3. Move focus in on open (`data-autofocus` attribute marks the preferred element; else first focusable; prop `initialFocus="safe-button"` for destructive confirms).
  4. **Trap Tab/Shift+Tab** inside the dialog.
  5. **Restore focus** to the previously focused element on close.
  6. Wire `dialog_dismiss` (Esc) and `dialog_confirm` (Ctrl+Enter) through the existing `useShortcut({ scope: 'dialog', modalRootRef })`. Props: `onDismiss`, `onConfirm?`, `isDirty?`, `closeOnBackdrop?` (default `false`).
  7. Make the backdrop `onMouseDown={e => e.preventDefault()}` so clicking it does not drop focus to `<body>`.
  8. Set `inert` (or `aria-hidden`) on the app root (`#root` sibling container) while any popup is open, as a second safety net against background Tab/click focus. If `inert` causes issues in Electron 37, document it and rely on the trap.
  9. Use stack depth for z-index (`z-index = 50 + depth*10`) instead of hard-coded `z-50 / z-[60] / z-[70] / z-[80]`.
- **Acceptance:** Playwright test: open any popup, press `Tab` 40 times and `Shift+Tab` 40 times → `document.activeElement` is always inside the popup. Close with `Esc` → focus is back on the opener.

### P0-2. Five overlays are not registered as popups at all

- **Evidence:** these files contain `fixed inset-0` but no `data-modal-root`, no Esc handling:
  - `src/components/compliance/ComplianceCalendarView.tsx` (~line 237)
  - `src/components/institution/TrustSchoolView.tsx` (~line 217)
  - `src/components/tax/TdsRegisterSection.tsx` (~line 186)
  - `src/components/banking/ChequeRegisterSection.tsx` (~line 235)
  - `src/components/common/BackendError.tsx`
- **Effect:** `hasOpenModal()` / `topModal()` cannot see them, so the report/list *behind* them keeps handling arrows, Enter, letters and shortcuts. This matches the owner's symptom exactly.
- **Fix:** Migrate all five to `ModalShell`.
- **Acceptance:** For each, open the popup, press `ArrowDown`, `Enter`, a letter and `Alt+G` → nothing changes in the background (assert background selected-row/state unchanged).

### P0-3. Popups where Esc does nothing (keyboard-trapped)

- **Evidence:** `useShortcut.ts` returns early on Esc when `hasOpenModal()` is true and the popup is not the owner. These popups have `data-modal-root` but **no Esc/dismiss handler**: `LockDateModal.tsx`, `PartnerModal.tsx` (`partners/`), `SaveViewModal.tsx` (`reports/`), `ProfitAllocationWizard.tsx`. `VoucherModal.tsx` has none inside the file (it relies on a global handler in `KeyboardManager` — **verify** that Esc, and the discard-draft prompt, work from every field and from the header date field).
- **Effect:** background Esc is blocked correctly, but nothing closes the popup, so the user must use the mouse.
- **Fix:** migrate to `ModalShell` (Esc/Ctrl+Enter come for free). For popups with forms, pass `isDirty`.
- **Acceptance:** one parameterized test that opens *every* popup in a registry list (see P0-9) and asserts `Esc` closes it.

### P0-4. Sixteen popups never move focus inside on open

- **Evidence:** `data-modal-root` files with no `.focus(` / `autoFocus`: `AppearanceModal`, `NewCompanyWizard`, `LockDateModal`, `CostCentreModal`, `DiscardDraftModal`, `BillAllocationModal`, `VoucherModal`, `RecurringVouchersModal`, `EditLogDiffModal`, `LedgerQuickGroupModal`, `AlterMasterModal`, `MoveGroupParentModal`, `ProfitAllocationWizard`, `StockItemVouchersModal`, `ThermalReceiptPrint`, `TaxInvoicePrint`.
- **Note:** some of these may set focus in a child component — **verify per file**, but fix any that do not end up with focus inside on open.
- **Effect:** keys typed right after opening go to the opener/background (focus is still there or on `<body>`).
- **Fix:** handled centrally by `ModalShell` focus-on-open (P0-1). Mark preferred fields with `data-autofocus`.
- **Acceptance:** parameterized test: after opening each popup, `document.activeElement` is inside it.

### P0-5. No Tab trap, no background `inert`

- **Evidence:** the only Tab handling in popup-related code is in `SearchableSelect.tsx`. No `inert` / `aria-hidden` on the background anywhere.
- **Fix:** `ModalShell` (P0-1, items 4 and 8).
- **Acceptance:** see P0-1.

### P0-6. No focus restore on close

- **Evidence:** none exists for popups.
- **Effect:** after closing a popup (especially inside a voucher or master entry), the cursor lands on nothing and the user must click or Tab from the start.
- **Fix:** `ModalShell` captures `document.activeElement` on mount, refocuses on unmount (if still in the DOM; otherwise nearest focusable ancestor/list).
- **Acceptance:** open Bill Allocation / Cost Centre from a voucher row, press `Esc` → the same voucher cell is focused.

### P0-7. "Top-most popup" is decided by DOM order, not by open order

- **Evidence:** `typingGuard.ts → topModal()` returns the *last* `[data-modal-root]` in the document. React render order follows the component tree, not the order popups were opened. A popup opened later but rendered earlier in the tree is treated as *not* on top; a `createPortal` popup (as in `SearchableSelect`) is appended to `<body>` and always counts as last.
- **Fix:** replace the DOM query with a **modal stack registry** (`src/shortcuts/modalStack.ts`): `pushModal(el)`, `popModal(el)`, `topModal()`. `ModalShell` pushes/pops. Keep `data-modal-root` for tests and CSS. Keep `hasOpenModal()` as `stack.length > 0`. Update `isListFocusedOverlay` in `keyboardListHandlers.ts` to use the same stack.
- **Acceptance:** unit test: push A, push B → `topModal() === B`; pop B → `topModal() === A`, independent of DOM order. Playwright: open a voucher, then Bill Allocation, then a "Create (Alt+C)" master on top; only the newest reacts, and closing each one hands control back in order.

### P0-8. `useKeyboardListNav` has no popup guard of its own

- **Evidence:** `src/shortcuts/useKeyboardListNav.ts` only checks `isTypingTarget`. Popup protection exists only if the consumer remembers to call `isListFocusedOverlay` (today `KeyboardList.tsx` and `ReportGrid.tsx` do; the hook itself does not enforce it).
- **Fix:** give the hook an optional `ownerRef`; inside the hook, if a popup is open and `ownerRef.current` is not inside the top popup, return before calling the handler. Make `ownerRef` mandatory in the hook signature (TypeScript error if missing) so new lists cannot forget.
- **Acceptance:** unit test with a fake popup open: the handler of a background list is never called.

### P0-9. Prevent this from ever coming back (automated guard)

- Add an **ESLint rule or a Vitest "architecture test"** that fails if any `.tsx` file contains `fixed inset-0` but does not render `ModalShell` (allow-list: `ModalShell.tsx` itself, print preview if justified).
- Add a **popup registry test**: a single list of every popup (id + how to open it). A generated Playwright test loops over it and asserts: focus-inside, Tab-trap, Esc-closes, focus-restored, background-silent. Adding a new popup without registering it fails the architecture test.
- **Acceptance:** CI (`npm run check`) fails when a new unmanaged overlay is added.

### P0-10. Two competing key systems inside one popup

- **Evidence:** `ExitConfirmModal.tsx` handles keys through `useShortcut` (Esc / Ctrl+Enter) **and** a hand-written `onKeyDown` on the overlay (Y, N, arrows, Enter). The `onKeyDown` stops working as soon as focus leaves the dialog (e.g. after a backdrop click), while the `useShortcut` part keeps working — behaviour becomes inconsistent.
- **Fix:** keep Y/N/arrows/Enter, but register them through the shell (a `keyHandlers` prop that is attached at window level and gated by top-popup ownership), not through an element-level `onKeyDown`. Apply the same to any popup with its own `onKeyDown` for navigation (68 files use `onKeyDown`; review the popup ones).
- **Acceptance:** in the Quit prompt, click the backdrop, then press `N` / `Y` / arrows / `Enter` → all still work exactly as before the click.

---

## 4. P1 — Fundamentals that are missing or unsafe

### P1-1. Developer tools are enabled in the shipped app

- **Evidence:** `electron/main.cjs` ~line 178: `Ctrl+Shift+I` toggles DevTools unconditionally.
- **Why it matters:** this is accounting software; DevTools exposes the renderer, IPC bridge and data. A user can open it by accident.
- **Fix:** only allow when `!app.isPackaged` or when env var `LEKHA_DEVTOOLS=1` is set. Also set `webPreferences.devTools = !app.isPackaged`.
- **Acceptance:** unit/smoke test: in packaged mode the shortcut does nothing.

### P1-2. 86 `type="number"` inputs (many are money / quantity / rate)

- **Evidence:** `grep 'type="number"'` → 86 hits, including donation amount, fee receipt, TCS rate, asset rate, price-level slabs.
- **Problems:** mouse wheel and `ArrowUp/ArrowDown` silently change values; `e`, `+`, `-` are accepted; browser decides decimal formatting; value goes through floating-point strings, which conflicts with the project rule *"zero float money; integer paise / qty_milli"*.
- **Fix:** create three shared components in `src/components/common/`: `MoneyInput` (rupees ↔ integer paise via `src/utils/formatters.ts`), `QtyInput` (thousandths), `PercentInput` (basis points). Implementation: `<input type="text" inputMode="decimal">`, allow only digits and one decimal point, max 2 (money/percent) or 3 (qty) decimals, no wheel/arrow stepping, right-aligned, select-all on focus, Indian grouping on blur. Replace all 86 usages. Where a plain integer is correct (e.g. days, count), use `IntInput`.
- **Acceptance:** tests: wheel and arrows never change the value; typing `1e5` or `--` is rejected; `1,23,456.50` round-trips to integer paise `12345650` with no float math.

### P1-3. Select-all-on-focus is almost absent

- **Evidence:** only ~4 occurrences of `.select()` / select-on-focus across the app.
- **Why it matters:** in Tally-style entry, tabbing into a field must select its contents so the user can overtype. Without it, users append digits to old values (wrong amounts).
- **Fix:** one global delegated handler (capture-phase `focusin` in `App.tsx`, via a small hook in `src/shortcuts/`) that calls `select()` on text/number-like inputs, excluding fields with `data-no-select-on-focus` and excluding focus caused by a mouse click (so users can still place the caret by clicking).
- **Acceptance:** Tab into a money field with a value → the whole value is selected; mouse click into it → caret placed, nothing selected.

### P1-4. Enter-to-next-field is not general

- **Evidence:** a "move to next field" helper was found only in `InlineMasterModal.tsx`. **(verify)** voucher grids may have their own; popup forms (Lock Date, Cost Centre, Partner, Alter Master, wizards, Settings panels) probably rely on the browser default.
- **Fix:** `useEnterAsTab(formRef)` hook (also built into `ModalShell` forms): Enter → next focusable field; last field → primary action; `Shift+Enter` → previous; skip disabled/hidden fields; do not hijack Enter in `<textarea>` or on buttons or inside a combobox that is selecting an option.
- **Acceptance:** per popup form, a test that types a value and presses Enter through every field and reaches the save action.

### P1-5. Unsaved-changes protection only covers vouchers

- **Evidence:** `hasUnsavedDraft` / `isDirty` exist only for the voucher draft (`useVoucherForm.ts`, `ExitConfirmModal`). `main.cjs` correctly intercepts window close, but other popups (Alter Master, Partner, Company form, wizards) silently discard on `Esc`.
- **Fix:** `ModalShell` `isDirty` prop → on `Esc`/close shows the existing Discard prompt pattern (`DiscardDraftModal`). Make "unsaved anything" feed the quit prompt too.
- **Acceptance:** edit a field in Alter Master, press `Esc` → discard prompt; press `Esc` again → returns to the form; confirm → closes.

### P1-6. Small-laptop window size is larger than the screen

- **Evidence:** `main.cjs` sets `minWidth: 1120, minHeight: 700` (device-independent pixels). A 1366×768 laptop at 125% Windows scaling has about 1092×614 usable DIPs, so the window cannot shrink to fit and the bottom (save bar) / right side can go off-screen. The audit report lists this resolution as an open review item.
- **Fix:** lower to about `minWidth: 980, minHeight: 600` **(verify)** and run the voucher, Trial Balance and Gateway screens at a 1092×614 viewport; fix any clipping (sticky save bar, scroll containers). Consider an automatic compact density mode below 700px height.
- **Acceptance:** Playwright at 1092×614: voucher save bar fully visible, no horizontal scrollbar on the main shell, popups fit (`max-h-[calc(100vh-2rem)]` with internal scroll).

### P1-7. Double-submit protection is partial

- **Evidence:** only ~14 mentions of `isSaving/isSubmitting/savingRef` across the app, while `Ctrl+Enter` and `Enter` can fire quickly twice.
- **Fix:** put a ref-based "busy" lock in `ModalShell`'s `onConfirm` wrapper and in the voucher post action; ignore a second confirm while the first is in flight. Disable the primary button while busy.
- **Acceptance:** fire `Ctrl+Enter` twice within one frame in a test → exactly one voucher/master is created.

---

## 5. Discovery commands (find the long tail yourself)

Run these before and after each section and paste the counts in your report. The target is zero for lines marked ✱.

```bash
# ✱ overlays that are not managed popups
grep -rl "fixed inset-0" src --include=*.tsx | xargs grep -L "ModalShell"

# ✱ raw window key listeners outside the two allowed hooks
grep -rnE "addEventListener\(\s*['\"]key(down|up|press)" src \
  | grep -vE "useShortcut.ts|useKeyboardListNav.ts"

# ✱ element-level onKeyDown inside popups (candidates for P0-10)
grep -rl "data-modal-root" src --include=*.tsx | xargs grep -ln "onKeyDown"

# ✱ number inputs still not using Money/Qty/Percent/Int input
grep -rn 'type="number"' src --include=*.tsx

# hard-coded z-index on overlays (should come from stack depth)
grep -rnE "z-\[?[0-9]+\]?" src --include=*.tsx | grep -E "fixed inset-0"

# popups without any initial-focus mechanism
grep -rl "data-modal-root" src --include=*.tsx | xargs grep -LE "\.focus\(|autoFocus|data-autofocus"
```

---

## 6. Order of work

| Step | Scope | Why this order |
| :--- | :--- | :--- |
| 1 | `modalStack.ts`, `ModalShell`, `useModalBehavior`, update `typingGuard.ts`, `keyboardListHandlers.ts`, `useKeyboardListNav.ts` (P0-1, 7, 8) | Everything else depends on this foundation. |
| 2 | Migrate the 5 unmanaged overlays (P0-2) | Biggest visible bug; small files. |
| 3 | Migrate Esc-less popups (P0-3) and no-focus popups (P0-4) | Uses the shell; mostly deletion of duplicate code. |
| 4 | Migrate remaining popups to the shell; fix `ExitConfirmModal` double system (P0-10) | Removes the long tail. |
| 5 | Popup registry + architecture tests (P0-9) | Locks the gains in. |
| 6 | `MoneyInput` / `QtyInput` / `PercentInput` + replace all (P1-2) | Largest mechanical change; do after popups are stable. |
| 7 | Select-on-focus (P1-3), Enter-as-Tab (P1-4) | Easy global wins. |
| 8 | Dirty-check on close (P1-5), busy lock (P1-7) | Uses shell props. |
| 9 | DevTools gate (P1-1), window size & 1092×614 layout (P1-6) | Independent; small. |

---

## 7. Final report Anti-Gravity must deliver

1. The per-section table from Rule 5.
2. Before/after counts from Section 5's discovery commands.
3. The list of every popup in the registry with its test status.
4. A list of anything in this plan that was **not** done or was found to be already correct, with the reason. Do not hide items.
5. `npm run check`, `npm run build`, `npm run smoke`, and `npm run test:e2e` results.

---

## 8. Out of scope for this plan (not reviewed)

Accounting logic, GST/TDS engines, Tally import, database migrations and report calculations were **not** reviewed here. A separate pass is needed for the review items in the audit report (50k-voucher scale, GSTN JSON v3.x, code signing, auto-backups).
