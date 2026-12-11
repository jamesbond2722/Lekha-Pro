# LekhaPro — Complete Change Log & Direct Anti-Gravity Execution Guide (Final `.exe` Build)

> **How to Use This File:**
> 1. Give Anti-Gravity your base repo (`lekha-full-code-latest.zip`) AND **`LekhaPro_Complete_Master_Bundle_100Percent.zip`**.
> 2. Paste or attach **this exact `.md` file (`ANTIGRAVITY_EXECUTION_AND_EXE_BUILD_GUIDE.md`)**.
> 3. Anti-Gravity will apply every file from the Ultimate ZIP cleanly, wire the remaining parent-screen hooks, pass all verification checks, and generate the final installable Windows **`.exe`** (`release/LekhaPro Setup 1.0.0.exe`).

---

## PART 1: COMPLETE LOG OF ALL CHANGES INCLUDED IN `LekhaPro_Complete_Master_Bundle_100Percent.zip`

### Phase 1A & 1B — Safety Net, Plugin Fix, Crash Recovery & Golden Company
1. **Plugin `.cjs` Worker Fix (`scripts/build-electron.mjs`, `electron/engine/plugin/pluginRunner.ts`):** Builds `pluginRunnerWorker.cjs` instead of `.js` (fixing `require is not defined in ES module scope`), translates raw stack traces into plain English, and adds `probePluginHealth()`.
2. **App & Per-Tab Error Boundaries (`src/components/common/ErrorBoundary.tsx`, `ErrorFallback.tsx`, `src/main.tsx`, `electron/crashReporter.cjs`, `electron/main.cjs`):** Isolates crashes per tab with *Go Back*, *Copy Details*, and *Create Support File*.
3. **Unposted Voucher Crash Recovery (`electron/engine/vouchers/draftRecoveryEngine.ts`, `src/hooks/useDraftRecovery.ts`, `DraftRecoveryBanner.tsx`):** Auto-saves dirty vouchers in SQLite `app_settings` (never `localStorage`) without consuming voucher numbers or writing audit rows.
4. **Backup Safety Light & Safe Exit (`src/components/layout/BackupSafetyLight.tsx`, `WorkspaceFooter.tsx`, `ExitConfirmModal.tsx`):** Live Green/Amber/Red data safety indicator in the visible bottom `WorkspaceFooter` + **Back up now (B)** option on quit.
5. **Zero Native Browser Pop-ups (`src/components/vouchers/useVoucherForm.ts`, `useVoucherSaveFlow.ts`, `useVoucherTypeSwitch.ts`):** Replaced all `window.confirm` calls with themed `appConfirm` on `ModalShell`, plus added a **Duplicate Supplier Purchase Invoice** warning.
6. **Golden & Practice Company (`electron/engine/seed/goldenCompanySeed.ts`):** Deterministic balanced dataset using strictly fictional identities from `src/shared/sampleIdentity.ts`.

### Phase 2A & 2B — Premium Design System, Keyboard Focus-Zones, Zero-Lag Scroll & Space Marking
7. **Dense 5-Theme Design System (`src/theme/themes.css`, `tailwind.config.js`, `src/index.css`):** Accounting type scale (`11px`–`22px`), `.lp-num` tabular slashed-zero numbers, flat surfaces (no nested cards), Indic (`en`/`hi`/`kn`) line heights, and 4-colour Space-mark tokens across all 5 themes.
8. **Shared UI Primitives & SQLite Toast History (`src/components/ui/*`, `src/services/notificationStore.ts`):** `Button`, `Keycap`, `SegmentedControl`, `Toolbar`, `StatusChip`, `PopoverMenu`, `DataTable`, `EmptyState`, `Skeleton`, `ToastContainer`, `SelectionTray`, `PathPickerModal`, and `RowContextMenu`.
9. **Home 2D Arrow Navigation (`src/shortcuts/focusZoneRegistry.ts`, `useFocusZone.ts`, `useDashboardKeyboardNav.ts`, `GatewayLayout.tsx`, `SidebarNav.tsx`, `DashboardView.tsx`, and all 6 Dashboard widgets):** Full arrow-key navigation across Sidebar, Period Selector, Quick Actions, Summary Cards, and Activity Lists.
10. **Zero-Lag Wheel Scroll & Selection Sync (`src/hooks/useScrollSelectorSync.ts`, `KeyboardList.tsx`):** Removes `150ms` lockout and rAF lag so mouse wheel and highlighted row move in lockstep.
11. **Unified 4-Colour Space-to-Mark (`src/hooks/useRowMarking.ts`, `SelectionTray.tsx`, `DayBookView.tsx`, `BillsOutstandingView.tsx`, `LedgerStatementTable.tsx`):** `Space` marks and moves down, `Shift+Space` marks range, `Ctrl+Space` marks all, `Esc` clears marks, and the bottom Selection Tray shows live integer-paise Dr/Cr/Net totals with Export/Print/Copy.

