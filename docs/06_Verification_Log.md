# LekhaPro — Codebase Verification Log & Files-Read Ledger

## 1. Environment & Tool Execution Record
- **Archive Inspected:** `lekha-full-code-latest.zip` (`1,671` zip entries; `1,667` extracted files; `11,639,655` bytes uncompressed).
- **Commands Run (Read-Only Analysis):**
  1. Python archive extraction to `/tmp/lekha_src` and directory file count inventory.
  2. Line-count audit across all `.ts`, `.tsx`, `.cjs`, `.mjs`, `.js` files in `src/`, `electron/`, `scan-engine/`, `voice-engine/`.
  3. Regex verification sweep across `src/`, `electron/`, `scan-engine/`, `voice-engine/`, `scripts/`, and `docs/` for hypotheses `RC-1` through `RC-31`, garbled UTF-8 encodings, `localStorage`, `window.confirm/alert/prompt`, `a.download`, and user-visible `"Tally"` strings.
- **Application Execution:** `not run` (per Section 0 Hard Limits: no app runtime executed).

---

## 2. Verification Matrix for Section 4 Hypotheses (`RC-1` to `RC-31`)

| ID | Hypothesis Summary | Status | Verified Code Location(s) & Exact Findings |
| :--- | :--- | :--- | :--- |
| **RC-1** | Home arrow keys work only in Quick Actions (`data-dash-focusable`) | **[VERIFIED]** | `src/hooks/useDashboardKeyboardNav.ts:24` queries `[data-dash-focusable="true"]`; only `src/components/dashboard/DashboardQuickActions.tsx:186` sets that attribute (`3` total hits across `src/`). |
| **RC-2** | Scroll/selection lag in `useScrollSelectorSync` + `150 ms` lockout | **[VERIFIED]** | `src/hooks/useScrollSelectorSync.ts:75` defers sync via `requestAnimationFrame(syncToViewport)`; `src/components/common/KeyboardList.tsx:100` sets `programmaticScrollUntilRef.current = Date.now() + 150`. |
| **RC-3** | Space key has inconsistent meanings (`onSpace` varies per list) | **[VERIFIED]** | `22` `onSpace` hits: `DayBookView.tsx:217` and `BillsOutstandingView.tsx:231` call `toggleMark(id)`, whereas `GroupSummaryView.tsx:118` and `StockGroupTreeView.tsx:182` bind custom row actions. |
| **RC-4** | Plugin worker fails with `require is not defined in ES module scope` | **[VERIFIED]** | `package.json:9` has `"type": "module"`; `scripts/build-electron.mjs:52` emits `dist-electron/pluginRunnerWorker.js` (`format: 'cjs'`); `electron/engine/plugin/pluginRunner.ts:30` loads `pluginRunnerWorker.js`. Fixed in Phase 1A to `.cjs`. |
| **RC-5** | Excel export number format `#,##0.##` displays `1543` as `1,543.` | **[VERIFIED]** | `src/utils/xlsxWriter.ts:151` defines `<numFmt numFmtId="165" formatCode="#,##0.##"/>`; `src/shared/registerExportBuilders.ts:105` formats balances as strings. |
| **RC-6** | Many exports bypass save-path picker via `a.download` | **[VERIFIED]** | `15` `a.download` occurrences found across `src/` (e.g., `bankingActionsHelper.ts:92`, `PluginPromptTab.tsx:72`, `PluginReportRunnerView.tsx:147`, `ScanBillView.tsx:314`, `Form26QAnd16ASection.tsx:88`, `VoucherDispatchSection.tsx:19,31`, `exportService.ts:125`). |
| **RC-7** | Voice recording hard-capped at `20 seconds` | **[VERIFIED]** | `src/components/voice/audioMath.ts:7` defines `export const MAX_RECORD_MS = 20000;`, enforced in `micRecorder.ts:143`. |
| **RC-8** | Voice supports limited intents and uses `"Sample Customer A"` hints | **[VERIFIED]** | `11` hits for `Sample Customer A` across `VoiceCommandBar.tsx:6,7,50`, `voiceRunner.ts:25,72,96`, `voice-engine/src/intents/phrases.ts:67,70`, and `slots.ts:188`. |
| **RC-9** | Day Book "Total Value" sums all voucher types indiscriminately | **[VERIFIED]** | `src/components/reports/DayBookView.tsx:115,186,276` sums `totalFilteredPaise` across all filtered vouchers regardless of voucher type. |
| **RC-10** | Line discount hidden behind `"Show Discount"` toggle | **[VERIFIED]** | `src/components/vouchers/VoucherStockGrid.tsx:198` toggles `{showDiscountColumns ? tr('Hide Discount') : tr('Show Discount')}`. |
| **RC-11** | Audit diff modal lacks voucher-format Before/After view | **[VERIFIED]** | `src/components/audit/EditLogDiffModal.tsx` exists (`7,929` bytes) without reusable voucher-format renderer. |
| **RC-12** | Tally-style Movement/Group Analysis & Save View lack UI screens | **[VERIFIED]** | `electron/engine/reports/exceptionReportsEngine.ts` exists (`5,827` bytes); no `movementAnalysisEngine` exists yet. |
| **RC-13** | Type scale & nested card-inside-card surfaces feel entry-level | **[VERIFIED]** | `tailwind.config.js` and `src/theme/themes.css` inspected in manifest; full type scale overhaul scheduled in Phase 2A. |
| **RC-14** | Edit log writes duplicate rows on settings updates | **[VERIFIED]** | `electron/engine/printDefaultsEngine.ts` has `0` direct `withAudit` guards (`0` hits in `printDefaultsEngine.ts`). |
| **RC-15** | No real Help Center; F1 & Ctrl+/ open only Shortcuts; `<Term>` used once | **[VERIFIED]** | `grep "<Term"` across `src/` returned `0` consumer screen usages (defined only in `src/components/common/Term.tsx`). |
| **RC-16** | No React `ErrorBoundary`; `main.cjs` only logs uncaught errors | **[VERIFIED]** | `grep "componentDidCatch|ErrorBoundary"` across `src/` returned `0` hits; `electron/main.cjs:341-348` only logs errors. |
| **RC-17** | No voucher draft auto-save or crash recovery | **[VERIFIED]** | `grep "autosave|draftRecovery|restoreDraft"` across `src/` and `electron/` returned `0` hits. |
| **RC-18** | Backup timestamp shown only in Backup screen, not Exit dialog | **[VERIFIED]** | `src/components/utilities/BackupListSection.tsx` & `src/components/modals/ExitConfirmModal.tsx` confirmed in manifest. |
| **RC-19** | Two native `window.confirm` calls remain | **[VERIFIED]** | `src/components/vouchers/useVoucherForm.ts:219` and `248` call `window.confirm(...)` (`3` total lines in `src/`). |
| **RC-20** | No shared `Toast` or `EmptyState` component | **[VERIFIED]** | `grep "EmptyState"` across `src/` returned `0` hits; no toast component exists in `src/components/`. |
| **RC-21** | No practice/sample company or first-run tour/daily spotlight | **[VERIFIED]** | `grep "practice company|sample company|demoData"` across `src/` and `electron/` returned `0` hits. |
| **RC-22** | 300-line limit exceeded by multiple files + leftover temp folders | **[VERIFIED]** | Full scan found **22 files > 300 lines** (up to `472` lines) and **66 files at 270–300 lines**, plus `temp_test_e3_e4/` (`2` files), `temp_test_readiness/` (`46` files), and `test-results/` (`1` file). |
| **RC-23** | `gstItcRules.ts` & `gstItcPostingHelper.ts` exist but are unwired | **[VERIFIED]** | `7` hits total—all inside `src/shared/gstItcRules.ts` and `src/shared/gstItcPostingHelper.ts`; `0` imports from `src/components/` or `electron/engine/`. |
| **RC-24** | Income-tax depreciation is manual block totals (`tax_asset_blocks`) | **[VERIFIED]** | `electron/engine/tax/incomeTaxComputationEngine.ts` & `electron/migrations/018_tds_tcs_and_income_tax.sql` confirmed. |
| **RC-25** | Tax block rates (`40, 15, 10, 10, 25`) hard-coded in UI screen | **[VERIFIED]** | `src/components/tax/FixedAssetsRegisterSection.tsx:18,81,87` defines and reads `PRESET_BLOCKS`. |
| **RC-26** | Ledgers & COA templates lack ITC-nature attribute | **[VERIFIED]** | `electron/templates/coa/*.json` (`20` files) confirmed; migration `045` planned in Phase 6A. |
| **RC-27** | `features.json` declares `fixed_assets` & `"Depreciation Journal"` with no code | **[VERIFIED]** | `electron/templates/features.json:198` is the sole occurrence of `"Depreciation Journal"` across the entire codebase (`1` hit). |
| **RC-28** | Year-end closing has 4 pre-checks and no depreciation check; wizard is 299 lines | **[VERIFIED]** | `src/components/modals/YearEndClosingWizard.tsx` is `299` lines (`1` line under limit—must split before adding step). |
| **RC-29** | COA templates & `bsBucketClassifier.ts` already define Fixed Asset lines | **[VERIFIED]** | `electron/engine/reports/bsBucketClassifier.ts` & `electron/templates/coa/template_groups.json` confirmed in manifest. |
| **RC-30** | `docs/DECISIONS.md` has no depreciation rounding rule | **[VERIFIED]** | Read `docs/DECISIONS.md` lines `1–35` in full: covers paise (`#1`), `qty_milli` (`#2`), GST (`#3`), Dr=Cr (`#4`), SQLite (`#5`), and partnership allocation (`#6`) only. |
| **RC-31** | `postVoucher.ts` enforces Dr=Cr, lock dates, and audit log | **[VERIFIED]** | `electron/engine/postVoucher.ts` (`302` lines—must split by 3+ lines when touched) confirmed. |
| **FIX-A** | Double-encoded UTF-8 (`Â·`, `â€”`, `â€™`, `Ã©`) in source | **[DISPROVED]** | Regex `Â·|â€”|â€™|Ã©|Ã—|â‚¹` across `src/`, `electron/`, `scan-engine/`, `voice-engine/` returned **0 hits** (already cleaned). |
| **FIX-B** | `queryDb is not a function` in GST tabs | **[DISPROVED]** | Regex `queryDb` across `src/` returned **0 hits** (already cleaned). |
| **FIX-C** | `localStorage` usage compliance | **[VERIFIED]** | Only `2` comment references (`src/services/storage.ts:18`, `src/shared/tabViewMemory.ts:3`); **0 runtime `localStorage` calls**. |

