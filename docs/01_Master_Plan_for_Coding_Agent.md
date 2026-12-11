# LekhaPro — Master Plan for Coding Agent (Parts A, D Core & E)

> **Purpose:** Self-contained architectural and implementation blueprint for the AI coding agent.
> Every decision follows the **Whole-System Rule (17-Layer Impact Tracing)** so changes propagate consistently across screens, engines, reports, exports, prints, shortcuts, i18n, and tests.

---

## 1. Working Rules for the Coding Agent (Mandatory — Section 2.1)

1. **Integer Money & Quantities:** Money = **integer paise** (`10050` = ₹100.50). Quantity = **integer thousandths** (`qty_milli`, `2500` = 2.500 kg). Never use floating point for money. Rupee strings come **only** from `src/utils/formatters.ts` [VERIFIED: `docs/DECISIONS.md:8-15`].
2. **Double-Entry Invariant:** Every posted voucher must satisfy `SUM(Debit Paise) === SUM(Credit Paise)`, verified in code and inside a single SQLite transaction [VERIFIED: `docs/DECISIONS.md:24-25`].
3. **Immutable Posted Vouchers:** Posted vouchers are never physically deleted; use cancel/void plus an `audit_log` row [VERIFIED: `AGENTS.md:16`].
4. **Engine-Only Writes:** All SQLite writes go through `electron/engine/*`. React components never write directly [VERIFIED: `AGENTS.md:17`].
5. **No `localStorage`:** Persistence is SQLite (`app.db` or `<company>.lekha`) via IPC and engine [VERIFIED: `AGENTS.md:18`].
6. **Single Shortcut Registry:** All keyboard shortcuts are defined **only** in `src/shortcuts/shortcutMap.ts` and its imported definition modules (`src/shortcuts/shortcutDefinitions.ts`, `tabShortcuts.ts`, etc.) [VERIFIED: `src/shortcuts/shortcutMap.ts:1-12`].
7. **Strict 300-Line File Cap:** Every source file must stay **under 300 lines**. Split oversized files before adding features [VERIFIED: `AGENTS.md:30,33`].
8. **No Unapproved Libraries:** Prefer Node built-ins (`node:crypto`, `node:worker_threads`) and existing dependencies (`better-sqlite3`, `lucide-react`, `ajv`) [VERIFIED: `package.json:44-53`].
9. **Three-Language i18n:** Every user-visible string uses `t()` / `tr()` with English (`en`), Hindi (`hi`), and Kannada (`kn`) entries. AI-drafted Hindi/Kannada strings are marked `"draft, owner to review"` [VERIFIED: `src/i18n/types.ts:4-54`].
10. **Five Semantic Themes:** Every colour uses semantic tokens (`bg-surface`, `text-fg`, `border-line`, `bg-accent`, `text-success`, `text-danger`, `text-warning`) across all 5 themes (`ledger-light`, `paper`, `midnight`, `graphite`, `high-contrast`). `npm run check:colors`, `check:wording`, and `check:modals` must pass [VERIFIED: `src/theme/themeTokens.ts:11,53-119`].
11. **End-to-End Done Definition:** A feature is complete only when reachable from the Gateway menu or shortcut, wired to real SQLite data, and covered by an automated test [VERIFIED: `AGENTS.md:26-28`].
12. **No Silent Errors:** Never swallow errors; display a calm plain-English notice [VERIFIED: `AGENTS.md:29`].
13. **Zero Tally Branding in UI:** Never display the Tally name or logo in user-visible labels, menus, reports, or help text; say `"previous software"` or `"Legacy"` [VERIFIED: `AGENTS.md:44`].
14. **No Native Browser Pop-ups:** Never call `window.alert`, `window.confirm`, or `window.prompt`; use `appConfirm` / `appAlert` on `ModalShell.tsx` [VERIFIED: `src/utils/appDialog.ts:21-33`].
15. **Offline & Polite Guidance:** Tour, daily spotlight, and Help Center are bundled offline, make zero network calls, store state in SQLite `app_settings`, respect `Esc`, and never open over a dirty voucher, lock screen, or active modal.
16. **Dynamic Statutory & Shortcut Tokens in Help:** Never hard-code tax rates, thresholds, or key combos in Help/Tour text; read statutory numbers from the Statutory Master register and shortcuts from `shortcutMap.ts`.
17. **Clean Wording Sweep:** All 8 user-visible `"Tally"` strings identified in `06_Verification_Log.md` Section 3 are replaced with `"previous software"` / `"Legacy"`.
18. **Automatic Backup Before Risky Operations:** Take an automatic `.lekhabak` backup with one-click rollback before any schema migration, statutory pack apply, bulk ITC re-classification, or year-end depreciation run.
19. **Read-Only Analysis Boundary:** Analytical modules (such as `fixed_assets`) read books only through one shared reader and store working state in their own tables—never mutating `ledgers`, `vouchers`, or `voucher_entries` except via explicit user-confirmed `postVoucher`.
20. **Explicit Year-End Suggestions:** Year-end adjusting entries are always previewed with full Dr/Cr lines, require one deliberate user click, post via `postVoucher` in one transaction, prevent duplicate posting for the same year/basis, and support standard voucher cancellation.

