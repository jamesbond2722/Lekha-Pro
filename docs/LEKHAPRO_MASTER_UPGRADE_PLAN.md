# LekhaPro — Complete End-to-End Architecture, UI/UX, Feature, Industry Benchmark & Upgrade Blueprint

**Audience:** Anti-Gravity (AI coding agent). Read this entire document before touching any code.  
**Owner Profile:** Practising accountant (non-developer). Every progress update back to the owner MUST be in plain English with exact keys/steps to test on screen.  

> **OWNER QUICK START (BEFORE YOU START PHASE 1):**
> - **Model to select now:** `Gemini 4 Carbon`
> - **Thinking Level:** `High` *(use `Medium` if you want to conserve 5-hour quota)*
> - **Mode:** `Fast` *(do NOT use Planning mode — this file is already the plan)*
> - **Paste this exact starter prompt into a NEW chat:**
>   `Read docs/LEKHAPRO_MASTER_UPGRADE_PLAN.md in full, then execute ONLY Phase 1 (one task per commit). Stop after Phase 1 finishes and print the Phase-End Report + Next-Phase Model Switch Handoff Box from Section 15.`

**Scope:** One consolidated master blueprint covering:
1. Core Modal, Focus & Keyboard Architecture (P0)
2. Shortcut Engine Overhaul & Truth Sync (P0)
3. Tally Live Sync, Transaction Linking & Opening Balance Parity (P0)
4. Universal Print Engine & Smart A4 Invoice PDF Redesign (P0)
5. Universal Export Studio (`Alt+E`) (P0)
6. UI/UX Polish, Visual Hierarchy & 1366×768 Laptop Ergonomics (P1)
7. Complete Feature-by-Feature Hardening Audit (Vouchers, Masters, Reports, GST, Banking, Inventory, Tax, Trust/School, Auth/Backup) (P1)
8. Core Safety Primitives (`MoneyInput`, `Enter-as-Tab`, `isDirty`, Busy Lock, DevTools Gate) (P1)
9. 50,000+ Voucher Scale, Crash Safety & Windows Production Hardening (P2)
10. **Industry Benchmark Comparison (LekhaPro vs. TallyPrime, Zoho Books, Busy, Marg ERP & Vyapar)** & **Competitive Feature Additions (v1.1 → v2.0)** (P2/P3)

---

## 0. Mandatory Execution Rules for Anti-Gravity

The owner has not manually tested every sub-module yet and is frustrated that basic issues were previously marked "done" while still broken on screen. To eliminate regressions permanently:

1. **Read `AGENTS.md`, `docs/DECISIONS.md`, and `docs/PROGRESS.md` first.**
   - Money MUST stay integer **paise** (`100 paise = ₹1`); quantities MUST stay integer **thousandths (`qty_milli`)**; rates in **basis points (`bps`)**. Never introduce floating-point math.
   - Every source file MUST remain **under 300 lines** (split cleanly into focused helpers/hooks).
   - Use **semantic theme tokens only** (`bg-app`, `bg-surface`, `text-fg`, `border-line`, `bg-accent`, `text-accent-fg`, etc.) — `npm run check:colors` must stay at `0` violations across all 5 themes.
   - Use plain Indian accounting wording (`src/content/glossary.ts`) — `npm run check:wording` must stay at `0` violations.
   - Do **NOT** install new npm packages without asking the owner first.
2. **Fix the ROOT ARCHITECTURE, not symptoms.** Never patch one modal or one screen with ad-hoc hacks. Build the shared primitive first (`ModalShell`, `ShortcutRegistry`, `MoneyInput`, `useReportShortcuts`, `UniversalPrintExport`), then migrate every consumer onto it.
3. **One numbered task = one clean git commit.** Work strictly in the order in **Section 14**. Do not start the next phase until the current phase passes all acceptance checks.
4. **No item is "done" without automated proof (Two-Tier Verification Rule for Phases 2–9):**
   - **During edits / debugging:** run `npm run verify:quick` (or the single changed test file `npx vitest run tests/<file>.test.tsx`).
   - **At the end of a phase (once before committing):** run `npm run verify:gate` + **ONLY that phase's Playwright E2E spec** (do **NOT** re-run an E2E spec if no source files changed since it passed; run the full `npm run test:e2e` suite once in Phase 8).
   Paste the **real command output** and the mandatory **Verification Table**:
   `Item | Files Changed | Test File | PASS/FAIL`
5. **Never invent a second keyboard system.** Everything must flow through `useShortcut` / `shortcutRegistry.ts` / `useKeyboardListNav` / `typingGuard.ts` / `modalStack.ts`.
6. **Update `docs/PROGRESS.md`** in the same commit for every completed task.
7. **MANDATORY STOP & MODEL-SWITCH HANDOFF AFTER EVERY PHASE:**
   - **STOP** automatically after completing the requested phase. Do **NOT** auto-continue into the next phase.
   - End every phase report with the **Next-Phase Model Switch Handoff Box** (exact format in **Section 15**), explicitly telling the owner:
     1. Which **Model**, **Thinking Level**, and **Mode** to switch to (looked up directly from the **Section 14** table).
     2. Whether to open a **New Chat** (always **YES** to save tokens).
     3. The exact **1-line copy-paste prompt** to paste into the new chat to begin the next phase.
   - **Token-saving rule during work:** During edits/debugging, run `npm run verify:quick` (or the single changed test file `npx vitest run tests/<single-file>.test.tsx`); at the end of the phase (once before committing), run `npm run verify:gate` + ONLY that phase's Playwright E2E spec (do NOT re-run an E2E spec if no source files changed since it passed; run the full `npm run test:e2e` suite once in Phase 8).

---

## 1. The Keyboard & Popup Contract (Single Rulebook)

Every screen, modal, dropdown, and grid in LekhaPro MUST obey this contract. Any deviation is a bug.