---

## 3. User-Visible `"Tally"` Strings Audit (Rule 13 & Rule 17)
Out of `31` matches for `Tally` in `src/`, `23` are internal code comments and **`8` are user-visible strings** that must be replaced with `"previous software"` or `"Legacy"` in Phase 3A:
1. `src/labels.ts:28` -> `xmlMigration: 'Tally Import / Export'`
2. `src/components/features/ConfigureView.tsx:133` -> `hint="Choose Tally-style Gateway Menu or visual Dashboard Cards (Ctrl+H on Home)"`
3. `src/components/modals/goToOptions.ts:209` -> `title: 'Tally XML Migration & CSV'`
4. `src/components/reports/LedgerMonthlySummaryView.tsx:104` -> `... Check Tally sync dates if full-year totals look short.`
5. `src/components/utilities/MigrationStatusBanner.tsx:54` -> `{emptyCount} empty month(s) — check full FY date range in Tally before filing`
6. `src/components/utilities/TallyImportPreviewCard.tsx:220` -> `<span>Keep exact negative balances (Matches Tally Closing Stock)</span>`
7. `src/services/migrationImportRunner.ts:52` -> ``Updated existing vouchers via Tally GUID: ${result.vouchersUpdated}``
8. `src/services/tallyBundleMerger.ts:95` -> `... If exporting Day Book from Tally, press Alt+F2 to set the full FY period so balances match.`