---

## 2. Part A Specification — UI/UX, Keyboard Flow, Money Logic & I/O

### A1. Design System & Shared UI Primitives (`Phase 2A`)
- **Type Scale (`tailwind.config.js` & `src/index.css`):** Dense accounting hierarchy (`2xs`: 11px, `xs`: 12px, `sm`: 13px, `base`: 14px, `lg`: 16px, `xl`: 18px, `2xl`: 22px) using `Inter Variable` with `tabular-nums slashed-zero` (`.lp-num`) and `.lp-drcr` suffix styling. Indic scripts (`hi`, `kn`) receive `+1px` base size and `1.58` line-height so matras and conjuncts never clip [VERIFIED: `src/index.css:10-27`].
- **Flat Surface Hierarchy (`src/theme/themes.css`):** Eliminates nested card-inside-card borders and card drop shadows (`--shadow-card: none`); reserves shadows strictly for floating popovers and modals (`--shadow-floating`, `--shadow-modal`).
- **Shared Primitives (`src/components/ui/*`):** `Button`, `Keycap` (with `Alt`-hold hint reveal), `SegmentedControl`, `Toolbar`, `StatusChip`, `PopoverMenu`, `DataTable`, `ToastContainer` + SQLite `notificationStore.ts`, `EmptyState`, `Skeleton`, `SelectionTray`, and `PathPickerModal`.

### A2. Global Keyboard Focus-Zones, Scroll Sync & Space-to-Mark (`Phase 2B`)
- **Focus Zones (`src/shortcuts/focusZoneRegistry.ts`, `src/hooks/useFocusZone.ts`, `useDashboardKeyboardNav.ts`):** Connects `sidebar`, `period-bar`, `quick-actions`, `summary-cards`, and `activity-lists` on Home (`K3` fix) so arrow keys traverse the entire screen and remember per-zone positions in `tabViewMemory.ts`.
- **Zero-Lag Scroll & Selection Sync (`src/hooks/useScrollSelectorSync.ts`):** Replaces the `requestAnimationFrame` delay and `150ms` lockout (`RC-2`) with synchronous viewport-anchor row resolution and an immediate user-input clear flag (`K2` fix).
- **Smart Space-to-Mark (`src/hooks/useRowMarking.ts`, `SelectionTray.tsx`):** `Space` toggles a semantic coloured left bar + soft tint (`--mark-1..4`) and advances down one row; `Shift+Space` marks a range; `Ctrl+Space` toggles all visible rows; `Esc` clears marks before closing a tab; `SelectionTray` displays live integer-paise `Dr`, `Cr`, and `Net` totals with **Export marked**, **Print marked**, and **Copy** (`K1` fix).

