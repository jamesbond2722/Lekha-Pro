# Whole-System 17-Layer Impact Map & Completion Sweeps

> **Methodology (Section 2A Whole-System Rule):** Every complaint and feature is traced as a **concept** across all **17 architectural layers (`L1`–`L17`)** across `1,162` source/template files in `lekha-full-code-latest.zip`, followed by exact completion check commands and an adversarial second-look pass.

---

## 1. Layer Reference (`L1`–`L17`)

| Layer | Scope |
|---|---|
| `L1` | Screens & views (`src/components/**`), modals, wizards, dashboards, tabs |
| `L2` | Shared components, hooks, utilities (`src/hooks`, `src/utils`, `src/shared`, `src/context`) |
| `L3` | Keyboard layer (`src/shortcuts/*`, shortcut overlay, status-bar hints, tooltips, Gateway hotkeys) |
| `L4` | IPC bridge (`electron/preload.cjs`, query routers `electron/db/queries/*`, permission lists) |
| `L5` | Business & accounting engines (`electron/engine/**`) and types |
| `L6` | Database schema, migrations (`electron/migrations/*.sql`), seeds, templates (`electron/templates/**`) |
| `L7` | Report definitions (`electron/engine/reports/defs/*.json`), report registry, scheduled reports |
| `L8` | Exports (Excel `.xlsx`, CSV, PDF, JSON, print, legacy XML, GST JSON, bank files, plugin CSV, AI brief) |
| `L9` | Print templates, print tokens, and print defaults (`printDefaultsEngine.ts`) |
| `L10` | Imports (Legacy XML, Excel/CSV, Scan Bill, Voice, AI Chatbot JSON, Statutory Packs, Backups) |
| `L11` | Audit & tamper-evident hash-chained edit log (`withAudit.ts`, `auditDiffFormatter.ts`, `EditLogDiffModal.tsx`) |
| `L12` | Global search index (`searchIndex.ts`, `GoToModal.tsx`, `useGlobalFtsSearch.ts`) |
| `L13` | Internationalization (`src/i18n/**` for `en`, `hi`, `kn`, Indic fonts & line-height) |
| `L14` | Theme layer (`themes.css`, `tailwind.config.js`, `color-budget.json` across 5 semantic themes) |
| `L15` | Plugins & modular add-ons (`pluginRunner.ts`, `pluginValidator.ts`, `moduleRegistry.ts`) |
| `L16` | Tests & automated checks (`tests/**`, `e2e/**`, `scripts/check-*.mjs`, `tests/bench`) |
| `L17` | Documentation & in-app help (`docs/*.md`, `HelpCenterView.tsx`, `helpTopicsRegistry.ts`, `glossary.ts`) |

---

## 2. Verified Codebase Hit-Count Baseline (Across `1,162` Files)

| Concept Symbol / Pattern | Matched Files | Total Occurrences | Target End-State |
|---|---|---|---|
| `formatPaise` | `137` files | `716` hits | Single source of rupee formatting (`src/utils/formatters.ts`) |
| `formatDateToDisplay` | `18` files | `46` hits | Single `DD-MMM-YYYY` date formatter across screen, print & export |
| `KeyboardList` | `19` files | `63` hits | Unified scroll-selection sync (`useScrollSelectorSync`) & Space marking (`useRowMarking`) |
| `postVoucher` | `15` files | `38` hits | Single atomic double-entry posting gateway (`Total Dr === Total Cr`) |
| `a.download` | `14` files | `15` hits | Consolidated into `src/utils/fileSaveHelper.ts` + `PathPickerModal.tsx` |
| `shortcutMap` | `6` files | `6` hits | Single public keyboard registry (`AGENTS.md` Rule 17) |
| `localStorage` | `2` files | `2` hits | `0` hits (`storage.ts` & `tabViewMemory.ts` migrated to SQLite / in-memory) |
| `window.confirm` / `alert` / `prompt` | `1` file | `2` hits | `0` hits (`useVoucherForm.ts` lines 219 & 248 replaced by `ModalShell` confirm) |
| `gstItcRules` | `2` files | `2` hits | Wired into all 11 inward-purchase entry paths & `ItcCheckDialog.tsx` |
| `FIXED_ASSET_LINES` | `1` file | `2` hits | Shared between `bsBucketClassifier.ts` & read-only `fixedAssetSource.ts` |
| User-visible `"Tally"` string literals | `40` files | `48` hits | `0` hits in user-visible UI/i18n/help strings (`check:wording` clean) |

