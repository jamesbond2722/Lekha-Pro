# Ready-to-Paste Prompts for the Coding Agent (Phases 0 to 6 & Release Gate)

> **How to use:** Copy one phase prompt below into a fresh coding session alongside `lekha-full-code-latest.zip` and the corresponding planning/code ZIPs (`Phase_1A` through `Phase_7B`). Every prompt is self-contained and enforces all rules from `AGENTS.md` and `GEMINI.md`.

---

## Mandatory Guardrails Block (Included in Every Phase Prompt)
- **Money & Quantities:** All money in **integer paise** (`10050` = `₹100.50`); all quantities in **integer thousandths** (`qty_milli`). Zero floating point for money. Format rupees only via `src/utils/formatters.ts`.
- **Double-Entry & Audit Integrity:** `Total Debit === Total Credit` inside one SQLite transaction (`postVoucher.ts`). Posted vouchers are never physically deleted (cancel + hash-chained `audit_log` / `audit_edit_log`).
- **Storage & File Cap:** Zero `localStorage` (use SQLite `app_settings`). Every code file must stay **strictly under 300 lines** (split helpers first).
- **UI, Themes & i18n:** Semantic theme tokens only across all **5 themes** (`ledger-light`, `paper`, `midnight`, `graphite`, `high-contrast`). All user-visible strings wrapped in `t()`/`tr()` with `en`, `hi`, and `kn` entries. Zero user-visible `"Tally"` branding (say `"previous software"` or `"Legacy"`). Zero native `window.confirm`/`alert`/`prompt`.
- **Fast Verification (`GEMINI.md`):** Run `npx vitest run <phase-test-file>` and `npm run typecheck` per phase; run full suite only at the Final Release Gate.
- **Closing Report Format (`AGENTS.md`):** End every task with: (1) What changed in plain English (max 5 lines), (2) Exact click path to verify, (3) Pasted test & typecheck output, (4) Suggested one-line Git commit message.

---

## Prompt 1 — Phase 0: Safety Net, Golden Company & Plugin `.cjs` Worker Fix (`CS-0`)
```text
You are implementing Phase 0 (CS-0) for LekhaPro using Phase_1A_Foundation_and_Audit.zip and Phase_1B_Safety_Net_and_Recovery.zip.
Apply the Mandatory Guardrails Block above.
Tasks:
1. Fix the ES-module plugin crash (PG1): update scripts/build-electron.mjs and electron/engine/plugin/pluginRunner.ts so the plugin worker builds and loads as `pluginRunnerWorker.cjs`.
2. Add app-level and per-tab React ErrorBoundary + ErrorFallback (F4.1), SQLite voucher draft auto-recovery (draftRecoveryEngine.ts, F4.2), Status Bar Data Safety Light + ExitConfirmModal backup prompt (F4.3), and remove both window.confirm calls in useVoucherForm.ts (F4.4).
3. Seed the deterministic Golden / Practice Company (goldenCompanySeed.ts, D1/F7) using strictly fictional identities from src/shared/sampleIdentity.ts.
4. Remove leftover temp_test_* folders from source root.
Completion checks:
- grep -rn "pluginRunnerWorker.js" scripts/ electron/ -> 0 matches
- grep -rn "window.confirm" src/ -> 0 matches
- npx vitest run tests/pluginWorkerExtension.test.ts tests/phase1bSafetyAndRecovery.test.ts && npm run typecheck
```

---

## Prompt 2 — Phase 1 & 2: Design System, Shared UI & Focus/Scroll/Space Keyboard Model (`CS-1`)
```text
You are implementing Phases 1 & 2 (CS-1) for LekhaPro using Phase_2A_Design_System_and_Shared_UI.zip and Phase_2B_Keyboard_Scroll_and_SpaceMark.zip.
Apply the Mandatory Guardrails Block above.
Tasks:
1. Standardize semantic tokens in themes.css and shared primitives in src/components/ui/ (Button, Keycap, SegmentedControl, Toolbar, StatusChip, PopoverMenu, DataTable, EmptyState, Skeleton, ToastContainer).
2. Implement Focus Zone navigation across the entire Home dashboard and sidebar (fixing K3), single-frame wheel scroll + selection sync (useScrollSelectorSync.ts, fixing K2), and unified 4-color Space row marking with live Dr/Cr SelectionTray (useRowMarking.ts, fixing K1).
3. Migrate DayBookView.tsx (<300 lines) and BillsOutstandingView.tsx (<300 lines) to the shared components.
Completion checks:
- npm run check:colors && npm run check:modals
- npx vitest run tests/phase2aDesignSystemAndUi.test.ts tests/phase2bKeyboardScrollAndSpaceMark.test.ts && npm run typecheck
```

---

## Prompt 3 — Phase 3: Registers, Read-Only Voucher View, Audit Diff & Report Extras (`CS-2`)
```text
You are implementing Phase 3 (CS-2) for LekhaPro using Phase_3A_Registers_VoucherView_and_Audit.zip and Phase_3B_TallyExtras_and_PluginStudio.zip.
Apply the Mandatory Guardrails Block above.
Tasks:
1. Default all registers and voucher views to Summary mode with 1-click Detailed toggle and visible Filter shortcut (V2), restore classic Dr/Cr Ledger Monthly Summary layout (V1), and build shared ReadOnlyVoucherView.tsx + VoucherViewHeader.tsx (<300 lines).
2. Add Dr/Cr before-and-after voucher diff mode to EditLogDiffModal.tsx (V4) and deduplicate settings audit log writes.
3. Add Movement Analysis, Group/Ledger Analysis, SQLite Saved Views (savedViewsEngine.ts), safe formula columns (safeFormulaCatalog.ts, zero eval), and restructure PluginsView.tsx (<300 lines) with 3-strike auto-disable guard (pluginFailureGuard.ts).
Completion checks:
- grep -rn "eval(" src/ electron/ -> 0 matches
- npx vitest run tests/phase3aRegistersVoucherAndAudit.test.ts tests/phase3bTallyExtrasAndPlugins.test.ts && npm run typecheck
```