| Situation | Required Behaviour |
| :--- | :--- |
| **Any popup open** | **Background screen receives ZERO keys**: no shortcuts (`Ctrl+1..9`, `Alt+T`, `Ctrl+N`, `F1–F12`, `V`, `G`), no list arrows, no typing, no `Tab`. |
| **Popup opens** | Focus moves inside immediately: `[data-autofocus]` → first input → main list → safe button. Destructive confirms ("Delete", "Quit", "Discard") focus the **safe** button (`No` / `Stay` / `Keep Editing`) and button labels MUST honestly match what `Enter` executes. |
| **`Esc`** | Closes **only the top-most layer**: open dropdown (`SearchableSelect`/`ToolsMenu`) → grid cell step-back `(row, col > 0)` → top-most popup (with `isDirty` prompt if edited) → report drill-down unwind → tab close. |
| **`Ctrl+Enter`** | Confirms/saves the top-most popup from any field (protected by double-submit busy lock). |
| **`Enter` in a form** | Moves to the next focusable field; on the last field, runs the primary action. `Shift+Enter` moves back. In a list: opens the row. On a button: activates that button. |
| **`Tab` / `Shift+Tab`** | Cycles **strictly inside the top-most popup**. Never escapes to TopBar, TabBar, Sidebar, or background screen. |
| **Popup closes** | Focus returns immediately to the exact element that opened it (or nearest valid focusable control). |
| **Clicking dark backdrop** | `onMouseDown={e => e.preventDefault()}` so clicking backdrop NEVER drops focus to `<body>` or breaks `Y`/`N`/`Esc`/`Enter`. Destructive & data-entry popups must **not** close on backdrop click. |
| **Stacked popups** | Controlled by **open order + priority tier**, NEVER by JSX/DOM order. Critical popups (`ExitConfirmModal`, `DiscardDraftModal`, `AppDialogHost`) ALWAYS stack above normal popups (`ReportF12Modal`, `CustomExportModal`, `TaxInvoicePrint`). |

---

## 2. Pillar 1 — Modal Stack, `<ModalShell>`, Focus Trap & Popup Isolation (P0)

### 2.1 Root Causes Verified in Codebase
- **0 of 46 modals** have a `Tab`/`Shift+Tab` focus trap or focus restoration on close.
- **`topModal()` uses fragile DOM order** (`querySelectorAll('[data-modal-root]')`), not open order. In `GatewayGlobalModals.tsx` (lines 77–86), `ExitConfirmModal` (`z-50`) renders *before* `TaxInvoicePrint`, `ReportF12Modal`, and `CustomExportModal` (`z-[60]`), so opening Exit while Export/Print/F12 is open traps `ExitConfirmModal` underneath.
- **Window `X` close deadlocks on Login / Lock / Owner Setup screens:** `electron/main.cjs` (line 185) intercepts close and sends `app:request-close`, but `onRequestClose` is only mounted inside `GatewayLayout.tsx` (unmounted during `AuthGate`).
- **`ExitConfirmModal.tsx` contradicts its own label & has two competing key systems:** Line 124 labels Quit as `"Yes, Quit (Enter)"`, yet line 28 focuses `stayButtonRef` (`"No, Stay (Esc)"`) and routes `Enter` to `onStay()`. Also mixes `useShortcut` with element-level `onKeyDown` (breaks if backdrop is clicked).
- **`DiscardDraftModal.tsx` never auto-focuses:** Focus stays in the background voucher input, so typing/arrows/Backspace keep editing the voucher behind the popup.
- **5 full-screen overlays lack `data-modal-root="true"` (background 100% live):**
  1. `src/components/compliance/ComplianceCalendarView.tsx`
  2. `src/components/institution/TrustSchoolView.tsx`
  3. `src/components/tax/TdsRegisterSection.tsx`
  4. `src/components/banking/ChequeRegisterSection.tsx`
  5. `src/components/common/BackendError.tsx`