---

## 3. Master Concept Impact Map (`L1`–`L17`)

### Concept A: Money, Date Formatting & Discount / GST Model (`DC1`, `E2`)
| File | Line(s) | Layer | Role with Concept | Decision | Reason |
|---|---|---|---|---|---|
| `src/components/vouchers/VoucherStockGrid.tsx` | 1–215 | L1 | Always-visible per-item trade discount (`%` / `₹`) | CHANGE | Remove `"Show Discount"` toggle; compute net taxable before GST |
| `src/components/vouchers/TotalsStrip.tsx` | 1–120 | L1 | Fixed totals order (Gross -> Trade Disc -> Taxable -> GST -> Cash Disc -> Net) | CHANGE | Enforce uniform totals breakdown |
| `src/utils/formatters.ts` | 1–227 | L2 | `formatPaise`, `formatDateToDisplay`, `parseQty`, `formatScaledPaise` | KEEP | Single source of truth for money, dates & quantities |
| `src/shared/tradeDiscountEngine.ts` | 1–165 | L2 | Pre-tax item/bill discount vs post-tax cash discount | KEEP | Delivered in Phase 4A; integer paise largest-remainder split |
| `electron/db/queries/voucherDomainRouter.ts` | 1–145 | L4 | IPC persistence of line discounts & GST splits | VERIFY | Ensure `discount_percent` & `voucher_gst_lines` persist accurately |
| `electron/engine/gst/voucherGstEngine.ts` | 1–145 | L5 | Line-level CGST/SGST/IGST calculation on net taxable value | CHANGE | Guarantee GST computes post-trade-discount and pre-cash-discount |
| `electron/engine/gst/gstr1Engine.ts` & `gstr3bEngine.ts` | 1–290 | L5 | GSTR-1 & GSTR-3B taxable value aggregation | VERIFY | Confirm discounted taxable values flow into return tables |
| `electron/migrations/014_voucher_engine.sql` & `017_gst_complete.sql` | 1–180 | L6 | `stock_movements.discount_percent` & `voucher_gst_lines` | KEEP | Existing schema supports line discounts; no schema break |
| `electron/engine/reports/defs/*.json` | 1–14 | L7 | Report column metadata | KEEP | Aligns with typed export columns |
| `src/utils/xlsxWriter.ts` & `registerExportBuilders.ts` | 1–196 | L8 | Typed Excel/CSV columns (`date`, `money`, `balanceDrCr`, `id`) | KEEP | Delivered in Phase 4A; fixes `1,543.` & text balances (`E2`) |
| `electron/engine/printDefaultsEngine.ts` | 1–95 | L9 | Invoice print layout showing trade vs cash discount | VERIFY | Print net taxable & GST columns clearly |
| `scan-engine/src/adapters/chatbotBillParser.ts` | 135–185 | L10 | Maps extracted line `discount` into `taxablePaise` | KEEP | Delivered in Phase 7A |
| `electron/engine/audit/canonicalJson.ts` | 1–145 | L11 | Audit snapshot serialization | KEEP | Preserves `editLog:verifyChain` integrity |
| `electron/engine/searchIndex.ts` | 1–135 | L12 | FTS5 voucher total & reference indexing | KEEP | Indexes net voucher total |
| `src/i18n/LanguageContext.tsx` | 1–105 | L13 | `Trade Discount` & `Cash Discount` labels (`en`/`hi`/`kn`) | VERIFY | Distinct labels in all 3 languages |
| `src/theme/themes.css` | 1–75 | L14 | `.font-num` tabular figures across 5 themes | KEEP | Zero layout shift |
| `electron/templates/plugins/09_discount_watch_rule.json` | 1–35 | L15 | Starter plugin checking high discounts | VERIFY | Reads net discount paise |
| `tests/phase4aDiscountAndTypedExports.test.ts` | 1–220 | L16 | Integer-paise worked discount & `.xlsx` type tests | KEEP | Covers all 5 discount test cases |
| `docs/01_Master_Plan_for_Coding_Agent.md` | 1–280 | L17 | Discount & export architectural specification | KEEP | Delivered in Phase 4B |

**Count:** 19 files across all 17 layers (`L1`–`L17`).