### Phase 3A & 3B — Registers, Chronological Order, Read-Only Voucher View, Audit Trail & Tally-Style Extras
12. **Option A Chronological Default (`1st -> 31st`) & One-Click `Oldest ↑ / Newest ↓` Toggle (`src/shared/reportF12Config.ts`, `electron/engine/reports/dayBookReport.ts`, `DayBookView.tsx`, `LedgerStatementView.tsx`, `ReportToolbar.tsx`, `ReportF12Modal.tsx`):** Every ledger, Trial Balance/Month drill-down, Day Book, and Excel export defaults to ascending chronological order (`1st -> 31st`), Day Book auto-scrolls to the latest entry at the bottom on open, and a one-click `Oldest / Newest` toggle sits directly in the toolbar.
13. **Classic Dr/Cr Monthly Summary & Day Book Typed Totals (`LedgerMonthlySummaryView.tsx`, `voucherOrderingAndTotals.ts`, `DayBookView.tsx`):** Flat Dr/Cr register table for Monthly Summary, and separate Sales/Purchases/Receipts/Payments summary totals in Day Book instead of summing mixed types.
14. **Summary-First Read-Only Voucher Renderer & Audit Before/After View (`ReadOnlyVoucherView.tsx`, `VoucherView.tsx`, `EditLogDiffModal.tsx`, `printDefaultsEngine.ts`):** Opens saved vouchers safely in Summary mode first; reuses the exact Dr/Cr renderer for side-by-side Before/After Audit Trail comparisons with resolved ledger names and deduplicated settings logs.
15. **Movement Analysis, Saved Views, Safe Custom Columns & Plugin Studio (`movementAnalysisEngine.ts`, `defs/*.json`, `savedViewsEngine.ts`, `safeFormulaCatalog.ts`, `ReportAnalysisSidePanel.tsx`, `PluginsView.tsx`, `pluginFailureGuard.ts`):** Stock/Group/Ledger/Transfer analysis, SQLite Saved Views, zero-`eval` calculated columns, 4-tab Add-ons hub, and 3-failure auto-disable.

### Phase 4A & 4B — Discount & GST Precision, Sales 2nd-Item Keyboard Fix, Industry-Grade Excel & CA Multi-Sheet Pack
16. **Sales/Purchase Line-Item Keyboard Fixes (`SearchableSelect.tsx`, `VoucherStockRow.tsx`, `VoucherStockGrid.tsx`, `VoucherStockGridHeader.tsx`, `voucherNavHelpers.ts`, `VoucherFooter.tsx`, `SimpleEntryLineRow.tsx`, `VoucherSimpleEntryGrid.tsx`, `SmartDateInput.tsx`):**
    - Fixed stale `se.itemId` race condition where selecting an item on Row 2 with `Enter` immediately deleted Row 2 and jumped to Narration.
    - Aligned `VoucherStockGrid` ↔ `VoucherStockRow` props cleanly, restored `id="voucher-add-line-btn"`, defaulted `qty = 1` on first item pick, unified `Enter` & `Tab` on populated rows to add Row 2, fixed Narration `Backspace` to land on `Disc ₹`, added `Alt+R` repeat narration, wired `VoucherExportSection` & real Rule 46 turnover, added `Alt+Enter` multi-line support in Simple Payment/Receipt/Contra, and enabled instant `+`/`-` 1-day stepping in `SmartDateInput`.
