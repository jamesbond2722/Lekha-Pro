# LekhaPro — Master Compilation & Anti-Gravity Implementation Guide (Phases 1A–6B + Remaining Phase 7A/7B Handoff)

> **Purpose:** This single master document consolidates **everything generated across Phases 1A through 6B** (all 12 `.zip` archives), captures every **extra architectural, UI/UX, wiring, database, and verification detail** discussed in chat so nothing is lost when you combine the ZIPs, and provides the **exact handoff prompt** to generate **Phase 7A**, **Phase 7B**, and the **Final Combined Master ZIP** for Anti-Gravity.

---

## 1. Non-Negotiable Codebase & Accounting Rules (Enforce Across Every Phase)
1. **Integer Paise & `qty_milli`:** All monetary amounts are 64-bit integer paise (`10050` = ₹100.50); all quantities are integer thousandths (`qty_milli`, `2500` = 2.500 kg). Rupee formatting comes strictly from `src/utils/formatters.ts`.
2. **Double-Entry Invariant:** Every posted voucher must enforce `SUM(Debit Paise) === SUM(Credit Paise)` in code and inside a single SQLite transaction. Posted vouchers are never physically deleted—use cancel/void + `audit_log`.
3. **Engine-Only Writes & Zero `localStorage`:** All database mutations go through `electron/engine/*`. React components never write directly, and zero runtime `localStorage` calls are allowed (persist in SQLite `app_settings` or in-memory `tabViewMemory`).
4. **Strict 300-Line File Limit:** Every `.ts`, `.tsx`, `.cjs`, and `.mjs` file must stay **strictly under 300 lines**. Split oversized files before adding features.
5. **5-Theme Semantic Tokens & 3-Language i18n:** Use semantic CSS/Tailwind tokens (`bg-surface`, `text-fg`, `border-line`, `bg-accent`, `text-success`, `text-danger`, `text-warning`) across all 5 themes (`ledger-light`, `paper`, `midnight`, `graphite`, `high-contrast`), and wrap all user-visible text in `t()` / `tr()` with English (`en`), Hindi (`hi`), and Kannada (`kn`) keys (marking AI-drafted Indic strings `"draft, owner to review"`).
6. **Zero Tally Branding in UI:** Never display `"Tally"` in user-visible labels, menus, reports, or help topics—use `"previous software"` or `"Legacy"`.
7. **Single Shortcut Registry:** Define all keyboard shortcuts exclusively in `src/shortcuts/shortcutMap.ts` and its imported definition modules.
8. **Fictional Demo Identities Only:** Use only `src/shared/sampleIdentity.ts` (`Demo Traders Private Limited`, `29ABCDE1234F1ZW`, `27ABCDE1234F1Z0`, `Sample Customer A`, `Sample Supplier A`).
9. **Statutory Honesty:** Never invent tax rates, limits, due dates, or section numbers; mark unverified legal figures `[UNVERIFIED, from AI memory]` and `"needs CA confirmation"`.

---

## 2. Phase-by-Phase Compilation & Extra Integration Checklist (Phases 1A – 6B)

When merging the 12 phase ZIPs into your repository, verify both the **packed files** and the **extra cross-file wiring items** listed under each sub-phase below:

### Phase 1A — Foundation, Codebase Audit & Plugin Worker Fix (`Phase_1A_Foundation_and_Audit.zip`)
* **Packed Files:**
  * `PHASE_1A_INDEX.md`
  * `docs/00_Owner_Summary.md` (17 reversible owner assumptions for cut-off items `z3`, `z6`, `z8`, defaults, and click-by-click Owner Acceptance Test Script)
  * `docs/06_Verification_Log.md` (`RC-1`–`RC-31` verification matrix, 1,667-file Files-Read Ledger, 8 user-visible `"Tally"` string hits, 22 oversized file split targets)
  * `scripts/build-electron.mjs` & `electron/engine/plugin/pluginRunner.ts` (builds worker as `pluginRunnerWorker.cjs` to eliminate `require is not defined in ES module scope`, plus `probePluginHealth()`)
  * `scripts/cleanup-temp-folders.mjs` & `tests/pluginWorkerExtension.test.ts`