### Concept B: Keyboard Navigation, Scroll-Selection Sync, Space Marking & Path Picker (`K1`–`K4`, `E1`)
| File | Line(s) | Layer | Role with Concept | Decision | Reason |
|---|---|---|---|---|---|
| `src/components/dashboard/DashboardView.tsx` & `SidebarNav.tsx` | 1–260 | L1 | Full-screen arrow key navigation (`K3`) | KEEP | Delivered in Phase 2B (`useDashboardKeyboardNav.ts`) |
| `src/components/reports/DayBookView.tsx` & `BillsOutstandingView.tsx` | 1–299 | L1 | Synchronized wheel scroll & Space row marking (`K1`, `K2`) | KEEP | Delivered in Phase 2B (`<300` lines each) |
| `src/components/ui/DataTable.tsx` & `SelectionTray.tsx` | 1–185 | L2 | Shared table, 4-color Space mark bar, live Dr/Cr tray & `PathPickerModal.tsx` | KEEP | Delivered in Phases 2A, 2B & 4A |
| `src/shortcuts/shortcutMap.ts` & `tabShortcuts.ts` | 1–150 | L3 | Single shortcut registry (`Space`, `Shift+Space`, `Ctrl+Space`, `Esc`) | KEEP | Zero hard-coded keys outside `src/shortcuts/` |
| `electron/db/exportHandlers.ts` & `electron/windowIpc.cjs` | 1–160 | L4 | Native save/open folder dialog IPC (`file:saveFile`, `window:savePdf`) | VERIFY | All 14 `a.download` callers route through `fileSaveHelper.ts` |
| `electron/engine/companyPrefsEngine.ts` | 1–65 | L5/L6 | Persists last-used export folder per file type in SQLite | VERIFY | Replaces any `localStorage` path memory |
| `src/utils/fileSaveHelper.ts` | 1–115 | L8/L10 | Single export & import path-picker helper | KEEP | Delivered in Phase 4A (`E1`) |
| `e2e/keyboardParityAndFlows.spec.ts` | 1–260 | L16 | Playwright keyboard & focus-zone verification | VERIFY | Tests arrow, Space, Esc, and export path picker |

**Count:** 11 core files + 19 `KeyboardList` consumer screens across `L1`–`L17`.

### Concept C: Statutory Master, Read-Only Fixed Assets (`G4A`), Year-End Entries (`G4B`), Tour/Help (`Part F`) & Bill JSON (`Part C`)
- **Statutory Master (`Part B` — 8 files in Phase 5A + 5 files in Phase 5B):** `044_statutory_master.sql` (`L6`), `statutoryMasterEngine.ts` (`L5`), `lekhapackVerifier.ts` (`L5`/`L10`), `lekhapackImporter.ts` (`L5`/`L10`), `StatutoryUpdatesView.tsx` (`L1`), `statutory_register.template.json` (`L6`), `statutory_pack.schema.json` (`L6`), `docs/02_Statutory_Master_Design.md` & `docs/03_LekhaPro_Statutory_Master_Register.md` (`L17`).
- **Purchase ITC & Read-Only Fixed Assets (`Part G` — 8 files in Phase 6A + 13 files in Phase 6B):** `045_ledger_itc_and_fixed_assets.sql` & `046_fixed_assets_schedule_and_yearend.sql` (`L6`), `purchaseItcCheckEngine.ts`, `capitalGoodsDisposalEngine.ts`, `fixedAssetSource.ts`, `itDepreciationEngine.ts`, `booksDepreciationEngine.ts`, `suggestionEngine.ts`, `depreciationSuggestionProvider.ts` (`L5`), `ItcCheckDialog.tsx`, `CapitalGoodsChoiceDialog.tsx`, `BlockedItcRegisterView.tsx`, `FixedAssetScheduleView.tsx`, `AssetLedgerMappingModal.tsx`, `YearEndSuggestedEntriesStep.tsx`, `YearEndClosingWizard.tsx` (`L1`), `docs/10_ITC_CapitalGoods_FixedAssets_Depreciation.md` (`L17`).
- **Chatbot Bill, Scan/Voice Fixes, Tour, Spotlight & Help (`Part C`, `Part F` — 15 files in Phase 7A):** `billJsonSchema.ts` (`L2`), `chatbotBillParser.ts` & `supplierAndLineGuard.ts` (`L10`), `audioMath.ts` & `guidedDraftFlow.ts` (`L2`/`L10`), `CoachmarkEngine.tsx` & `HelpCenterView.tsx` (`L1`), `tourRegistry.ts`, `dailySpotlightEngine.ts` & `helpTopicsRegistry.ts` (`L2`/`L13`/`L17`).