### A3. Registers, Read-Only Voucher View, Audit Trail & Tally Extras (`Phase 3A` & `Phase 3B`)
- **Standardised Toolbar (`ReportToolbar.tsx`):** Uniform Period (`Ctrl+F2`), `Vouchers | Monthly`, `Summary | Detailed`, Search (`Ctrl+F`), visible Filters (`Alt+F12`), Columns (`F12`), single `Export` menu (`Alt+E`), and Print (`Alt+P`) (`V2` fix).
- **Monthly Summary (`LedgerMonthlySummaryView.tsx`):** Restored classic Dr/Cr register table layout (`V1` fix).
- **Deterministic Ordering & Day Book Totals (`voucherOrderingAndTotals.ts`):** Sorts same-date vouchers by `date -> voucherNumber -> id` and splits Day Book totals by voucher type (`RC-9` fix).
- **Summary-First Read-Only Voucher Renderer (`ReadOnlyVoucherView.tsx`):** Opens existing vouchers in Summary mode with 1-click Detailed toggle, `PgUp`/`PgDn` stepping, and `Ctrl+E` Alter. Reused inside `EditLogDiffModal.tsx` (`V4` fix) to render side-by-side **Earlier Entry (Before)** vs **New Entry (After)** Dr/Cr vouchers with resolved ledger names and changed-cell highlights.
- **Movement Analysis, Saved Views & Safe Custom Columns (`movementAnalysisEngine.ts`, `savedViewsEngine.ts`, `safeFormulaCatalog.ts`):** Report-definition-driven Stock Group/Category/Item, Account Group, Ledger, and Transfer analysis; SQLite `Save View`; and zero-`eval` calculated columns.

### A4. Discount & GST Model (`Phase 4A` — `DC1`)
- **Per-Item & Bill-Level Trade Discount (`tradeDiscountEngine.ts`):** `Disc %` and `Disc ₹` are always visible in `VoucherStockGrid.tsx` (`RC-10` fix) and reduce taxable value **before** CGST/SGST/IGST calculation. Bill-level trade discount apportions across lines using `largestRemainder` integer-paise arithmetic.
- **Post-Supply Cash Discount:** Placed after tax (`TotalsStrip.tsx`), leaving GST unchanged and displaying a Section 15(3) CGST Act CA-confirmation note.
- **Fixed Totals Order:** `1. Gross -> 2. Trade Discount -> 3. Taxable Value -> 4. CGST/SGST/IGST -> 5. Charges -> 6. Round-Off -> 7. Cash Discount -> 8. Net Payable`.

### A5. Universal Path Picker & Typed Exports (`Phase 4A` — `E1` & `E2`)
- **Path Picker (`PathPickerModal.tsx`, `fileSaveHelper.ts`, `exportHandlers.ts`):** Eliminates silent `a.download` calls (`RC-6`), remembers last folder per category in SQLite `app_settings` (`Documents/LekhaPro/Exports/<Company>/<FY>/`), and displays a toast with **Show in folder**.
- **Typed Excel Export (`xlsxWriter.ts`, `exportColumnTypes.ts`, `registerExportBuilders.ts`):** Exports voucher numbers as `inlineStr` text (fixing `1,543.` in `E2`), blanks zero money cells (fixing `₹0.00` clutter), exports numeric `Dr`/`Cr` running balances, splits Narration from Account Breakup, and adds frozen headers + `<autoFilter>`.

### A6. Voice & Scan Quality (`Phase 7A` — `VO1`, `VO2`, `S1`)
- **Voice (`audioMath.ts`, `micRecorder.ts`, `voice-engine`):** Raises `MAX_RECORD_MS` from `20000` (`20s`) to `120000` (`120s` / 2 minutes) with countdown shown only in the final 15 seconds; adds conversational greetings, navigation, guided multi-turn voucher drafting (Journal, Sales, Purchase, Contra, Receipt, Payment — draft only), and company ledger/item "did you mean…" suggestions.
- **Scan (`scan-engine/src/extract/*`, `ScanBillView.tsx`):** Prioritises labelled `"Party's Name"` / `"Supplier"` blocks over document masthead headers, filters email/address/phone lines out of item tables, suppresses GST on zero-amount rows, replaces internal field keys (`Line 1 qtyMilli`) with plain labels, disables Confirm on empty fields, and checks invoice dates against the active company FY.

---

## 3. Part D Core — Modular Add-On Architecture & Backend Operations Triage