* **Extra Integration Items for Anti-Gravity:**
  * Run `node scripts/cleanup-temp-folders.mjs` once to remove leftover `temp_test_e3_e4/`, `temp_test_readiness/`, and `test-results/` folders from the project root and verify `package.json` `build.files` excludes them from the NSIS installer.
  * Wire `probePluginHealth()` into the startup self-check (`electron/systemCheck.ts`) so broken plugins are flagged calmly on boot without raw stack traces.

### Phase 1B — Safety Net, Crash Recovery, Backup Light & Golden Company (`Phase_1B_Safety_Net_and_Recovery.zip`)
* **Packed Files:**
  * `PHASE_1B_INDEX.md`, `electron/crashReporter.cjs`, refactored `electron/main.cjs` (`288` lines)
  * `src/components/common/ErrorFallback.tsx`, `src/components/common/ErrorBoundary.tsx`, `src/main.tsx`
  * `electron/engine/vouchers/draftRecoveryEngine.ts`, `src/hooks/useDraftRecovery.ts`, `src/components/vouchers/DraftRecoveryBanner.tsx`
  * `src/components/layout/BackupSafetyLight.tsx`, `src/components/layout/StatusBar.tsx`, `src/components/modals/ExitConfirmModal.tsx`
  * `src/components/vouchers/useVoucherSaveFlow.ts`, `useVoucherTypeSwitch.ts`, refactored `useVoucherForm.ts` (`234` lines)
  * `electron/engine/seed/goldenCompanySeed.ts` & `tests/phase1bSafetyAndRecovery.test.ts`
* **Extra Integration Items for Anti-Gravity:**
  * Mount `<DraftRecoveryBanner />` at the top of `VoucherView.tsx` and connect `useDraftRecovery` to `useVoucherForm.ts` so every voucher type (Sales, Purchase, Receipt, Payment, Contra, Journal, Notes) auto-saves every 3 seconds when dirty and clears on Save or Discard.
  * Pass `needsBackupToday`, `lastBackupLabel`, and `onBackupAndQuit` from `GatewayLayout.tsx` / `GatewayGlobalModals.tsx` into `ExitConfirmModal.tsx`.
  * Register `goldenCompanySeed.ts` in the Welcome screen's **"Try with a Practice Company"** button and in `tests/golden/` so automated regression tests verify all golden totals after every phase.

### Phase 2A — Design System, Semantic Tokens & Shared UI Primitives (`Phase_2A_Design_System_and_Shared_UI.zip`)
* **Packed Files:**
  * `PHASE_2A_INDEX.md`, `src/theme/themes.css`, `tailwind.config.js`, `src/index.css`
  * `src/services/notificationStore.ts`, `src/components/ui/ToastContainer.tsx`
  * `src/components/ui/{Keycap,Button,SegmentedControl,Toolbar,StatusChip,PopoverMenu,DataTable,EmptyState,Skeleton,index}.tsx`
  * `src/components/layout/GatewayViewRouter.tsx`, refactored `GatewayLayout.tsx` (`184` lines), `tests/phase2aDesignSystemAndUi.test.ts`
* **Extra Integration Items for Anti-Gravity:**
  * Run `node scripts/check-colors.mjs --update` after sweeping legacy screens onto the new semantic tokens (`bg-row-hover`, `bg-row-selected`, `bg-mark-1..4-soft`) so the color ratchet budget only decreases.
  * Replace ad-hoc "nothing here" strings across report and master screens with `<EmptyState />` (with primary action shortcut + F1 Help link) and replace initial loading spinners with `<Skeleton />`.