---

## Prompt 4 — Phase 4: Pre-Tax Trade Discount, Typed Exports, Path Picker & Add-On Core (`CS-3`)
```text
You are implementing Phase 4 (CS-3) for LekhaPro using Phase_4A_Discount_GST_and_Typed_Exports.zip and Phase_4B_Master_Plan_and_Addon_Core.zip.
Apply the Mandatory Guardrails Block above.
Tasks:
1. Make per-item trade discount (% and ₹) always visible in VoucherStockGrid.tsx (<300 lines), computing GST strictly on net taxable value after trade discount and before post-supply cash discount (DC1).
2. Replace all 14 a.download call sites with fileSaveHelper.ts + PathPickerModal.tsx (E1) and upgrade xlsxWriter.ts + registerExportBuilders.ts to typed columns (date, money, balanceDrCr, id) fixing E2.
3. Install the versioned ModuleManifest & ModuleRegistry core (moduleManifest.ts, moduleRegistry.ts, ModuleSlotRenderer.tsx).
Completion checks:
- grep -rn "\.download\s*=" src/ -> matches ONLY in src/utils/fileSaveHelper.ts
- npx vitest run tests/phase4aDiscountAndTypedExports.test.ts tests/phase4bModuleManifestAndPlan.test.ts && npm run typecheck
```

---

## Prompt 5 — Phase 5: One-File Statutory Master & Signed `.lekhapack` Updates (`CS-4`)
```text
You are implementing Phase 5 (CS-4) for LekhaPro using Phase_5A_Statutory_Master_Engine.zip and Phase_5B_Website_Statutory_Register.zip.
Apply the Mandatory Guardrails Block above.
Tasks:
1. Apply migration 044_statutory_master.sql and wire statutoryMasterEngine.ts so all tax slabs, limits, and due dates resolve via effective-dated getStatutoryValue(key, onDate).
2. Wire offline signature verification (lekhapackVerifier.ts using node:crypto), automatic pre-import backup + rollback (lekhapackImporter.ts), and Gateway > Statutory Updates UI (StatutoryUpdatesView.tsx).
Completion checks:
- npx vitest run tests/phase5aStatutoryMasterEngine.test.ts tests/phase5bStatutoryRegisterSchema.test.ts && npm run typecheck
```

---

## Prompt 6 — Phase 6: Purchase ITC Check, Capital Goods, Read-Only Fixed Assets & Year-End (`CS-5`)
```text
You are implementing Phase 6 (CS-5) for LekhaPro using Phase_6A_Purchase_ITC_and_Capital_Goods.zip and Phase_6B_Fixed_Assets_Schedule_and_YearEnd.zip.
Apply the Mandatory Guardrails Block above.
Tasks:
1. Apply migrations 045 and 046; wire Purchase ITC eligibility checks (ItcCheckDialog.tsx, BlockedItcRegisterView.tsx) and Capital Goods Take-ITC vs Capitalise-GST choice (CapitalGoodsChoiceDialog.tsx).
2. Wire the separate read-only Fixed Asset & Depreciation Schedule module (fixedAssetSource.ts, itDepreciationEngine.ts, booksDepreciationEngine.ts, FixedAssetScheduleView.tsx, AssetLedgerMappingModal.tsx) reconciling to ₹0.00 difference against Balance Sheet Fixed Assets without mutating core book tables.
3. Integrate YearEndSuggestedEntriesStep.tsx and depreciationSuggestionProvider.ts into YearEndClosingWizard.tsx (<300 lines) with 1-click postVoucher execution and duplicate-post lock.
Completion checks:
- grep -rnE "(INSERT INTO|UPDATE|DELETE FROM)\s+(ledgers|vouchers|voucher_entries|ledger_fy_opening)" electron/engine/fixedAssets/ -> 0 matches
- npx vitest run tests/phase6aPurchaseItcAndCapitalGoods.test.ts tests/phase6bFixedAssetsAndYearEnd.test.ts && npm run typecheck
```

---

## Prompt 7 — Phase 7 & Final Release Gate: Chatbot Bill, Scan/Voice, Tour/Help & Full Gate (`CS-6`, `CS-7`)
```text
You are implementing Phase 7 (CS-6) and executing the Final Release Gate (CS-7) using Phase_7A_Chatbot_Scan_Voice_Tour_and_Help.zip and Phase_7B_ImpactMap_Security_and_AgentPrompts.zip.
Apply the Mandatory Guardrails Block above.
Tasks:
1. Wire "Scan with any AI chatbot" (billJsonSchema.ts, chatbotBillParser.ts), Scan Bill S1 guards (supplierAndLineGuard.ts), 2-minute Voice recording (audioMath.ts), and guided multi-turn voucher drafting (guidedDraftFlow.ts).
2. Wire the 11-step skippable First-Run Tour (CoachmarkEngine.tsx, tourRegistry.ts), once-a-day 60-tip Feature Spotlight (dailySpotlightEngine.ts), and context-aware F1 Help Center in en/hi/kn (HelpCenterView.tsx, helpTopicsRegistry.ts).
3. Run the complete Final Release Gate once:
   - npm run typecheck
   - npm test
   - npm run check:colors && npm run check:wording && npm run check:modals && npm run check:encoding && npm run check:samples
   - npm run build && npm run dist && npm run smoke:packaged
```