17. **Per-Item, Bill-Level & Tax-Inclusive Discount Model (`tradeDiscountEngine.ts`, `TotalsStrip.tsx`, `taxInclusiveHelper.ts`, `voucherStockItemHelper.ts`, `VoucherStockGrid.tsx`):** Always-visible `Disc %` & `Disc ₹` (working in both Tax-Exclusive and Tax-Inclusive/MRP modes), pro-rata bill trade discounts reducing GST, and separate post-supply Cash Discounts leaving GST unchanged (with Section 15(3) CA note).
18. **Industry-Grade Colourful Excel Exports & 8-Sheet CA Audit Workbook (`xlsxStylesAndZip.ts`, `xlsxWriter.ts`, `registerExportBuilders.ts`, `customExportPrefs.ts`, `customExportEngine.ts`, `tallyXml.ts`, `auditorWorkbookBuilder.ts`, `auditorPackEngine.ts`, `PathPickerModal.tsx`, `fileSaveHelper.ts`, `exportHandlers.ts`):**
    - Detailed Day Book & Journal exports expand every voucher into stacked **`Dr` & `Cr` rows** with dedicated numeric Debit/Credit columns, GST breakup, and wrapped italic Narration.
    - Wrapped `DD-MMM-YYYY` dates with dynamic row heights, Deep Navy headers, zebra striping, plain-text voucher IDs (no `1,543.`), blank zeros, numeric `Dr`/`Cr` running balances, frozen panes, `<autoFilter>`, and strict UI filter fidelity.
    - CA Auditor Pack ZIP now includes a colourful **8-sheet Excel Audit Workbook** (`Cover_Summary`, `Trial_Balance`, `Balance_Sheet`, `Profit_and_Loss`, `DayBook_Detailed`, `GST_Summary`, `Bills_Outstanding`, `Audit_Edit_Log`) alongside machine-readable JSON/CSV files.
19. **Modular Add-On Core (`moduleManifest.ts`, `moduleRegistry.ts`, `ModuleSlotRenderer.tsx`).**

### Phase 5A & 5B — One-File Signed Statutory Master Update System
20. **Effective-Dated Statutory Master & Signed `.lekhapack` Engine (`044_statutory_master.sql`, `statutoryMasterEngine.ts`, `lekhapackVerifier.ts`, `lekhapackImporter.ts`, `StatutoryUpdatesView.tsx`, `statutory_register.template.json`, `statutory_pack.schema.json`):** Offline `node:crypto` Ed25519 signature + SHA-256 verification, Before/After preview, user-override conflict protection, auto-backup, one-click rollback, and data-vs-rule checks.

### Phase 6A & 6B — Purchase ITC Check, Capital Goods Choice, Read-Only Fixed Asset Schedule & Year-End One-Click Depreciation
21. **Purchase ITC Check & Capital Goods Choice (`045_ledger_itc_and_fixed_assets.sql`, `purchaseItcCheckEngine.ts`, `ItcCheckDialog.tsx`, `CapitalGoodsChoiceDialog.tsx`, `BlockedItcRegisterView.tsx`, `capitalGoodsDisposalEngine.ts`):** Silent eligible chip on regular purchases; single check dialog defaulting to *Expense the GST* for blocked Section 17(5) credit (+ *Ask my CA*); Capital Goods *Take ITC* vs *Capitalise GST* u/s 16(3) + Sec 18(6) disposal reversal.
22. **Separate Read-Only Fixed Asset Schedule & Year-End One-Click Posting (`046_fixed_assets_schedule_and_yearend.sql`, `fixedAssetSource.ts`, `itDepreciationEngine.ts`, `booksDepreciationEngine.ts`, `suggestionEngine.ts`, `depreciationSuggestionProvider.ts`, `FixedAssetScheduleView.tsx`, `AssetLedgerMappingModal.tsx`, `YearEndSuggestedEntriesStep.tsx`, `YearEndClosingWizard.tsx`):** Auto-fetches Balance Sheet fixed-asset ledgers read-only (`₹0.00` reconciliation check), computes Books (SLM/WDV) & Income-Tax (180-day block WDV + ITR filing layout) depreciation, and suggests year-end depreciation inside Year-End Closing for one-click atomic posting via `postVoucher`.

### Phase 7A–7F — AI Chatbot Bill Fallback, Voice/Scan Polish, Tour, 60 Daily Tips, Multilingual Help Center & Complete Specs
23. **AI Chatbot Bill JSON Fallback (`billJsonSchema.ts`, `chatbotBillParser.ts`, `docs/04_Bill_JSON_Schema_and_Chatbot_Prompt.md`), Scan `S1` Guards (`supplierAndLineGuard.ts`), & 2-Minute Guided Voice (`audioMath.ts`, `guidedDraftFlow.ts`).**
24. **Skippable 11-Step First-Run Tour (`CoachmarkEngine.tsx`, `tourRegistry.ts`), 60 Distinct Offline Daily Spotlight Tips (`dailySpotlightTips.ts`, `dailySpotlightEngine.ts`), Context-Aware `F1` Help Center in `en`/`hi`/`kn` (`HelpCenterView.tsx`, `helpTopicsCore.ts`, `helpTopicsHowToAndTroubleshoot.ts`, `helpTopicsRegistry.ts`, `glossary.ts` with 36 terms), & `F1` vs `Ctrl+/` Split (`ribbonShortcuts.ts`, `KeyboardManager.tsx`).**
25. **Complete Planning & Audit Suite (`docs/00` through `docs/13` + `tests/phase1b` through `tests/phase7f`).**