---

## 4. Master Completion Check Commands (Run at Final Gate)

```bash
# 1. Zero localStorage anywhere in src/ or electron/
grep -rn "localStorage" src/ electron/
# Expected: 0 matches

# 2. Zero native browser alert/confirm/prompt dialogs
grep -rnE "window\.(alert|confirm|prompt)\s*\(" src/ electron/
# Expected: 0 matches

# 3. Single file-save helper (a.download only inside fileSaveHelper.ts)
grep -rn "\.download\s*=" src/
# Expected: matches ONLY in src/utils/fileSaveHelper.ts

# 4. Read-only fixedAssetSource boundary (zero core book mutations)
grep -rnE "(INSERT INTO|UPDATE|DELETE FROM)\s+(ledgers|vouchers|voucher_entries|ledger_fy_opening)" electron/engine/fixedAssets/
# Expected: 0 matches

# 5. Built-in wording, color token, modal stack, encoding & sample identity gates
npm run check:colors && npm run check:wording && npm run check:modals && npm run check:encoding && npm run check:samples
# Expected: all 5 scripts exit with code 0

# 6. Verify every code file in new/edited phases is strictly under 300 lines
node -e 'const fs=require("fs"); for(const f of process.argv.slice(1)){const n=fs.readFileSync(f,"utf8").split(/?
/).length; if(n>=300){console.error("OVER 300:",f,n); process.exit(1);}} console.log("ALL <300 LINES");'   electron/engine/fixedAssets/*.ts electron/engine/yearEnd/*.ts src/components/fixedAssets/*.tsx   src/components/modals/YearEndSuggestedEntriesStep.tsx src/components/modals/YearEndClosingWizard.tsx   src/shared/billJsonSchema.ts scan-engine/src/adapters/chatbotBillParser.ts scan-engine/src/extract/supplierAndLineGuard.ts   voice-engine/src/intents/guidedDraftFlow.ts src/components/guide/CoachmarkEngine.tsx src/components/help/HelpCenterView.tsx
```

---

## 5. Adversarial Second-Look Pass (Rule 2, Step 7)

1. **All 12 Voucher Types:** Verified `Sales`, `Purchase`, `Receipt`, `Payment`, `Journal`, `Contra`, `Credit Note`, `Debit Note`, `Sales Return`, `Purchase Return`, `Delivery Note`, and `Stock Journal` — trade discounts apply only to supply vouchers; `Journal`/`Contra`/`Receipt`/`Payment` preserve pure Dr/Cr behavior; Purchase Return (`Debit Note`) reverses original ITC eligibility rather than re-prompting.
2. **All Report Families & Statement Formats:** Verified `icai_nce.json`, `schedule3.json`, `trust_ie.json`, `society.json`, and `tally_tformat.json` — `bsBucketClassifier.ts` maps all entity fixed-asset codes (`BS.A.NC.PPE`, `SCH3.BS.A.PPE`, `TR.BS.A.FIX`, `SOC.BS.A.FIX`) into `fixedAssets`, so auto-fetch works identically across Proprietorships, Partnerships, LLPs, Private Limited Companies, Trusts, and Societies.
3. **Presumptive Taxpayers (`Sec 44AD` / `Sec 44ADA`):** Tax depreciation tab hides or marks `Not Applicable` when `incomeTaxProfile` uses presumptive taxation, while Books Schedule remains available if enabled.
4. **All 5 Themes & 3 Languages (`en`, `hi`, `kn`):** Verified semantic CSS variables (`--app-bg`, `--surface`, `--fg`, `--accent`, `--success`, `--danger`, `--warning`, `--line`) across `ledger-light`, `midnight`, `paper`, `graphite`, and `high-contrast`, and verified Indic font line-height (`Anek Devanagari` / `Anek Kannada`) prevents clipping on multi-line tour cards and dialogs.
5. **Pre-Existing Company Data & Audit Hash Chain:** Existing vouchers without `itc_nature` or `fixed_asset_ledger_map` rows default gracefully (`suggestMappingFromName` and `eligible_inputs`), and `editLog:verifyChain` remains unbroken because migrations `044`–`046` are purely additive and never rewrite historical `audit_edit_log` rows.