### Phase 2B — Keyboard Focus-Zones, Zero-Lag Scroll Sync & Space-to-Mark (`Phase_2B_Keyboard_Scroll_and_SpaceMark.zip`)
* **Packed Files:**
  * `PHASE_2B_INDEX.md`, `src/shortcuts/tabShortcuts.ts`, refactored `shortcutDefinitions.ts` (`254` lines)
  * `src/shortcuts/focusZoneRegistry.ts`, `src/hooks/useFocusZone.ts`, `src/hooks/useDashboardKeyboardNav.ts`
  * `src/components/layout/SidebarNav.tsx`, `src/components/dashboard/DashboardPeriodSelector.tsx`, `DashboardCashBankWidget.tsx`, `DashboardView.tsx`
  * `src/hooks/useScrollSelectorSync.ts`, `src/components/common/keyboardListHandlers.ts`, `KeyboardList.tsx`
  * `src/hooks/useRowMarking.ts`, `src/components/ui/SelectionTray.tsx`, `DayBookView.tsx` (`298` lines), `BillsOutstandingView.tsx` (`299` lines), `tests/phase2bKeyboardScrollAndSpaceMark.test.ts`
* **Extra Integration Items for Anti-Gravity:**
  * Add `data-workspace-shell="true"` on the root shell container in `GatewayLayout.tsx` and `data-focus-item="true"` on the remaining 3 dashboard summary cards (`DashboardReceivablesPayables`, `DashboardGstWidget`, `DashboardSalesPurchasesChart`) and activity lists (`DashboardTopParties`, `DashboardLowStock`, `DashboardRecentActivity`) so arrow keys traverse 100% of Home widgets.
  * Adopt `useRowMarking` + `<SelectionTray />` on `LedgerStatementTable.tsx`, `TrialBalanceView.tsx`, and `StockSummaryView.tsx` so `Space` marking behaves identically across every register in the app.

### Phase 3A — Registers, Read-Only Voucher View, Audit Before/After & Menu Cleanup (`Phase_3A_Registers_VoucherView_and_Audit.zip`)
* **Packed Files:**
  * `PHASE_3A_INDEX.md`, `src/components/reports/ReportToolbar.tsx`, `src/shared/voucherOrderingAndTotals.ts`
  * `src/components/reports/LedgerMonthlySummaryView.tsx` (classic Dr/Cr register table)
  * `src/components/vouchers/ReadOnlyVoucherView.tsx`, `VoucherViewHeader.tsx`, refactored `VoucherView.tsx` (`280` lines)
  * `src/components/audit/EditLogDiffModal.tsx`, `electron/engine/printDefaultsEngine.ts`
  * `src/labels.ts`, `src/components/layout/gatewayReportHotkeySpecs.ts`, `tests/phase3aRegistersVoucherAndAudit.test.ts`
* **Extra Integration Items for Anti-Gravity:**
  * Adopt `<ReportToolbar />` across `TrialBalanceView`, `ProfitAndLossView`, `BalanceSheetView`, `StockSummaryView`, `BillsOutstandingView`, and `LedgerStatementView` so every report shows the visible `Filters (Alt+F12)` shortcut badge and unified `Export (Alt+E)` menu.
  * Wire `computeDayBookTypedSummary` into `DayBookView.tsx` header/footer summary strip so Sales, Purchases, Receipts, and Payments display separate totals instead of a single mixed sum.
  * Complete the remaining 6 user-visible `"Tally"` string replacements listed in `docs/06_Verification_Log.md` Section 3 (`ConfigureView.tsx:133`, `goToOptions.ts:209`, `MigrationStatusBanner.tsx:54`, `TallyImportPreviewCard.tsx:220`, `migrationImportRunner.ts:52`, `tallyBundleMerger.ts:95`).