---

## PART 2: EXACT INSTRUCTIONS FOR ANTI-GRAVITY (EXECUTE TO BUILD FINAL `.exe`)

Paste or run the following execution sequence inside **Anti-Gravity**:

### Step 1 — Overlay Master Bundle & Clean Leftover Temp Folders
1. Extract **`LekhaPro_Complete_Master_Bundle_100Percent.zip`** directly over the root of the LekhaPro repository, preserving all folder paths (`src/`, `electron/`, `scan-engine/`, `voice-engine/`, `scripts/`, `docs/`, `tests/`).
2. Run `node scripts/cleanup-temp-folders.mjs` to remove `temp_test_e3_e4/`, `temp_test_readiness/`, and `test-results/`.
3. **Important Rule (Owner Approval):** Do **NOT** refactor or split existing unrelated `>300`-line files unless a compile error requires it. Keep existing logic intact.

### Step 2 — Final Backend IPC & Migration Hookup (All 25 UI/Logic Items Already Coded in This ZIP)
All 25 audit items (including `GatewayViewRouter` routes, `DraftRecoveryBanner`, `ItcCheckDialog`, `CapitalGoodsChoiceDialog`, `GuidanceOverlayHost`, `voucherTaxRecalculator` bill trade discounts, `%` charges in `InvoiceChargesSection`, `VoucherPartyCard` projected balance, all 12 `a.download` path-picker migrations, `TrialBalanceTable` & `StockSummaryTable` 4-colour Space marking, `RowContextMenu` on Day Book / Ledger / Bills Outstanding, and all 6 legacy UI wording cleanups) are **already coded directly inside this ZIP**.
Only verify these backend hooks before building:
1. **Migrations `044`–`046`:** Confirm `electron/db/migrationRunner.ts` executes `044_statutory_master.sql`, `045_ledger_itc_and_fixed_assets.sql`, and `046_fixed_assets_schedule_and_yearend.sql` and seeds `statutory_register.template.json`.
2. **Menu Shortcuts:** Add links for `Fixed Assets & Depreciation` (`fixedAssetsSchedule`), `Statutory Updates` (`statutoryUpdates`), and `Blocked & Expensed ITC` (`blockedItcRegister`) in `sidebarNavItems.ts` / `gatewayReportHotkeySpecs.ts` if desired alongside Go-To (`Alt+G`).
3. **Scan Chatbot & Guided Voice Tabs:** Expose the `parseAndValidateChatbotBill` button inside `ScanBillView.tsx` and wire `processGuidedVoiceTurn` into `VoiceAssistantView.tsx`.

### Step 3 — Run Verification Gates (Fix Any Type or Test Error Immediately)
Run these commands in order and verify every command exits with code `0`:
```powershell
npm run typecheck
npm test
npm run check:colors
npm run check:wording
npm run check:modals
npm run check:encoding
npm run check:samples
```
*(If `check:colors` flags any legacy colour budget change, verify all new files use semantic tokens only and run `node scripts/check-colors.mjs --update` only if the total count decreased.)*

### Step 4 — Build Production App & Windows Installable `.exe`
Run the production desktop build, NSIS Windows installer build, and packaged smoke test:
```powershell
npm run build
npm run dist
npm run smoke:packaged
```
- **Final Output Artifact:** Locate the installable Windows installer in **`release/LekhaPro Setup 1.0.0.exe`** (or `release/*.exe`).
- **Owner Final Testing:** Install the `.exe` on Windows and run through the 11-step click-by-click Owner Acceptance Test Script in `docs/00_Owner_Summary.md` (including adding 2+ items in Sales Voucher with `Enter`/`Tab`, checking `1st -> 31st` ordering + `Oldest/Newest` toggle, exporting Detailed Day Book Journal to Excel, and downloading the 8-sheet CA Audit Workbook).