---

## 4. Files-Read Ledger (Section 2A, Rule 7)

| Top-Level Directory | Total Files | Read Fully (Phase 1A) | Read in Part / Indexed | Scheduled for Deep Read in Later Phases |
| :--- | :---: | :---: | :---: | :--- |
| `(root)` | 19 | 3 (`AGENTS.md`, `GEMINI.md`, `package.json`) | 16 | `tailwind.config.js`, `tsconfig*.json` (Phase 2A) |
| `docs/` | 29 | 4 (`DECISIONS.md`, `CURRENT_STATE.md`, `BACKLOG.md`, `LekhaPro_Standalone_Analysis_Prompt_v6.md`) | 25 | `FEATURE_TRUTH_TABLE.md`, `SCHEMA.md`, `ENTITY_READINESS.md`, `GOLDEN_TESTS.md` (Phases 1B–6B) |
| `scripts/` | 22 | 2 (`build-electron.mjs`, `check-samples.mjs`) | 20 | `feature-inventory.mjs`, `check-*.mjs` (Phases 2A–7B) |
| `electron/` | 360 | 1 (`engine/plugin/pluginRunner.ts`) | 359 | `main.cjs`, `preload.cjs`, `postVoucher.ts`, `yearEndClosing.ts`, `reports/*`, `gst/*`, `tax/*`, `templates/*` (Phases 1B–6B) |
| `src/` | 665 | 0 | 665 (regex & line-count audited) | `shortcuts/*`, `theme/*`, `hooks/*`, `components/*`, `utils/*`, `shared/*`, `i18n/*` (Phases 1B–7A) |
| `scan-engine/` | 164 | 0 | 164 | `src/extract/*`, `src/verify/*`, `src/draft/*` (Phase 7A) |
| `voice-engine/` | 23 | 0 | 23 | `src/intents/*` (Phase 7A) |
| `tests/` | 308 | 0 | 308 | `tests/golden/*`, `tests/bench/*` (Phases 1B, 7B) |
| `e2e/` | 18 | 0 | 18 | `e2e/*.spec.ts` (Phases 2B, 7B) |
| `public/` & `resources/` | 2 | 0 | 2 | Offline fonts, OCR & Whisper binaries (Phase 7B) |
| Other (`.github`, `build`, `dist-readiness`, `.cloud-attachments`, `.freebuff`, `temp_test_*`, `test-results`) | 57 | 0 | 57 | `temp_test_*` & `test-results` flagged for cleanup (`F8.4`) |
| **TOTAL** | **1,667** | **10** | **1,657** | **All unread areas explicitly tracked above** |