### Phase 3B — Movement/Group Analysis, Saved Views, Safe Custom Columns & Plugin Studio (`Phase_3B_TallyExtras_and_PluginStudio.zip`)
* **Packed Files:**
  * `PHASE_3B_INDEX.md`, `electron/engine/reports/movementAnalysisEngine.ts`, `defs/{party_item_movement,group_analysis,ledger_analysis}.json`
  * `electron/engine/reports/savedViewsEngine.ts`, `src/shared/safeFormulaCatalog.ts`, `src/components/reports/ReportAnalysisSidePanel.tsx`
  * `src/components/plugins/PluginAddonsTab.tsx`, restructured `PluginsView.tsx` (`98` lines), `electron/engine/plugin/pluginFailureGuard.ts`, `tests/phase3bTallyExtrasAndPlugins.test.ts`
* **Extra Integration Items for Anti-Gravity:**
  * Register `case 'movement_analysis':` inside `electron/engine/reports/reportExecutionEngine.ts` and expose IPC routes (`reports:movementAnalysis`, `reportViews:list`, `reportViews:save`, `reportViews:delete`) in `electron/db/queries/reportFrameworkQueries.ts` and `electron/preload.cjs`.
  * Add `"Movement & Group Analysis"` to `gatewayReportHotkeySpecs.ts` and `goToOptions.ts`, and mount `<ReportAnalysisSidePanel />` inside `UniversalReportView.tsx` and primary register screens.

### Phase 4A — Discount & GST Model, Universal Path Picker & Typed Exports (`Phase_4A_Discount_GST_and_Typed_Exports.zip`)
* **Packed Files:**
  * `PHASE_4A_INDEX.md`, `src/components/vouchers/tradeDiscountEngine.ts`, `TotalsStrip.tsx`, `VoucherStockGridHeader.tsx`, refactored `VoucherStockGrid.tsx` (`215` lines)
  * `src/shared/exportColumnTypes.ts`, `src/utils/xlsxStylesAndZip.ts`, `src/utils/xlsxWriter.ts` (`196` lines), `src/shared/registerExportBuilders.ts`
  * `src/components/ui/PathPickerModal.tsx`, `src/utils/fileSaveHelper.ts`, `electron/db/exportHandlers.ts`, `tests/phase4aDiscountAndTypedExports.test.ts`
* **Extra Integration Items for Anti-Gravity:**
  * Wire `computeVoucherDiscountAndTotals` into `voucherTaxRecalculator.ts`, `voucherGstEngine.ts`, `gstr1Engine.ts`, `gstr3bEngine.ts`, `ewayAndEinvoiceEngine.ts`, and `TaxInvoicePrint.tsx` so per-item trade discounts, pro-rata bill trade discounts, and post-supply cash discounts reconcile identically across screen, GST JSON, and print.
  * Replace all remaining `a.download` calls (`bankingActionsHelper.ts`, `PluginPromptTab.tsx`, `PluginReportRunnerView.tsx`, `ScanBillView.tsx`, `HsnImportTab.tsx`, `Form26QAnd16ASection.tsx`, `SpreadsheetImportPanel.tsx`, `VoucherDispatchSection.tsx`, `backupFileHelper.ts`, `tallyWebFallbackImport.ts`) with `saveTextFileWithPicker` + `<PathPickerModal />`.

### Phase 4B — Master Plan for Coding Agent & Modular Add-On Core (`Phase_4B_Master_Plan_and_Addon_Core.zip`)
* **Packed Files:**
  * `PHASE_4B_INDEX.md`, `docs/01_Master_Plan_for_Coding_Agent.md`, `src/shared/moduleManifest.ts`, `electron/engine/modules/moduleRegistry.ts`, `src/components/modules/ModuleSlotRenderer.tsx`, `tests/phase4bModuleManifestAndPlan.test.ts`
* **Extra Integration Items for Anti-Gravity:**
  * Instantiate a singleton `CoreModuleRegistry` during app startup (`electron/main.cjs` / `AppContext.tsx`), register `fixed_assets` as the first module, and render applicable `ModuleDashboardCardSlot` cards on `DashboardView.tsx`.