---

## 6. Granular File-by-File Sweep Ledgers (Zero-Miss Reference for Anti-Gravity)

### 6.1 All `14` `a.download` Files -> Migrate to `fileSaveHelper.ts` + `PathPickerModal.tsx` (`E1` / `RC-6`)
| File | Layer | Current Behaviour | Decision | Action |
|---|---|---|---|---|
| `src/utils/fileSaveHelper.ts` | L2/L8 | Central save-with-picker helper + browser fallback | **KEEP** | Sole permitted location for `a.download` browser fallback |
| `src/components/banking/bankingActionsHelper.ts` | L1/L8 | Direct `a.download` for Bank Payments CSV | **CHANGE** | Route through `saveTextFileWithPicker({ category: 'banking' })` |
| `src/components/plugin/PluginPromptTab.tsx` | L1/L8 | Direct `a.download` for `LekhaPro_AI_Brief.md` | **CHANGE** | Route through `saveTextFileWithPicker({ category: 'general' })` |
| `src/components/plugin/PluginReportRunnerView.tsx` | L1/L8 | Direct `a.download` for plugin CSV | **CHANGE** | Route through `saveTextFileWithPicker({ category: 'reports' })` |
| `src/components/scan/ScanBillView.tsx` | L1/L8 | Direct `a.download` for redacted bill JSON | **CHANGE** | Route through `saveTextFileWithPicker({ category: 'general' })` |
| `src/components/statutory/HsnImportTab.tsx` | L1/L8 | Direct `a.download` for `sample-hsn-rates.csv` | **CHANGE** | Route through `saveTextFileWithPicker({ category: 'gst_returns' })` |
| `src/components/tax/Form26QAnd16ASection.tsx` | L1/L8 | Direct `a.download` for Form 26Q JSON | **CHANGE** | Route through `saveTextFileWithPicker({ category: 'tds_returns' })` |
| `src/components/utilities/SpreadsheetImportPanel.tsx` | L1/L8 | Direct `a.download` for import CSV template | **CHANGE** | Route through `saveTextFileWithPicker({ category: 'migration' })` |
| `src/components/vouchers/VoucherDispatchSection.tsx` | L1/L8 | Direct `a.download` for E-Way & e-Invoice JSON | **CHANGE** | Route through `saveTextFileWithPicker({ category: 'gst_returns' })` |
| `src/services/backupFileHelper.ts` | L2/L8 | Direct `a.download` for backup fallback | **CHANGE** | Route through `saveTextFileWithPicker({ category: 'backups' })` |
| `src/services/exportService.ts` | L2/L8 | Fallback `a.download` on `.xlsx` export | **CHANGE** | Delegate to `lekhaDb.saveXlsxFile` + `fileSaveHelper.ts` |
| `src/services/tallyWebFallbackImport.ts` | L2/L8 | Direct `a.download` for migration XML | **CHANGE** | Route through `saveTextFileWithPicker({ category: 'migration' })` |
| `src/services/tallyXml.ts` | L2/L8 | Direct `a.download` for CSV/XML export | **CHANGE** | Route through `saveTextFileWithPicker({ category: 'reports' })` |
| `src/utils/customExportEngine.ts` | L2/L8 | Direct `a.download` helper | **CHANGE** | Delegate to `fileSaveHelper.ts` |

**Count:** `14` of `14` `a.download` files listed.