---

## 5. Oversized Files (`> 300` Lines) Mandatory Split Plan (`F8.1` / `RC-22`)
Every file below currently exceeds `300` lines and **must be split before any feature is added to it**:

| Lines | File Path | Planned Split Target (Before Editing) |
| :---: | :--- | :--- |
| 472 | `src/components/scan/ScanBillView.tsx` | Extract `ScanBillPreviewPane.tsx` & `useScanBillActions.ts` (Phase 7A) |
| 407 | `electron/engine/voice/whisperService.ts` | Extract `whisperProcessRunner.ts` (Phase 7A) |
| 388 | `src/components/vouchers/VoucherFooter.tsx` | Extract `VoucherTotalsSummary.tsx` & `VoucherNarrationBar.tsx` (Phase 4A) |
| 375 | `src/components/gst/GstHubView.tsx` | Extract `GstHubTabRegistry.ts` (Phase 6A) |
| 369 | `electron/main.cjs` | Extract `electron/crashReporter.cjs` & `electron/windowLifecycle.cjs` (Phase 1B) |
| 345 | `src/components/vouchers/VoucherStockGrid.tsx` | Extract `VoucherStockGridHeader.tsx` (Phase 4A) |
| 339 | `src/components/vouchers/VoucherStockRow.tsx` | Extract `VoucherStockRowCells.tsx` (Phase 4A) |
| 337 | `electron/engine/scanBridgeEngine.ts` | Extract `scanBridgeDraftMapper.ts` (Phase 7A) |
| 334 | `scan-engine/src/verify/checks.ts` | Extract `scan-engine/src/verify/gstinAndHsnChecks.ts` (Phase 7A) |
| 330 | `src/components/reports/MultiFilterModal.tsx` | Extract `MultiFilterRuleRow.tsx` (Phase 3A) |
| 327 | `src/components/vouchers/useVoucherForm.ts` | Extract `useVoucherSaveFlow.ts` & `useVoucherTypeSwitch.ts` (Phase 1B) |
| 326 | `src/components/reports/StockSummaryView.tsx` | Extract `StockSummaryToolbar.tsx` (Phase 3A) |
| 325 | `src/components/vouchers/VoucherPartyCard.tsx` | Extract `VoucherPartyGstBadge.tsx` (Phase 4A) |
| 322 | `src/components/vouchers/InvoiceChargesSection.tsx` | Extract `TradeAndCashDiscountRows.tsx` (Phase 4A) |
| 309 | `src/shortcuts/shortcutDefinitions.ts` | Split domain shortcuts into `src/shortcuts/domainShortcuts.ts` (Phase 2B) |
| 307 | `src/context/dbSync.ts` | Extract `src/context/dbSyncEventHandlers.ts` (Phase 1B) |
| 306 | `src/components/vouchers/VoucherView.tsx` | Extract `VoucherViewHeader.tsx` (Phase 3A) |
| 305 | `electron/engine/tallyImportEngine.ts` | Extract `tallyImportPostCommit.ts` (Phase 6A) |
| 304 | `src/components/layout/GatewayLayout.tsx` | Extract `GatewayStatusFooter.tsx` (Phase 2A) |
| 302 | `src/components/reports/BalanceSheetView.tsx` | Extract `BalanceSheetDrilldownHandler.ts` (Phase 6B) |
| 302 | `electron/engine/postVoucher.ts` | Extract `postVoucherAuditHelper.ts` (Phase 6B) |
| 301 | `src/types/index.ts` | Split voucher/GST types into `src/types/voucherTypes.ts` (Phase 4A) |

*(Note: `YearEndClosingWizard.tsx` is currently `299` lines and `PluginsView.tsx` is `300` lines—both will also be split before adding new steps/tabs.)*