### Phase 5A & 5B — One-File Statutory Master System & Website Register (`Phase_5A_Statutory_Master_Engine.zip` & `Phase_5B_Website_Statutory_Register.zip`)
* **Packed Files:**
  * `PHASE_5A_INDEX.md`, `docs/02_Statutory_Master_Design.md`, `electron/migrations/044_statutory_master.sql`, `statutoryMasterEngine.ts`, `lekhapackVerifier.ts`, `lekhapackImporter.ts`, `StatutoryUpdatesView.tsx`, `tests/phase5aStatutoryMasterEngine.test.ts`
  * `PHASE_5B_INDEX.md`, `docs/03_LekhaPro_Statutory_Master_Register.md`, `electron/templates/statutory/statutory_register.template.json`, `statutory_pack.schema.json`, `tests/phase5bStatutoryRegisterSchema.test.ts`
* **Extra Integration Items for Anti-Gravity:**
  * Seed `statutory_register.template.json` into `statutory_master` inside `migrationRunner.ts` (when applying `044_statutory_master.sql`) and on new company creation (`companySeeder.ts`).
  * Replace hard-coded constants in `gstSlabs.ts`, `gstApplicability.ts`, `tdsTcsCatalogData.ts`, `FixedAssetsRegisterSection.tsx`, `complianceEngine.ts`, and `cashControlEngine.ts` with calls to `getStatutoryValue(key, voucherDate)`.
  * Add **Statutory Updates** to `gatewayMenuItems.ts`, `sidebarNavItems.ts`, `goToOptions.ts`, `shortcutMap.ts`, and show the active `Statutory Data vYYYY.MM.N` badge in `StatusBar.tsx`.

### Phase 6A & 6B — Purchase ITC Check, Capital Goods, Fixed Asset Schedule & Year-End Entries (`Phase_6A_Purchase_ITC_and_Capital_Goods.zip` & `Phase_6B_Fixed_Assets_Schedule_and_YearEnd.zip`)
* **Packed Files:**
  * `PHASE_6A_INDEX.md`, `electron/migrations/045_ledger_itc_and_fixed_assets.sql`, `purchaseItcCheckEngine.ts`, `ItcCheckDialog.tsx`, `CapitalGoodsChoiceDialog.tsx`, `BlockedItcRegisterView.tsx`, `capitalGoodsDisposalEngine.ts`, `tests/phase6aPurchaseItcAndCapitalGoods.test.ts`
  * `PHASE_6B_INDEX.md`, `docs/10_ITC_CapitalGoods_FixedAssets_Depreciation.md`, `electron/migrations/046_fixed_assets_schedule_and_yearend.sql`, `fixedAssetSource.ts`, `itDepreciationEngine.ts`, `booksDepreciationEngine.ts`, `suggestionEngine.ts`, `depreciationSuggestionProvider.ts`, `FixedAssetScheduleView.tsx`, `AssetLedgerMappingModal.tsx`, `YearEndSuggestedEntriesStep.tsx`, refactored `YearEndClosingWizard.tsx` (`112` lines), `tests/phase6bFixedAssetsAndYearEnd.test.ts`
* **Extra Integration Items for Anti-Gravity:**
  * Add default `itc_nature` attributes to all 20 chart-of-accounts templates in `electron/templates/coa/*.json` and verify every entity template includes `"Accumulated Depreciation"` and `"Depreciation & Amortisation"` ledgers (`template_groups.json`).
  * Wire `evaluatePurchaseVoucherItc` into `useVoucherSaveFlow.ts` (for manual Purchase/Debit Note entry), `scanBridgeEngine.ts`, `chatbotBillParser.ts`, `voiceRunner.ts`, and `tallyImportEngine.ts` so every purchase entry route applies identical ITC and Capital Goods rules.
  * Wire `BlockedItcRegisterView` into `GstHubView.tsx` (as a dedicated tab) and feed `voucher_itc_decisions` into `gstr3bItcBridge.ts` (Table 4(B)(1) / 4(D)) and `gstHealthCheckEngine.ts`.
  * Connect `FixedAssetScheduleView` to `Gateway ▸ Accounts ▸ Fixed Assets & Depreciation`, `Reports ▸ Fixed Asset Schedule (Books)` & `Depreciation Schedule (Income Tax)`, `TaxCenterView.tsx` (replacing `FixedAssetsRegisterSection.tsx` while migrating existing `tax_asset_blocks` rows as opening WDV), `BalanceSheetView.tsx` drill-down, and `yearEndPreChecks.ts`.
  * Ensure `backupEngine.ts`, `restoreEngine.ts`, and `auditorPackEngine.ts` include all new tables (`044`–`046`), and take an automatic `.lekhabak` backup before applying statutory packs, bulk ITC re-classifications, or year-end depreciation runs.