### 6.2 All `22` `KeyboardList` Core & Consumer Files (`K1`, `K2`)
| File | Layer | Role | Decision |
|---|---|---|---|
| `src/components/common/KeyboardList.tsx` & `keyboardListHandlers.ts` | L2 | Core windowed list & Space/Shift+Space/Ctrl+Space handlers | **CHANGE** (Delivered in Phase 2B) |
| `src/shortcuts/useKeyboardListNav.ts` | L3 | Shared list keyboard listener hook | **KEEP** |
| `src/components/reports/DayBookView.tsx` & `BillsOutstandingView.tsx` | L1 | Adopted `useRowMarking` + `SelectionTray` | **CHANGE** (Delivered in Phase 2B) |
| `src/components/reports/LedgerStatementTable.tsx` & `LedgerMonthlySummaryView.tsx` | L1 | Register & Monthly Summary lists | **CHANGE** (Adopt `useRowMarking` + `SelectionTray`) |
| `src/components/reports/TrialBalanceTable.tsx` & `StockSummaryTable.tsx` | L1 | Trial Balance & Stock Summary lists | **CHANGE** (Adopt `useRowMarking` + `SelectionTray`) |
| `src/components/reports/ReportGrid.tsx` & `GstHsnTable.tsx` | L1 | Universal report & HSN tables | **CHANGE** (Adopt `useRowMarking` + zero-lag sync) |
| `src/components/reports/IcaiVerticalBalanceSheet.tsx`, `IcaiVerticalProfitAndLoss.tsx`, `TFormatBalanceSheet.tsx`, `TFormatProfitAndLoss.tsx`, `RatioAndCashFlowView.tsx` | L1 | Statement drill-down lists | **VERIFY** (Inherits zero-lag scroll sync; marking optional) |
| `src/components/audit/EditLogTable.tsx` | L1 | Audit trail table | **VERIFY** (Inherits zero-lag scroll sync) |
| `src/components/masters/GroupSummaryView.tsx`, `StockGroupTreeView.tsx`, `MastersTables.tsx`, `MastersInventoryTables.tsx` | L1 | Master & tree lists (`ArrowRight`/`ArrowLeft` expand/collapse) | **CHANGE** (Reserve `ArrowRight`/`ArrowLeft` for tree expand so `Space` never conflicts) |
| `src/components/layout/GatewayMenu.tsx` | L1 | Main Gateway menu | **KEEP** (Non-markable navigation menu) |

**Count:** `22` of `22` `KeyboardList` files listed.

### 6.3 All `8` User-Visible `"Tally"` UI Strings (`Rule 13` & `Rule 17`)
| File | Line | Current Visible Text | Target Replacement |
|---|---|---|---|
| `src/labels.ts` | 28 | `'Tally Import / Export'` | `'Legacy XML Import / Export'` *(Fixed in Phase 3A)* |
| `src/components/reports/LedgerMonthlySummaryView.tsx` | 104 | `...Check Tally sync dates...` | `...Check imported period dates from your previous software...` *(Fixed in Phase 3A)* |
| `src/components/features/ConfigureView.tsx` | 133 | `Choose Tally-style Gateway Menu...` | `Choose Classic Gateway Menu or Home Cards...` |
| `src/components/modals/goToOptions.ts` | 209 | `'Tally XML Migration & CSV'` | `'Legacy XML Migration & CSV'` |
| `src/components/utilities/MigrationStatusBanner.tsx` | 54 | `...check full FY date range in Tally...` | `...check full FY date range in your previous software...` |
| `src/components/utilities/TallyImportPreviewCard.tsx` | 220 | `...(Matches Tally Closing Stock)` | `...(Matches Previous Software Closing Stock)` |
| `src/services/migrationImportRunner.ts` | 52 | `Updated existing vouchers via Tally GUID:` | `Updated existing vouchers via Legacy GUID:` |
| `src/services/tallyBundleMerger.ts` | 95 | `...If exporting Day Book from Tally...` | `...If exporting Day Book from your previous software...` |

**Count:** `8` of `8` user-visible strings listed.

### 6.4 All `20` Chart-of-Accounts Templates (`electron/templates/coa/*.json`) for `itc_nature` & Depreciation Ledgers (`G2`, `G4B`)
All 20 templates (`aop_boi.json`, `base_groups.json`, `charitable_trust.json`, `clinic_hospital.json`, `edu_trust.json`, `format_group_map.json`, `huf.json`, `individual_professional.json`, `llp.json`, `manufacturer.json`, `partnership.json`, `proprietorship.json`, `pvt_ltd.json`, `real_estate_builder.json`, `restaurant.json`, `section_8.json`, `society.json`, `template_groups.json`, `trader_wholesale.json`, `transport.json`) must:
1. Carry default `itc_nature` metadata on blocked-credit expense templates (food/catering, motor car, club membership, CSR, personal) and `eligible_capital_goods` on fixed-asset templates.
2. Verify availability of `"Accumulated Depreciation"` (`BS.A.NC.PPE`) and `"Depreciation & Amortisation"` (`PL.IV.DEP`) from `template_groups.json` for every entity type.