### D1. Versioned `ModuleManifest` Structure (`src/shared/moduleManifest.ts`)
- Every built-in or downloadable add-on module declares a static JSON/TS `ModuleManifest`:
  - Identity: `id`, `name`, `version`, `category`, `minAppVersion`
  - Applicability: `requiredFeatures[]` (`features.json`), `entityTypes[]` (`entity_registry.json`)
  - UI Contributions: `menuItems[]`, `reports[]`, `voucherFields[]`, `dashboardCards[]`, `settingsPanels[]`, `shortcuts[]` (registered via `shortcutMap.ts`), `exportTemplates[]`, `printTemplates[]`
  - Security & i18n: `permissions` (`readBooks: boolean`, `postVoucherViaEngine: boolean` — never raw SQL writes), `translations` (`en`, `hi`, `kn`)
- Core slots (`ModuleSlotRenderer.tsx`) render module UI using shared primitives (`DataTable`, `Toolbar`, `StatusChip`, `EmptyState`) inside per-module `<ErrorBoundary>` wrappers, automatically disabling any module after 3 consecutive runtime failures (`moduleRegistry.ts`).

### D2. Triage of 21 Uncalled Backend Operations (`docs/FEATURE_TRUTH_TABLE.md:51-76`)

| Registered IPC Operation | Router File | Decision | Justification & Target Phase |
| :--- | :--- | :--- | :--- |
| `backup:create`, `backup:getStatus`, `backup:list`, `backup:prune`, `backup:restore` | `backupDomainRouter.ts` | **Wire to Screen** | Connect `BackupSafetyLight.tsx` (Phase 1B) & `BackupRestoreView.tsx` startup health check (Phase 7A / D1). |
| `feature:setMultiple` | `domainQueryRouter.ts` | **Wire to Screen** | Used by New Company Wizard & `FeaturesView.tsx` bulk preset apply (Phase 6A). |
| `fy:getOpening` | `domainQueryRouter.ts` | **Wire to Screen** | Used by `fixedAssetSource.ts` & Year-End Closing opening comparison (Phase 6B). |
| `gst:classifySupplyType`, `gst:computeBreakup`, `gst:resolvePlaceOfSupply` | `gstDomainRouter.ts` | **Wire to Screen** | Used by Chatbot Bill JSON import validator & Scan Bill review checks (Phase 7A). |
| `partner:getById`, `partners:getAll` | `queries/index.ts` | **Wire to Screen** | Used by Year-End Partner Interest & Remuneration suggestion provider (`G9` #8, Phase 6B). |
| `printTemplate:delete`, `printTemplate:getById` | `domainQueryRouter.ts` | **Wire to Screen** | Expose template delete/edit actions in `SettingsHubView` Print Designer (Phase 7A). |
| `reportSchedule:updateLastRun` | `domainQueryRouter.ts` | **Internal Use Only** | Called by background scheduler engine when a scheduled report runs. |
| `search:index`, `search:remove` | `domainQueryRouter.ts` | **Internal Use Only** | Called inside `postVoucher` / `cancelVoucher` / Help Center FTS5 indexing (Phase 7A). |
| `voucher:cancel`, `voucher:getById`, `voucher:getPaginated`, `voucher:insert` | `queries/index.ts` | **Internal / Paging** | `voucher:getPaginated` powers 100k-voucher Day Book paging (Phase 7B / H2); `voucher:insert`/`cancel` remain wrapped by `postVoucher`/`cancelVoucher` engines. |

---

## 4. Part E — System Ripple Matrix, Dependency Order & Acceptance Checklist

### E1. Master Ripple Matrix ("If You Change X, Also Change Y")
1. **Formatters (`formatters.ts`, `dateParser.ts`)** -> All report tables, voucher grids, read-only voucher view, audit diff modal, typed `.xlsx`/`.csv`/`.pdf` exports, print templates, voice responses, scan review, Help Center dynamic values.
2. **Theme Tokens & Type Scale (`themes.css`, `tailwind.config.js`, `index.css`)** -> All 5 themes, Indic (`en`/`hi`/`kn`) line-heights, shared UI primitives, `ModalShell`, `SelectionTray`, `CoachmarkEngine`, `check:colors`, `themeTokens.test.ts`.
3. **Keyboard & Space-Mark Model (`shortcutMap.ts`, `focusZoneRegistry.ts`, `useRowMarking.ts`)** -> `KeyboardList`, `DayBookView`, `BillsOutstandingView`, `LedgerStatementView`, `TrialBalanceView`, `StockSummaryView`, `DashboardView`, `SidebarNav`, `ShortcutsModal`, Playwright keyboard specs.
4. **Discount & GST Model (`tradeDiscountEngine.ts`, `voucherTaxRecalculator.ts`)** -> `VoucherStockGrid`, `InvoiceChargesSection`, `TotalsStrip`, `voucherGstEngine`, `gstr1Engine`, `gstr3bEngine`, `ewayAndEinvoiceEngine`, `TaxInvoicePrint`, `ReadOnlyVoucherView`, `registerExportBuilders`, `tallyXmlParser`, `auditDiffLabels`.
5. **Typed Exports & Path Picker (`xlsxWriter.ts`, `fileSaveHelper.ts`, `exportHandlers.ts`)** -> `CustomExportModal`, `exportService`, `registerExportBuilders`, GST JSON exports, Form 26Q JSON, Bank CSV, AI Brief `.md`, Redacted Scan JSON, Backup exports.
6. **Statutory Master Register (`02_Statutory_Master_Design.md`, `03_LekhaPro_Statutory_Master_Register.md`)** -> GST slabs/limits, e-Invoice/e-Way thresholds, TDS/TCS sections, Income-Tax slabs & depreciation block rates, ITC blocked categories, Compliance Calendar due dates, Help Center & Daily Tips dynamic tokens.
7. **Ledger ITC Nature & Fixed Assets (`10_ITC_CapitalGoods_FixedAssets_Depreciation.md`)** -> Ledger master & COA templates, Purchase voucher ITC check dialog, Capital Goods choice dialog, `fixed_assets` read-only module, Balance Sheet drill-down, Tax Center computation, Year-End Closing pre-check & one-click depreciation entry.

### E2. Safe Dependency Build Order (7 Phases / 14 Sub-Phases)
- **Phase 1A & 1B (Done):** Verification Log, Owner Summary, Plugin `.cjs` worker fix, 300-line split plan, Error Boundaries, SQLite Voucher Draft Recovery, Backup Safety Light, Native Pop-up Removal, Golden Company seed.
- **Phase 2A & 2B (Done):** Dense Typography & 5-Theme Tokens, Shared UI Primitives, SQLite Toast History, Global Keyboard Focus-Zones, Zero-Lag Scroll Sync, 4-Colour Space-to-Mark & Selection Tray.
- **Phase 3A & 3B (Done):** Unified Report Toolbar, Classic Dr/Cr Monthly Summary, Day Book Typed Totals, Read-Only Summary-First Voucher Renderer, Audit Before/After Voucher View, Audit Deduplication, Movement/Group Analysis, Saved Views, Safe Custom Columns, Restructured Plugin Studio.
- **Phase 4A & 4B (Current):** Unified Discount & GST Model, Universal Path Picker, Typed Excel Exports, Master Plan for Coding Agent, and `ModuleManifest` Add-On Core.
- **Phase 5A & 5B (Next):** One-File Statutory Master Update System (`.lekhapack` cryptographic verification, preview, rollback) & Website Team Statutory Register + JSON Schemas.
- **Phase 6A & 6B:** Purchase ITC Check & "Expense the GST" Dialog, Capital Goods Choice (`Take ITC` vs `Capitalise GST`), Separate Read-Only `fixed_assets` Schedule Module, Books & IT Depreciation Engines, ITR Schedule Layout, and Year-End Depreciation One-Click Posting + `G9` Framework.
- **Phase 7A & 7B:** AI Chatbot Bill JSON Fallback, Voice 2-Min & Scan Fixes, Coachmark Tour, Daily Spotlight, Context-Aware `F1` Help Center (`en`/`hi`/`kn`), 17-Layer Impact Map (`07`), Atomic Change Sets (`08`), Security/Scale/Installer (`11`), and Self-Contained Coding-Agent Phase Prompts (`12`).

---

## 5. Questions for the Owner (With Recommended Answers — Section 11 & G8)

| # | Question | Recommended Answer (Active Default) |
| :--- | :--- | :--- |
| **Q1** | Cut-off screenshot `z3` (`"still..."`): does this refer to the item/bill discount and GST issue (`DC1`)? | **Yes** — resolved via always-visible item `Disc %`/`Disc ₹` and pro-rata bill trade discount (`Phase 4A`). |
| **Q2** | Cut-off screenshot `z6` (`"EXPO..."`): does this refer to the Excel export issues (`1,543.`, `₹0.00`, text balances)? | **Yes** — fixed in `xlsxWriter.ts` and `registerExportBuilders.ts` (`Phase 4A`). |
| **Q3** | Cut-off screenshot `z8` (`"WHEN..."`): does this refer to Scan Bill supplier/line-item extraction errors (`S1`)? | **Yes** — fixed in `scan-engine` and `ScanBillView.tsx` (`Phase 7A`). |
| **Q4** | Monthly Summary layout (`V1`): confirm the classic Dr/Cr register table (`Particulars | Debit | Credit | Closing Dr/Cr`)? | **Yes** — implemented in `LedgerMonthlySummaryView.tsx` (`Phase 3A`). |
| **Q5** | Reports menu (`V3`): confirm renaming `"Ledger Summary"` / `"Ledger Vouchers"` to `"Ledger Vouchers & Monthly Summary"`? | **Yes** — updated in `gatewayReportHotkeySpecs.ts` (`Phase 3A`). |
| **Q6** | Space-key marking (`K1`): use up to 4 semantic colours with the Selection Tray, or a single colour? | **4 semantic colours** with a one-click colour switcher in `SelectionTray.tsx` (`Phase 2B`). |
| **Q7** | Item trade discount (`DC1`): allow both `%` and `₹` columns side-by-side? | **Both `%` and `₹`** always visible in the grid (`Phase 4A`). |
| **Q8** | Voice recording limit (`VO1`): increase from 20 seconds to **2 minutes (120 seconds)**? | **Yes — 120 seconds** with countdown in the final 15 seconds (`Phase 7A`). |
| **Q9** | Row density (`V6`): default to **Compact** (32px) with a toggle to **Comfortable** (40px)? | **Compact default** with toggle in Appearance settings (`Phase 2A`). |
| **Q10** | Statutory Update Packs (`N1`): will you hold the offline private signing key and publish `.lekhapack` files monthly/as laws change? | **Yes** — verified offline via bundled public key (`Phase 5A`). |
| **Q11** | AI Chatbot Bill prompt (`N2`): exclude company/party names by default, with an optional opt-in checkbox for party names? | **Yes** — zero company data sent by default (`Phase 7A`). |
| **Q12** | First-run Tour, Daily Tip & Help (`N4`–`N6`): 11-step tour with Practice Company option, 1 tip/day starting Day 2 (can disable forever), `F1` context Help + `Ctrl+/` Shortcuts, in English/Hindi/Kannada? | **Yes** — all enabled with owner review sheet for Hindi/Kannada (`Phase 7A` & `7B`). |
| **Q13** | Backup Safety Light (`F4`) & Recovery Draft: Amber after `1 day`, Red after `7 days`; delete recovery draft on Discard? | **Yes** — `1 day` Amber, `7 days` Red, permanent delete on Discard (`Phase 1B`). |
| **Q14** | Blocked ITC & Capital Goods (`G8`): default blocked ITC to **Expense the GST** (with exception tick + remember per ledger), and default eligible Capital Goods to **Take ITC**? | **Yes** — both defaults active with side-by-side Sec 16(3) comparison (`Phase 6A`). |
| **Q15** | Fixed Asset Schedule & Year-End (`G8`): auto-fetch from Balance Sheet ledgers; suggest year-end depreciation from **1 March** (`₹1` tolerance), dated last day of FY, crediting **Accumulated Depreciation** for companies and asset ledgers for non-companies, one line per class, using **nearest paisa half-up** rounding once per asset/block? | **Yes** — implemented as a separate read-only module posting only via `postVoucher` (`Phase 6B`). |
| **Q16** | Income-Tax Return Schedule View (`G8`): prioritize **ITR-3, ITR-5, and ITR-6** depreciation & Form 3CD Clause 18 layouts, showing both 1961 Act and 2025 Act section mappings (`incomeTaxActMap.ts`)? | **Yes** — built with copy-ready and Excel filing layouts (`Phase 6B`). |
| **Q17** | Year-End Suggested Entries (`G9`): ship the general framework + **Depreciation** in Release 1, followed by **Provision for Tax**? | **Yes** — modular provider architecture in `electron/engine/yearEnd/suggestionEngine.ts` (`Phase 6B`). |