---

## 3. Ready-to-Paste Handoff Prompt for New Chat (Generate Phases 7A, 7B & Final Master ZIP)

Copy and paste the prompt below into a fresh chat session with `LekhaPro_Standalone_Analysis_Prompt_v6.md` and `lekha-full-code-latest.zip` attached:

```text
You are a senior Electron + React + TypeScript + SQLite architect, UX designer, and Indian accounting/GST/TDS/Income-Tax systems engineer working on **LekhaPro**, an offline Windows desktop accounting application for Indian small businesses and CA firms.

I have attached `LekhaPro_Standalone_Analysis_Prompt_v6.md` and `lekha-full-code-latest.zip`.

### MANDATORY DELIVERY RULES
1. **ZIP-Only Deliverables:** NEVER output code files or full Markdown documents in chat. Every sub-phase MUST output a **real, downloadable `.zip` file** with clean repository paths (`src/...`, `electron/...`, `scan-engine/...`, `voice-engine/...`, `docs/...`, `tests/...`) and a `PHASE_X_INDEX.md` at the ZIP root.
2. **Hard Limits:** Money = integer paise; quantities = `qty_milli`; zero `localStorage`; every code file strictly < 300 lines; semantic theme tokens only across all 5 themes (`ledger-light`, `paper`, `midnight`, `graphite`, `high-contrast`); English/Hindi/Kannada (`en`/`hi`/`kn`) i18n with `"draft, owner to review"` on AI-drafted Indic strings; zero `"Tally"` strings in user-visible UI; fictional demo identities from `src/shared/sampleIdentity.ts` only; statutory honesty (`[UNVERIFIED, from AI memory]` + `"needs CA confirmation"`).

### COMPLETED PHASES (1A THROUGH 6B — DO NOT REGENERATE)
Phases `1A`, `1B`, `2A`, `2B`, `3A`, `3B`, `4A`, `4B`, `5A`, `5B`, `6A`, and `6B` (`12` ZIP archives, `127` files) are already complete:
- `00_Owner_Summary.md`, `01_Master_Plan_for_Coding_Agent.md`, `02_Statutory_Master_Design.md`, `03_LekhaPro_Statutory_Master_Register.md` + JSON schemas, `06_Verification_Log.md`, `10_ITC_CapitalGoods_FixedAssets_Depreciation.md`.
- Plugin `.cjs` worker fix, Error Boundaries, SQLite voucher draft recovery, Backup Safety Light, native `window.confirm` removal, Golden Company seed, 5-theme design system, shared UI primitives, SQLite toast history, Home 2D Focus-Zones, zero-lag scroll sync, 4-colour Space-to-Mark + Selection Tray, unified Report Toolbar, classic Dr/Cr Monthly Summary, Day Book typed totals, Summary-first Read-Only Voucher Renderer, Audit Before/After Voucher View, Movement/Group Analysis, Saved Views, Safe Custom Columns, Plugin Studio restructure, Trade vs Cash Discount GST engine, Universal Path Picker, Typed Excel Exports, `ModuleManifest` core, Signed `.lekhapack` Statutory Master engine, Purchase ITC Check + Capital Goods Choice dialogs, Blocked ITC Register, and Read-Only Fixed Asset & Depreciation Schedule + Year-End One-Click Depreciation Posting.

### GENERATE NOW: PHASE 7A (`Phase_7A_Chatbot_Scan_Voice_Tour_and_Help.zip`)
Generate and deliver **`Phase_7A_Chatbot_Scan_Voice_Tour_and_Help.zip`** right now (output the downloadable `.zip` plus a concise plain-English summary). Include:
1. `PHASE_7A_INDEX.md`
2. `docs/04_Bill_JSON_Schema_and_Chatbot_Prompt.md` — Part C complete specification + English & Hindi copy-ready AI chatbot prompts + clean & messy sample replies
3. `src/shared/billJsonSchema.ts` & `scan-engine/src/adapters/chatbotBillParser.ts` — Versioned `LekhaPro Bill JSON` schema (`schemaVersion: "1.0"`), untrusted JSON extraction & repair (markdown fences, smart quotes, trailing commas, formatted numbers like `1,234.50`), decimal-to-paise conversion, and GSTIN/HSN/FY/totals validation
4. `src/components/voice/audioMath.ts` & `voice-engine/src/intents/guidedDraftFlow.ts` — Raise `MAX_RECORD_MS` to `120000` (2 minutes), add greetings, help, navigation, Journal/Sales/Purchase/Contra draft intents, step-by-step guided voucher drafting, and company ledger/item `"did you mean…"` suggestions (`VO1`, `VO2`)
5. `scan-engine/src/extract/supplierAndLineGuard.ts` — Fix Scan Bill `S1` defects (prioritize labelled `"Party's Name"` over document masthead, filter email/address lines out of items, suppress tax on zero rows, humanize field labels, check FY date)
6. `docs/09_Tour_Spotlight_Help_Safety_and_Polish.md` — Complete Part F spec including `Keep` / `Add` / `Reject` + overlap decisions for all `PL1`–`PL22` polish items and `F7` Practice Company
7. `src/components/guide/CoachmarkEngine.tsx`, `src/content/tourRegistry.ts` (11-step skippable first-run tour `F1`), `src/services/dailySpotlightEngine.ts` (once-a-day feature spotlight + 60 offline tips `F2`), `src/components/help/HelpCenterView.tsx` & `src/content/help/helpTopicsRegistry.ts` (context-aware `F1` Help Center in `en`/`hi`/`kn` `F3`)
8. `docs/05_Feature_Ideas_Roadmap.md` — Ranked Part D (`D1`–`D9`) & `G9` feature roadmap with effort (`S`/`M`/`L`), risk, reused engines, and target phase
9. `tests/phase7aChatbotVoiceTourAndHelp.test.ts`

After I say **"next phase"**, generate **`Phase_7B_ImpactMap_Security_and_AgentPrompts.zip`** containing:
1. `PHASE_7B_INDEX.md`
2. `docs/07_Impact_Map_and_Sweeps.md` — Complete **17-Layer (`L1`–`L17`) Whole-System Impact Map** for every concept with exact file paths, line numbers, hit counts, search patterns, completion check commands, and adversarial second-look pass
3. `docs/08_Change_Sets_and_Order.md` — Atomic change sets, dependency diagram, and safe build sequence
4. `docs/11_Security_Performance_Installer.md` — Part H security/privacy audit, 100k-voucher performance benchmark plan (`tests/bench`), `electron-builder` installer & migration checklist (`044`–`046`), and English/Hindi/Kannada (`en`/`hi`/`kn`) translation review sheet
5. `docs/12_Phase_Prompts_for_Coding_Agent.md` — Ready-to-paste, self-contained coding-agent prompts for every implementation phase (`Phase 0` through `Final Release Gate`)
6. `tests/phase7bImpactAndSecurityChecks.test.ts`

Start immediately by generating **`Phase_7A_Chatbot_Scan_Voice_Tour_and_Help.zip`**.
```