- **14 modals are in the `Escape` dead-zone** (carry `data-modal-root="true"` with ZERO `scope: 'dialog'` handler while `useShortcut.ts:77–85` blocks `KeyboardManager`'s global `Esc`):
  `LockDateModal`, `VoucherModal`, `VoucherControlWarningModal`, `AppDialogHost`, `ChequeBookAndPrintModals`, `ChequeBounceAndAdviceModals`, `BatchExpiryAndSerialModal`, `LedgerQuickGroupModal`, `MoveGroupParentModal`, `PartnerModal`, `ProfitAllocationWizard`, `OutstandingReminderModal`, `SaveViewModal`, `UnmappedAccountsModal`.
- **16 modals never move focus inside on open:** `AppearanceModal`, `NewCompanyWizard`, `LockDateModal`, `CostCentreModal`, `DiscardDraftModal`, `BillAllocationModal`, `VoucherModal`, `RecurringVouchersModal`, `EditLogDiffModal`, `LedgerQuickGroupModal`, `AlterMasterModal`, `MoveGroupParentModal`, `ProfitAllocationWizard`, `StockItemVouchersModal`, `ThermalReceiptPrint`, `TaxInvoicePrint`.

### 2.2 Required Fixes
- **Task P0-1 (`modalStack.ts`, `ModalShell.tsx`, `focusTrap.ts`):**
  - Create `src/shortcuts/modalStack.ts`: ordered stack with priority tiers (`normal`: `z = 1000 + depth * 10`; `critical`: `z = 2000 + depth * 10`). Expose `pushModal`, `popModal`, `topModal`, `hasOpenModal`, `isTopModal`.
  - Create `src/components/common/ModalShell.tsx` (rendered via `createPortal(..., document.body)`):
    - Sets `role="dialog"` (or `alertdialog`), `aria-modal="true"`, `data-modal-root="true"`, `data-modal-stack-top`.
    - Captures `previouslyFocused` on mount; restores focus on unmount.
    - Auto-focuses `[data-autofocus]` → first focusable → safe button (`initialFocus="safe-button"`).
    - Hard `Tab` / `Shift+Tab` focus trap + document `focusin` escape guard + backdrop `onMouseDown={e => e.preventDefault()}`.
    - Sets `inert` on `#root` sibling container while stack is non-empty (verify in Electron 37; document if fallback needed).
    - Central `Esc` (`onDismiss` with `isDirty` discard check), `Ctrl+Enter` (`onConfirm` with double-submit busy lock), and window-level top-modal `keyHandlers` prop (for `Y`/`N`/`ArrowLeft`/`ArrowRight`/`Enter` in confirm dialogs).
    - Responsive max-height (`max-h-[calc(100vh-2rem)]`) with sticky header/footer and internal scroll body so no modal ever clips on 720p/768p laptops.
  - Update `typingGuard.ts` and `keyboardListHandlers.ts` to read from `modalStack.ts`.
  - Update `useKeyboardListNav.ts` to require `ownerRef` and automatically ignore events whenever `hasOpenModal()` is true and `ownerRef.current` is not inside `topModal()`.
- **Task P0-2 (Root Window Close + Critical Confirm Dialogs):**
  - Move `electronAPI.onRequestClose` listener to `src/App.tsx` (above `AuthGate`) so clicking `X` on Login/Setup/Lock screens closes cleanly.
  - Migrate `ExitConfirmModal`, `DiscardDraftModal`, `AppDialogHost`, and `VoucherControlWarningModal` to `<ModalShell priority="critical">`. Fix `ExitConfirmModal` button labels so they 100% match what `Enter` executes, and unify `Y`/`N`/`Arrows`/`Enter` through `ModalShell`'s `keyHandlers`.
- **Task P0-3 (Migrate All 5 Unmarked Overlays + All 14 `Esc` Dead-Zone Modals + Remaining Modals):**
  - Migrate every modal in `src/components/` onto `<ModalShell>` and delete dead modal-closing branches in `KeyboardManager.tsx` (lines 155–200).
  - Replace incomplete `anyModalOpen` boolean list in `KeyboardManager.tsx` (lines 62–74) with `hasOpenModal()`.
- **Task P0-4 (Automated Regression Guard):**
  - Add `scripts/check-modals.mjs` (wired into `npm run check`) that fails if ANY `.tsx` file uses `fixed inset-0` outside `ModalShell.tsx`.

---

## 3. Pillar 2 — Shortcut Engine Overhaul (Zero Collisions, Zero Dead Keys)

1. **Fix Capture-Phase Hijacking (`useShortcut.ts:116` vs `useGridNavigation.ts:91,128`):**
   - Centralize into `src/shortcuts/shortcutRegistry.ts` with ONE `window` `keydown` listener and explicit priority layers (`dialog: 500 > control/grid: 400 > voucher/report/list: 300 > gateway: 200 > global: 100`).
   - Respect `e.defaultPrevented` so open dropdowns (`SearchableSelect`, `ToolsMenu`) and grid cells (`useGridNavigation`) handle `Esc` (cell step-back / close dropdown) and `Alt+C` (contextual inline create) BEFORE `global` `KeyboardManager`.
2. **Close Modal-Bypass Leaks:**
   - Gate `Alt+1..9` (`tab_jump_1_9`) in `useShortcut.ts:105` through `canRunShortcut()`.
   - Remove `allowInModalOpen: true` from `Alt+T` (`shortcutDefinitions.ts:118`) and `Ctrl+N` (`utilityShortcutDefs.ts:15`).
3. **Fix Dead & Ghost Shortcuts:**
   - Wire `Alt+X` (`cancel_voucher`) in `VoucherView` (`voucher`) and `DayBookView`/`LedgerStatementView` (`report`); remove dead `global` handler in `KeyboardManager.tsx:137`.
   - Wire `Ctrl+E` (`alter_voucher`) in `VoucherView` (`voucher`) to unlock Read-Only Display mode into Alter mode.
   - Wire `Alt+F` (`ledger_show_all`) in `LedgerPicker` / `VoucherView` (`voucher`).
   - Remove ghost `open_plugins` handler from `KeyboardManager.tsx:113`.
4. **Resolve `Alt+2` vs Tab Jump Collision:**
   - Scope `Alt+2` (`duplicate_voucher`) strictly to `voucher` and `report` (registers), and move Tab Jump to **`Ctrl+1..9`** (browser/VS Code standard, zero collision with Tally `Alt+2`). Update `ShortcutsModal` and `TabBar` tooltips.
5. **Strict `matchesShortcut()` & Cross-Scope Conflict Test (`shortcutMap.ts`):**
   - Always reject `e.metaKey === true` unless explicitly requested.
   - Enforce `!!e.shiftKey === !!s.shiftKey` (explicitly allow shifted punctuation like `?`).
   - Upgrade `detectShortcutConflicts()` to catch cross-scope overlaps and enforce `expect(detectShortcutConflicts()).toEqual([])` in `tests/shortcuts.test.ts`.
6. **Universal Report Shortcuts Hook (`src/hooks/useReportShortcuts.ts`):**
   - Wire `F12` (Configure), `Alt+F12` (Multi-Filter), `Alt+F1` (Detailed), `Ctrl+F` (Search), `Ctrl+P`/`Alt+P` (Print), `Alt+E` (Export), `Alt+R`/`Alt+U` (Hide/Restore) identically across ALL 12 report views.
7. **Single-Path `Ctrl+A` Save:** Ensure `Ctrl+A` in vouchers does not double-fire between `useGridNavigation.ts:70` and `VoucherFooter.tsx:91`.
8. **`ShortcutsModal` Truth Sync:** Render 100% from `SHORTCUT_DEFINITIONS` and add `tests/shortcutTruthSync.test.ts` verifying every defined action has a real live handler.

---

## 4. Pillar 3 — Tally Live Sync, Transaction Linking & Opening Balance Parity (CRITICAL)

### 4.1 Owner-Reported Symptoms
1. **Tally Live Sync (Port 9000) errors out every single time.**
2. **Trial Balance shows ONLY balances with NO linked transactions / drill-down**, and transactions are not properly linked across **Balance Sheet, Profit & Loss, and Trial Balance**.
3. **Opening Balance Difference appears in LekhaPro** even when Tally has **ZERO** Opening Balance Difference.

### 4.2 Forensic Fixes Required
Inspect and fix: `liveTallyConnector.ts`, `liveTallyMastersSync.ts`, `liveTallyQueries.ts`, `liveTallyTransport.ts`, `tallyImportEngine.ts`, `tallyImportHelpers.ts`, `tallyOpeningSyncHelper.ts`, `tallyNodeXmlParser.ts`, `tallyGuidUpsertHelper.ts`, `trialBalanceReport.ts`, `balanceSheetReport.ts`, `pnlReport.ts`, `trialBalanceDiagnostics.ts`.

1. **Bulletproof Live Tally Sync (Port 9000):**
   - **Actionable Error Diagnostics:** Never show a generic error. Surface the exact cause: Port 9000 unreachable (with 1-line TallyPrime F1 → Settings → Connectivity fix), Company Name mismatch, XML timeout, or malformed XML.
   - **XML Sanitizer + Chunked Fetching:** Strip illegal XML control chars (`[\x00-\x08\x0B\x0C\x0E-\x1F]` and `&#4;`) BEFORE parsing. Fetch vouchers in **month-by-month** (or 15-day) chunks with progress bar (`Syncing Apr 2025... 3/12`) and retry-on-timeout.
   - **Pre-Sync Automatic `.lekhabak` Snapshot:** Automatically save a timestamped backup before any Live Sync or XML import modifies the database, with a 1-click "Rollback Last Sync" button.
   - **Atomic Transactions:** Wrap each batch in a SQLite transaction so a mid-sync failure never leaves orphaned voucher headers without `voucher_entries`.
2. **Fix Disconnected Transactions Across TB / Balance Sheet / P&L:**
   - **Active FY Auto-Alignment:** After sync, inspect `MIN(voucher_date)` and `MAX(voucher_date)`. Automatically align/create the matching Financial Year in `financial_years` and switch the active period to it—so TB, P&L, and BS never open on an empty FY showing only opening balances!
   - **Strict Ledger Resolution on `voucher_entries`:** Normalize ledger names (trim, collapse whitespace, case-insensitive, strip `&#4;`). If a voucher references a ledger missing from `ledgers`, auto-create it under the right group instead of silently dropping the entry.
   - **Posted Status Verification:** Ensure regular synced vouchers are saved with `status = 'posted'` (not `'draft'`), while Tally's `ISOPTIONAL = Yes` / `ISCANCELLED = Yes` map cleanly to optional/cancelled.
   - **Full Drill-Down Chain:** Verify `BS / P&L / TB` → `Group Summary` → `Ledger Monthly Summary` → `Ledger Statement (Transactions)` → `Voucher Display` → `Esc` unwinds cleanly back up.
3. **Eliminate Phantom Opening Balance Difference (Zero Difference Parity):**
   - **Tally Sign Convention Audit:** Verify `<OPENINGBALANCE>` negative = `Dr`, positive = `Cr` across ALL ledgers (Cash, Bank, Debtors, Creditors, Capital, Loans, Duties & Taxes, P&L A/c) with zero double-negation.
   - **`Profit & Loss A/c` Opening Balance:** Import Tally's `Profit & Loss A/c` opening balance **exactly once** (never skipped, never double-counted with a synthetic retained-earnings row).
   - **`Stock-in-Hand` Opening Balance:** Reconcile Stock Item openings (`<STOCKITEM><OPENINGVALUE>` / `<BATCHALLOCATIONS.LIST>`) vs `Stock-in-Hand` ledger `<OPENINGBALANCE>` so it is NEVER double-counted and NEVER dropped.
   - **Post-Sync Reconciliation Summary:** Immediately run `trialBalanceDiagnostics.ts` and show a clear card: `Opening Dr | Opening Cr | Difference (₹0.00 ✓)` + exact culprit ledgers & 1-click **"Auto-Reconcile"** if non-zero.
   - **Golden Test (`tests/tallyLiveSyncReconciliation.test.ts`):** Prove on a realistic multi-group Tally XML fixture that `Opening Dr === Opening Cr`, TB period transactions > 0, `BS Assets === Liabilities + Capital + Net Profit`, and `P&L Net Profit === BS Net Profit`.

---

## 5. Pillar 4 — Universal Print Engine & Smart A4 Invoice PDF Redesign

1. **Universal `Ctrl+P` AND `Alt+P`:** Wire BOTH shortcuts to `print_current` across every Voucher and every Report so pressing `Ctrl+P` on a Sales Invoice immediately opens Print Preview / Print.
2. **Smart Portrait A4 Sales Tax Invoice (`TaxInvoicePrint.tsx` + `invoiceOutputConfig.ts`):**
   - **Strict A4 Portrait:** `@page { size: A4 portrait; margin: 10mm; }`, zero horizontal overflow, crisp `0.5pt` borders, clean ink-friendly styling (no heavy dark toner-wasting bars).
   - **5-Zone Executive Layout:**
     1. *Header:* Bold Company Name, optional Logo, Address, GSTIN, State & Code, Contact, right-aligned **"TAX INVOICE"** badge + copy tag (`Original for Recipient` / `Duplicate` / `Triplicate`).
     2. *Party & Invoice Meta (2 clean columns):* Left = Buyer Name, Address, Buyer GSTIN, Place of Supply; Right = Invoice No., Date, PO/Ref, Dispatch/E-Way Bill (auto-hide empty rows!).
     3. *Smart Item Table:* `#`, `Description` (with slim HSN sub-line under item name so table never stretches horizontally), `Qty`, `Rate`, `Disc%` (auto-hidden when all 0), `Taxable`, `GST%`, `Amount`.
     4. *Sleek, Smart HSN/SAC Summary (Toggleable via `F12`):* Compact summary strip grouped by unique HSN + GST% rate, right-aligned, auto-collapsed when there is only 1 rate or when toggled OFF in `F12` Print Config (cleanly optional for B2C retail bills, compliant for B2B GST invoices).
     5. *Totals, Words, Bank & Signatory:* Left = Amount in Words + Bank Details + Optional UPI QR + Terms; Right = Taxable Value, CGST/SGST (or IGST), Round-Off, bold **Grand Total** box, Authorised Signatory.
   - **Multi-Page Support:** Repeat table header (`thead { display: table-header-group; }`), prevent row splitting (`tr { break-inside: avoid; }`), show `Page X of Y`.
3. **Clean Portrait Voucher Slips:** Payment, Receipt, Contra, Journal, Credit Note, and Debit Note get crisp A5/Half-A4 Portrait Voucher Slips (No., Date, Party, Particulars, Dr/Cr, Narration, Prepared/Checked/Receiver signatures).
4. **Native Electron PDF (`print:savePdf`):** Use `webContents.printToPDF` for sharp vector PDFs with smart filenames (`INV_2026-001_PartyName.pdf`) + **"Open File" / "Show in Folder"** toast.

---

## 6. Pillar 5 — Universal Export Studio (`Alt+E`)

Upgrade `CustomExportModal.tsx` and `reportExportBuilders.ts` so **every report and voucher** exports reliably:
1. **Excel (`.xlsx`):** Company Header + Period rows, bold frozen column headers, auto-fitted widths, Indian number format (`₹#,##,##0.00`), bold Totals row.
2. **PDF (`.pdf`):** Native `printToPDF` — Portrait for Invoices/Statements/BS/P&L; Landscape for wide registers (Day Book, GSTR-1, Multi-column Stock Summary).
3. **CSV (`.csv`):** UTF-8 with BOM (`\uFEFF`) so Excel displays `₹` and Indian text cleanly.
4. **JSON (`.json`):** Clean structured export for GSTN / auditor tools.
5. **UX:** Remember last-used format/columns per report, clean auto-filenames, and **"Open File" / "Show in Folder"** toast.

---

## 7. Pillar 6 — UI/UX Polish, Visual Hierarchy & Ergonomics

1. **Consistent Visual Density & Alignment:**
   - **Right-align ALL numbers** (`tabular-nums text-right`) across every table, report, dashboard card, and voucher grid so rupees and paise line up vertically like a real ledger.
   - **Left-align text/names**, center-align short badges (`Dr`/`Cr`, `GST%`, `Status`).
   - **Standardize Empty States:** Replace blank white areas with a calm, helpful empty state (icon + 1-line explanation + primary action button with its keyboard shortcut, e.g., `Create First Sales Invoice (F8)`).
   - **Standardize Loading & Error States:** Subtle skeleton/spinner during SQLite queries and clear plain-English error banners with a "Retry" button if an IPC call fails.
2. **1366×768 Laptop @ 125% DPI (`1092×614` Usable DIPs):**
   - Lower `electron/main.cjs` `minWidth: 980, minHeight: 600` (from `1120×700`).
   - Verify Gateway, Sales Voucher (sticky `VoucherFooter` save bar ALWAYS visible without scrolling), Trial Balance, and all Modals at `1092×614` in Playwright with zero horizontal scrollbars on the main shell.
3. **Calm, Uncluttered Chrome:**
   - Audit `TopBar.tsx`, `TabBar.tsx`, `FunctionStrip.tsx`, and `StatusBar.tsx` so they never wrap onto 2 lines or clip text at `1092px` width.
   - Ensure active Tab, focused KeyboardList row, and focused form input have unmistakable high-contrast focus rings across all 5 themes (`Ledger Light`, `Paper`, `Graphite`, `Midnight`, `High Contrast`).
4. **Non-Blocking Toast Notifications:**
   - Standardize success/warning/error toasts (e.g., `Voucher #INV-042 saved ✓`, `PDF saved to Downloads [Open]`) with auto-dismiss and zero focus stealing.

---

## 8. Pillar 7 — Feature-by-Feature Deep Audit & Hardening (Untested Modules)

- **Vouchers:** `PgUp`/`PgDn` voucher flipping; Bill-by-Bill (`New Ref`/`Agst Ref`/`Advance`/`On Account` including `ledger_opening_bills`); Cost Centres persistence & cleanup; Voucher Controls (`ModalShell priority="critical"`); Round-off parity; Alter/Cancel/Duplicate updating `edit_log` & `voucherVersionKey`.
- **Masters:** Safe deletion guard (block deleting ledgers/items/groups with existing vouchers); `Alt+C` inline creation focus return; circular group parent-child loop prevention.
- **Financial Reports:** Total parity across all 13 entity types (ICAI Vertical === Tally T-Format to the paise); Bills Outstanding ageing buckets; Ledger Monthly → Ledger Statement drill-down.
- **GST Compliance:** GSTR-1 JSON v3.x (HSN Table 12 B2B/B2C split); GSTR-3B vs Books & GSTR-2B reconciliation; E-Way Bill & E-Invoice mandatory field validation.
- **Banking & Cash:** BRS CSV auto-match + Reconciliation Summary; PDC regularization; Cheque Bounce reversal + charges.
- **Advanced Inventory:** FIFO/LIFO/WAvg/Std/Last costing parity with BS/P&L; Godown transfers (`StockJournalGrid`); Batch/Expiry alerts; BOM manufacturing.
- **Tax, TDS/TCS & Institutions:** TDS/TCS thresholds & 20% no-PAN rule; Challan 281 & Form 26Q/16A; IT Act 1961↔2025 & Sec 32 depreciation (180-day rule); Trust/School DCB & 80G/10BD.
- **Security, Auth, Multi-FY & Backup:** Per-company RBAC enforcement; chronological FY split; `.lekhabak` Backup→Restore integrity + Edit Log hash chain verification.

---

## 9. Pillar 8 — Core UI Safety Primitives (P1)

1. **P1-1 — Gate DevTools in Shipped App (`electron/main.cjs`):** Only allow `Ctrl+Shift+I` and `webPreferences.devTools` when `!app.isPackaged || process.env.LEKHA_DEVTOOLS === '1'`.
2. **P1-2 — Replace All 86 `type="number"` Inputs (Zero Float Policy):** Build `MoneyInput` (paise), `QtyInput` (`qty_milli`), `PercentInput` (bps), and `IntInput` (`<input type="text" inputMode="decimal">`, reject `e`/`+`/`-`, block wheel/arrow stepping, Indian grouping on blur).
3. **P1-3 — Global Select-All on Keyboard Focus:** Capture-phase `focusin` in `App.tsx` (keyboard focus only, excludes mouse clicks & `[data-no-select-on-focus]`).
4. **P1-4 — Universal `useEnterAsTab`:** Wire into `ModalShell` and settings/master forms.
5. **P1-5 — Universal Unsaved-Changes Protection:** Wire `ModalShell`'s `isDirty` across Alter Master, Partner, Company Form, Lock Date, and Wizards.
6. **P1-6 — Double-Submit Busy Lock:** Ref-based `isSubmittingRef` in `ModalShell`'s `onConfirm` and voucher posting.

---

## 10. Pillar 9 — 50,000+ Voucher Scale & Windows Production Hardening (P2)

1. **Eliminate `company:loadAllData` Memory Bottleneck:** Query SQLite directly with indexed date-range + pagination queries via `dbWorker.ts`; keep 50k voucher benchmarks `< 250ms` for TB and `< 150ms` for Day Book.
2. **Auto-Backup on Clean Exit:** Default-ON silent `.lekhabak` auto-backup on app close (rotating last 7 backups).
3. **Crash Recovery & WAL Hygiene:** Run `PRAGMA wal_checkpoint(TRUNCATE)` on company switch and app exit.

---

## 11. Industry Benchmark Comparison — LekhaPro vs. Leading Indian Accounting Software

| Capability | TallyPrime | Zoho Books | Busy / Marg ERP | Vyapar | **LekhaPro Today** | **Scope for Improvement / Action** |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Keyboard Speed & Muscle Memory** | ★★★★★ (Gold standard) | ★★☆☆☆ (Mouse-heavy) | ★★★★☆ | ★★☆☆☆ | ★★★☆☆ (Has shortcuts, but modal/focus leaks) | **Fix in Phases 1–3:** Zero modal leaks, `PgUp`/`PgDn`, `Enter-as-Tab`, `MoneyInput`. |
| **Offline-First & Zero Cloud Lock-in** | ★★★★★ | ★☆☆☆☆ (Cloud-only) | ★★★★★ | ★★★★☆ | ★★★★★ (`.lekha` SQLite) | **Already a core strength.** Add exit auto-backup + optional Google Drive/OneDrive folder sync path. |
| **Multi-Tab Workspace** | ★★☆☆☆ (Single screen, `Alt+G` stack) | ★★★★☆ (Browser tabs) | ★★★☆☆ | ★★☆☆☆ | ★★★★★ (Native tabs) | **Huge LekhaPro advantage.** Make `Ctrl+1..9` & tab state memory rock-solid. |
| **Invoice PDF Aesthetics & Templates** | ★★☆☆☆ (Dated, clumsy) | ★★★★★ (Modern, clean) | ★★★☆☆ | ★★★★☆ (WhatsApp-ready) | ★★☆☆☆ (Horizontal clutter) | **Fix in Phase 5 + Add 3 modern templates:** Classic GST, Minimal Modern, Compact Retail + UPI QR. |
| **WhatsApp / Email Share** | ★★★★☆ (Paid add-on) | ★★★★★ (Built-in) | ★★★★☆ | ★★★★★ (1-click) | ★☆☆☆☆ (Missing) | **Add in Phase 9:** 1-click **"Share via WhatsApp Web / Desktop"** (auto-copies PDF + opens pre-filled `wa.me` payment/invoice message) & Email. |
| **Payment Reminders & UPI QR** | ★★★☆☆ | ★★★★★ (Automated) | ★★★☆☆ | ★★★★★ (UPI QR + WhatsApp) | ★★☆☆☆ (Basic QR) | **Add in Phase 9:** Dynamic UPI QR (pre-filled with exact invoice amount & invoice no.) + 1-click Overdue WhatsApp Reminder from `BillsOutstandingView`. |
| **GSTN Direct Portal / Auto-Fetch** | ★★★★☆ (Connected GST) | ★★★★★ (Direct API) | ★★★★☆ | ★★★☆☆ | ★★★☆☆ (Offline JSON) | **Improve in Phase 7 & 9:** Add offline **GSTIN checksum & state-code auto-fill**, **GSTR-2B JSON drag-and-drop auto-reconcile**, and **HSN Table 12 B2B/B2C split**. |
| **Bank Statement Import (PDF/Excel)** | ★★★★☆ | ★★★★★ (Bank feeds) | ★★★☆☆ | ★★☆☆☆ | ★★★☆☆ (CSV only) | **Add in Phase 9:** Smart **Excel/CSV Bank Statement Column Mapper** with saved bank presets (HDFC, SBI, ICICI, Axis, Kotak) + auto-narration rule engine. |
| **Barcode & POS Fast Billing** | ★★★☆☆ | ★★☆☆☆ | ★★★★★ (Marg/Busy leader) | ★★★★☆ | ★★☆☆☆ (Basic stock grid) | **Add in Phase 9:** Barcode scanner input support (USB HID scanner auto-adds item & increments qty) + **Fast POS / Cash Counter Mode**. |
| **Tally Migration / Live Sync** | N/A | ★★☆☆☆ | ★★★☆☆ | ★☆☆☆☆ | ★★★☆☆ (Broken live sync / OB diff) | **Fix in Phase 4:** 1-click zero-difference Live Sync + XML import with auto-reconciliation card. |
| **Audit Trail (MCA Edit Log)** | ★★★★★ | ★★★★☆ | ★★★★☆ | ★☆☆☆☆ | ★★★★★ (SHA-256 hash chain) | **Already a core strength.** Add 1-click **"Auditor Export Pack"** (ZIP with TB, BS, P&L, Ledger Statements, GSTR-1/3B, Edit Log PDF). |
| **13 Indian Entity Formats (ICAI + T-Format)** | ★★★☆☆ (T-Format only) | ★★☆☆☆ (Basic) | ★★★☆☆ | ★☆☆☆☆ | ★★★★★ (13 entities + ICAI) | **Massive LekhaPro USP for CAs.** Highlight & ensure 100% total parity. |
| **Multi-User / LAN Auditor Mode** | ★★★★★ (TallyPrime Gold) | ★★★★★ (Cloud) | ★★★★★ | ★★★☆☆ | ★★☆☆☆ (Single PC) | **Roadmap (v2.0):** Optional LAN read-only Auditor Mode or shared-folder lock file protocol. |

---

## 12. High-Impact New Features to Add (Competitive Differentiators — Phase 9)

1. **1-Click WhatsApp & Email Sharing (Invoices, Ledger Statements & Payment Reminders):** Generates PDF and opens `https://wa.me/91<PartyPhone>?text=...` with customizable invoice/UPI message — zero paid API required.
2. **Smart Dynamic UPI QR Code on Invoices:** Standards-compliant `upi://pay?pa=<UPI_ID>&pn=<CompanyName>&am=<ExactInvoiceAmount>&cu=INR&tn=INV-<No>` QR code right on the A4 Invoice PDF.
3. **3 Executive Invoice Templates (`F12` Selectable):** *Classic GST (Tally-clean)*, *Modern Executive (Zoho-style)*, and *Compact Half-A4 / Retail*.
4. **Bank Statement Auto-Categorization Rules (100% Offline):** Excel/CSV statement presets for HDFC, SBI, ICICI, Axis, Kotak + narration rules (*"If narration contains `BESCOM` → `Electricity Expenses`"*).
5. **1-Click "CA / Auditor Pack" Export:** Exports a clean ZIP containing TB (Excel + PDF), BS & P&L (ICAI + T-Format), GSTR-1 & 3B Summary, Bills Outstanding, and MCA Edit Log verification report.
6. **Smart Global Search (`Ctrl+K` / `Alt+G` Upgraded):** Live FTS5 search (`searchQueries.ts`) across invoice numbers, party names, and amounts.
7. **Barcode Scanner Support & Quick Cash-Memo / POS Mode:** USB HID scanner lookup in `VoucherStockGrid`.
8. **Auto-Backup to Cloud-Synced Folder (Drive / OneDrive / Dropbox):** Secondary `.lekhabak` mirror folder with zero subscription fees.

---

## 13. Discovery Commands (Run Before & After — Paste Counts in Report)

Target is **0** for every command marked `✱`:

```bash
# ✱ 1. Overlays not using ModalShell
grep -rl "fixed inset-0" src --include=*.tsx | xargs grep -L "ModalShell"

# ✱ 2. Raw window key listeners outside allowed shortcut files
grep -rnE "addEventListener\(\s*['\"]key(down|up|press)" src \
  | grep -vE "useShortcut.ts|shortcutRegistry.ts|useKeyboardListNav.ts"

# ✱ 3. Element-level onKeyDown inside popups (candidates for ModalShell keyHandlers)
grep -rl "data-modal-root" src --include=*.tsx | xargs grep -ln "onKeyDown"

# ✱ 4. Raw type="number" inputs not yet migrated to Money/Qty/Percent/IntInput
grep -rn 'type="number"' src --include=*.tsx

# ✱ 5. Hard-coded z-index on fixed overlays (must come from modalStack)
grep -rnE "z-\[?[0-9]+\]?" src --include=*.tsx | grep -E "fixed inset-0"

# ✱ 6. Popups without initial-focus mechanism
grep -rl "data-modal-root" src --include=*.tsx | xargs grep -LE "\.focus\(|autoFocus|data-autofocus|ModalShell"
```

---

## 14. Strict Execution Order & Model-Switch Guide (Phases 1 → 9)

Anti-Gravity MUST consult this table at the end of every phase to tell the owner the exact **Model**, **Thinking Level**, and **Mode** to switch to before starting the next phase.

| Phase | Scope | Recommended Antigravity Setting (Model / Thinking / Mode) | Acceptance Proof |
| :--- | :--- | :--- | :--- |
| **Phase 1** | `modalStack.ts`, `ModalShell.tsx`, `focusTrap.ts`, update `typingGuard.ts`, `keyboardListHandlers.ts`, `useKeyboardListNav.ts`; fix root `X` close + `ExitConfirmModal` + `DiscardDraftModal` + `AppDialogHost` | **Gemini 4 Carbon** \| Thinking: **High** *(or Medium)* \| Mode: **Fast** | Unit + Playwright: Tab-trap 40×, focus-restore, `ExitConfirmModal` over `CustomExportModal`, Login `X` closes cleanly, zero background key leaks. |
| **Phase 2** | Migrate 5 unmarked overlays + 14 `Esc` dead-zone modals + remaining ~40 modals to `ModalShell`; add `scripts/check-modals.mjs` | **Gemini 4 Hydrogen** \| Thinking: **Medium** *(or Orchestrator: Neon + Hydrogen)* \| Mode: **Fast** | Parameterized test: every modal opens with focus inside, traps Tab, closes on `Esc`, blocks background keys; `check-modals.mjs` = 0 violations. |
| **Phase 3** | `shortcutRegistry.ts` (priority layers, fix capture hijacking on `useGridNavigation` & `SearchableSelect`), fix `matchesShortcut` (`metaKey`/`shiftKey`), fix dead keys (`Alt+X`, `Ctrl+E`, `Alt+F`, `Alt+2` vs `Ctrl+1..9`), `useReportShortcuts.ts`, `ShortcutsModal` truth sync | **Gemini 4 Carbon** \| Thinking: **Medium** \| Mode: **Fast** | `detectShortcutConflicts() === []`; `shortcutTruthSync.test.ts` passes; Playwright proves grid `Esc` step-back & `Alt+C` inline create work. |
| **Phase 4** | Tally Live Sync hardening (XML sanitizer, chunking, pre-sync snapshot), FY/Ledger/Status transaction linking, Opening Balance Difference = `₹0.00` reconciliation + `TrialBalanceDiffModal` diagnostics | **Gemini 4 Carbon** \| Thinking: **High** \| Mode: **Fast** | `tallyLiveSyncReconciliation.test.ts` proves `Opening Dr === Opening Cr`, TB transactions > 0, BS/P&L match Tally, drill-down works end-to-end. |
| **Phase 5** | Universal `Ctrl+P`/`Alt+P` Print, redesigned Portrait A4 `TaxInvoicePrint.tsx` (clean toggleable HSN summary, no horizontal clutter), Voucher Slips, native `printToPDF`, and Universal `Alt+E` Export Studio (`.xlsx`, `.pdf`, `.csv`, `.json`) | **Gemini 4 Neon** \| Thinking: **Medium** *(bump to High if PDF layout needs polish)* \| Mode: **Fast** | Automated print/export tests + visual PDF inspection at A4 Portrait (single & multi-page invoice) + Excel/CSV export verification. |
| **Phase 6A** | Build `MoneyInput`, `QtyInput`, `PercentInput`, `IntInput`, global Select-on-focus, `useEnterAsTab`, `isDirty`, busy lock, DevTools gate, UI/UX alignment & `980×600` (`1092×614` E2E) | **Gemini 4 Neon** \| Thinking: **Medium** \| Mode: **Fast** | Core input tests pass; Playwright at `1092×614` passes; double `Ctrl+Enter` posts once; wheel/arrow never mutates money inputs. |
| **Phase 6B** | Bulk-replace all 86 remaining `type="number"` inputs across `src/components/` using Phase 6A components | **Gemini 4 Hydrogen** \| Thinking: **Medium** *(or Low)* \| Mode: **Fast** | Discovery command #4 (`grep 'type="number"'`) returns `0`; `npm run check` passes. |
| **Phase 7** | Feature-by-Feature Hardening Audit (Section 8: Vouchers `PgUp`/`PgDn`, Bill-by-Bill, Masters delete guard, GST Table 12/2B/E-Way, Banking BRS/PDC, Inventory costing/BOM, Tax/Trust, RBAC/Backup) + 50k Scale & Exit Auto-Backup (Section 10) | **Gemini 4 Neon** \| Thinking: **High** *(or Orchestrator: Neon + Hydrogen)* \| Mode: **Fast** | Dedicated integration tests per module passing; 50k voucher benchmark `< 250ms`; exit auto-backup & WAL checkpoint verified. |
| **Phase 8** | Full Release Gate: `npm run check`, `npm run build`, `npm run smoke`, `npm run test:e2e` (including `e2e/modalIsolationAndShortcuts.spec.ts`), rebuild `release/LekhaPro Setup 1.0.0.exe` | **Gemini 4 Neon** \| Thinking: **Medium** *(escalate to Carbon Medium only if an E2E test fails twice)* \| Mode: **Fast** | All 5 commands pass with pasted real output + clean `.exe` launch test. |
| **Phase 9** | **Competitive Differentiators (Section 12):** 1-click WhatsApp/Email share, Dynamic UPI QR on Invoice, 3 Invoice Templates, Bank Statement Auto-Categorization Rules, 1-click CA/Auditor Pack ZIP, FTS5 Global Search (`Ctrl+K`), Barcode/POS mode, Cloud-folder auto-backup | **Gemini 4 Neon** \| Thinking: **Medium** *(or Orchestrator: Neon + Hydrogen)* \| Mode: **Fast** | Feature unit + E2E tests passing + final `.exe` release build. |

*(Escalation Rule for Anti-Gravity: If you fail the same test twice in a row on `Hydrogen` or `Neon (Medium)`, STOP and advise the owner to switch that specific task up one tier — `Hydrogen → Neon (Medium)` or `Neon → Carbon (Medium/High)` — instead of burning quota in a retry loop.)*

---

## 15. Mandatory End-of-Phase Report & Model-Switch Handoff (Plain English for Owner)

After **EVERY** phase, Anti-Gravity MUST stop and output ALL 5 blocks below:

1. **Plain-English Summary:** What was broken → What was changed → Exact keys/steps for the owner to test on screen right now.
2. **Verification Table:** `Item | Files Changed | Test File | PASS/FAIL`
3. **Discovery Command Counts:** Before vs After (from Section 13).
4. **Real Command Output:** Pasted summary lines from `npm run check`, `npm run build`, `npm run smoke`, and `npm run test:e2e`.
5. **MANDATORY NEXT-PHASE MODEL-SWITCH HANDOFF BOX (copy this exact format and fill in the next phase from Section 14):**

```text
================================================================
✅ PHASE [X] COMPLETE — STOP & SWITCH MODEL BEFORE PHASE [X+1]
================================================================
1. Start a NEW CHAT in Antigravity (saves 50%+ quota).
2. Switch Model to:       [Exact Model from Section 14 for Phase X+1]
3. Set Thinking Level to: [Low / Medium / High from Section 14]
4. Keep Mode on:          Fast
5. Paste this exact prompt into the new chat:
   "Read docs/LEKHAPRO_MASTER_UPGRADE_PLAN.md and execute ONLY Phase [X+1] (one task per commit). Do not touch unrelated folders. Stop after Phase [X+1] and print the Section 15 Report + Next-Phase Model Switch Handoff Box."
================================================================
```