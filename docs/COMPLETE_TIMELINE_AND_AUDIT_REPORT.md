# LekhaPro — Complete Phase-by-Phase Architecture, Exact Changes Log & Independent AI Review Brief

**Generated:** 07 December 2026 | **Product:** LekhaPro (`v1.0.0`) — Offline Windows Desktop Accounting, Inventory, GST, TDS & Income Tax Software  
**Tech Stack:** `Electron 37.10.3` + `React 18` + `TypeScript` + `Tailwind CSS` + `SQLite (better-sqlite3)` (`92` tables, schema v33, migrations `001`–`033`)  
**Installer Built:** `release/LekhaPro Setup 1.0.0.exe` (`103.6 MB`, updated `07-12-2026 21:36`) | **Source Bundle:** `LekhaPro-Review-Source.zip`  
**Verified Status:** `npm run check` (`0` TS/ESLint errors, **200/200 test files / 860/860 tests passed**), `npm run build` OK, `npm run smoke` (**SMOKE OK**), `npm run test:e2e` (**3/3 Playwright desktop E2E passed**).

---

## 1. What We Are Building & Core User-Friendly Principles

- **Target User:** Indian small/medium business owners & accountants who want **Tally-speed keyboard workflows** without developer jargon, cloud fees, or lock-in.
- **Architectural & Accounting Rules (`AGENTS.md`):**
  1. **Zero Float Money/Stock:** Money in integer **paise** (`100 paise = ₹1`); quantities in integer **thousandths (`qty_milli`)**; formatted only via `src/utils/formatters.ts`.
  2. **Atomic Double-Entry:** Every voucher checks `Total Debit == Total Credit` in code AND inside one SQLite transaction (`electron/engine/postVoucher.ts`).
  3. **Non-Destructive Auditability:** Posted vouchers cannot be deleted (void/cancel + `audit_log` + SHA-256 hash-chained `edit_log`).
  4. **Zero `localStorage` Business Data:** Every company is a standalone `.lekha` SQLite file (`app.db` stores login profiles & UI settings).
  5. **Centralized Keyboard Map:** All shortcuts live in `src/shortcuts/shortcutMap.ts`; every report, voucher & master opens in a tab (pinned Home tab).
  6. **13 Indian Entity Types:** Configured declaratively via `electron/templates/entity_registry.json` with **ICAI Vertical** & **Tally T-Format** views sharing identical totals.

---

## 2. Complete Chronological Timeline — Every Phase, What Changed & Exact Files/Mechanisms

### Stage A — Core SQLite Engine, Statutory Modules & Initial v1.0 Packaging
| Phase / Task | What Was Built | How & Where It Was Changed (Exact Files & Mechanism) |
| :--- | :--- | :--- |
| **Tasks 6.4–6.13** | Edit log hash chain, FYs, lock dates, series, bps rates, indexes, worker, FTS5 search | Added SQLite migrations `005`–`011`, SHA-256 chain in `electron/engine/audit/`, `electron/engine/fyHelper.ts`, `lockDates.ts`, `voucherSeries.ts`, DB worker (`electron/workers/dbWorker.ts`), paginated queries & FTS5 search. |
| **v1.0 Phase 7** | Entity registry, statement formats, `NewCompanyWizard`, `F11` Features | Added `electron/migrations/020_entity_types.sql`, `electron/templates/entity_registry.json`, `NewCompanyWizard`, `FeaturesView.tsx`, and curated Charts of Accounts per entity. |
| **v1.0 Phase 8** | Universal Report, Search, Filter & Export framework | Added `electron/migrations/013_report_framework.sql`, `reportExecutionEngine.ts`, `reportScheduler.ts`, `UniversalReportHeader.tsx`, and `reportExportBuilders.ts`. |
| **v1.0 Phase 9** | Voucher engine, behaviour matrix, document flow & cost centres | Added `electron/migrations/014_voucher_engine.sql`, `postVoucher.ts`, `voucherMatrix.ts`, `voucherInserters.ts`, `billTrackingEngine.ts`, `costCentreEngine.ts`, and `voucherChargesEngine.ts`. |
| **v1.0 Phase 10** | Banking, Cash Controls, Cheque Register, PDCs & BRS auto-match | Added `electron/migrations/015_banking_and_cash.sql`, `electron/engine/banking/pdcEngine.ts` + BRS engine, and `src/components/banking/` (`ChequeBounceAndAdviceModals.tsx`). |
| **v1.0 Phase 11** | Advanced Inventory: Godowns, Batches, Serials, BOM & Valuation | Added `electron/migrations/004` & `016_inventory_advanced.sql`, `electron/engine/inventory/` (`batchEngine.ts`, `serialEngine.ts`, `inventoryReportsEngine.ts`), and `src/components/inventory/`. |
| **v1.0 Phase 12** | Complete GST: GSTR-1, GSTR-3B, GSTR-2B Recon, E-Way & E-Invoice | Added `electron/migrations/017_gst_complete.sql`, `electron/engine/gst/` (`gstr1Engine.ts`, `gstr3bEngine.ts`, `gstr2bEngine.ts`, `ewayAndEinvoiceEngine.ts`), and `src/components/gst/`. |
| **v1.0 Phase 13** | TDS/TCS, Challan 281, Form 26Q/16A, Income Tax & Depreciation | Added `electron/migrations/018_tds_tcs_and_income_tax.sql`, `electron/engine/tax/` (`tdsCalculationEngine.ts`, `tdsChallanAndReturnsEngine.ts`), and `src/components/tax/` (`TaxCenterView.tsx`). |
| **v1.0 Phase 14** | Compressed `.lekhabak` Backup & Restore + Auto-Backup | Added `electron/engine/backup/zipHelper.ts`, `backupEngine.ts`, `electron/db/backupHandlers.ts`, and Backup/Restore UI. |
| **v1.0 Phase 15** | 15 Golden Accountant Tests, crash safety & Windows NSIS installer | Added multi-voucher golden accounting tests (`tests/phase15TaxComplianceAndEway.test.ts` etc.), Electron pack scripts (`scripts/build-electron.mjs`, `electron-builder`). |

### Stage B — Quality Gate, Honest Data, Declutter & Plain-English Shell (`Phases A–E, U1–U9`)
| Phase | What Was Built | How & Where It Was Changed (Exact Files & Mechanism) |
| :--- | :--- | :--- |
| **Phases A & B** | Packaged SQLite fix, scope gating, E2E & CI check gate | Pinned `electronVersion: "37.10.3"` in `package.json`, created `scripts/smoke.mjs`, `src/config/releaseScope.ts` (`VIEW_SCOPE`), `e2e/` Playwright harness, and `npm run check`. |
| **Phases C, D & E** | Input typing guard, purge fake data, live BS/P&L & account filter | Built `src/shortcuts/typingGuard.ts` inside `useShortcut`, stripped fake GSTIN/FY from Dashboard, wired `pnlReport.ts`, `balanceSheetReport.ts`, period carry-forward in `trialBalanceReport.ts`, and filtered ledger pickers. |
| **Phases U1–U9** | 5 Themes, Glossary, Lean COA, `scrypt` Auth, Slim Shell | Added `src/theme/` (5 contrast-tested themes, `check-colors.mjs`), `src/content/glossary.ts` (`check-wording.mjs`), lean COA templates, `authService.ts` (`scrypt`), `LedgerPicker.tsx`, slim `TopBar.tsx`, `ToolsMenu.tsx`, `functionStripItems.ts`. |

### Stage C — All 35 Feature, Parity, Audit & Fix Phases (`Phase 1` through `Phase 35`)
| Phase | What Was Delivered | How & Where It Was Changed (Exact Files & Mechanism) |
| :--- | :--- | :--- |
| **Phase 1** | Decluttered sidebar/settings/footer & universal report keyboard nav | Auto-collapsed `SidebarNav.tsx` outside Home, unified `SettingsHubView.tsx`, enforced `KeyboardList.tsx` (`Arrows`/`Enter`/`Esc`) across `TrialBalanceView`, `StockSummaryView`, `GstSummaryView`, `RatioAndCashFlowView`, `BalanceSheetView`, `ProfitAndLossView`. |
| **Phase 2** | Unified vouchers, expandable TB tree, 6 costing methods & rollover | Built `trialBalanceGrouping.ts` multi-level tree, debit-first Journal & `Dr/Cr` key flip, `029_cogs_valuation.sql` + `030_inventory_costing_and_controls.sql` (FIFO/LIFO/WAvg/Std/Last), Year 2+ rollover, Cheque bounce, `F11`/`F12` backup paths. |
| **Phase 3** | Tally Live Sync parity, TB Difference Detective & compliance | Added expandable ICAI/T-Format headings (`icaiHierarchyFlatten.ts`), `tallyOpeningSyncHelper.ts` godown openings + bill allocations + empty-FY auto-align, `trialBalanceDiagnostics.ts` + `TrialBalanceDiffModal.tsx`, and print templates. |
| **Phase 4** | Calm reports, Running/Split FY books, flexible groups & RBAC isolation | Built `BillsOutstandingView.tsx` + `TaxCenterView.tsx`, flexible parent re-parenting (`032_group_tally_fields.sql`), Running vs Split `.lekha` files (`splitCompanyEngine.ts`), `tabViewMemory.ts`, WAL cleanup & FY date clamping. |
| **Phase 5** | Resilient Live Port 9000 sync, XML cleaning & tab state memory | Hardened `liveTallyConnector.ts` + `liveTallyTransport.ts`, multi-file `tallyBundleMerger.ts`, godown opening hydration, `useTabScrollMemory.ts` & `useEscapeUnwind` inside `useTabState.ts`. |
| **Phase 6** | 13 entity readiness, Excel/CSV importer & viewport shortcuts | Verified all 13 entities (`tests/phase6FinalReadiness.test.ts`), added Excel/CSV mapper (`SpreadsheetImportPanel.tsx`, `xlsxReader.ts`), `Space` row mark & `Alt+G` (`goToEntityOptions.ts`). |
| **Phase 7** | E2E specs, multi-page print, Indian paise Excel export & XML mismatch | Added Playwright E2E specs (`e2e/`), `TallyCompanyMismatchBanner.tsx`, unmapped account modal (`UnmappedAccountsModal.tsx`), and grid delete cursor restore. |
| **Phase 8** | TopBar/scrollbars polish & compiled DB worker performance | Fixed `TopBar.tsx` z-index stacking & scroll containers, tuned `dbWorker.ts` offloading & benchmarked high-volume SQLite performance (`tests/phase8ScaleAndTypecheck.test.ts`). |
| **Phase 9** | `F12`/modals keyboard nav, Tally date shorthands & `Ctrl+N` Calculator | Added keyboard traps/navigation to modals & `F12`, `src/shared/dateParser.ts` (`A23`/`M24`/`+1`), and `calculatorEngine.ts` + `CalculatorBar.tsx`. |
| **Phase 10** | Universal `Backspace` step-back, pinned save bar & report Multi-Filter | Added `Backspace` field step-back across voucher inputs, pinned `VoucherFooter.tsx` save bar, and `reportMultiFilter.ts` + `MultiFilterModal.tsx`. |
| **Phase 11** | `Alt+C` inline masters, mode switch, `Cur Bal` & repeat narration | Added persistent `+ Create (Alt+C)` in `SearchableSelect.tsx`, `Item`/`Accounting`/`Dr-Cr` switch, live `Cur Bal` badge in `VoucherPartyCard.tsx`, Repeat Prev Narration & post-save Prompt. |
| **Phase 12** | List of Masters, COA tree, bill refs, charges, round-off & cost centres | Built `MastersTables.tsx`, `groupSummaryRows.ts`, `BillAllocationModal.tsx`, `InvoiceChargesSection.tsx`, round-off helper & cost-centre allocation persistence. |
| **Phase 13** | Godown/Batch voucher upgrades, Stock Journal & sticky registers | Added godown stock filter, batch/expiry picker on `VoucherStockRow.tsx`, `StockJournalGrid.tsx`, Challan links & `useHiddenRegisterRows.ts` (`Alt+U` restore). |
| **Phase 14** | Banking/BRS engine, PDCs & stacked modal keyboard isolation | Built BRS CSV matching, PDC auto-register (`pdcEngine.ts`), Cheque regularization, and `isListFocusedOverlay` + `[data-modal-root="true"]` modal isolation in `keyboardListHandlers.ts`. |
| **Phase 15** | Master chooser `Esc`/`Enter`, dispatch fields, E-Way JSON & calendar | Added `Migration 021` (`transporter_id`, `vehicle_number`, `distance_km`, `eway_bill_no`), `VoucherDispatchSection.tsx`, `ewayAndEinvoiceEngine.ts`, and `ComplianceCalendarView.tsx`. |
| **Phase 16** | Gateway single-source hotkeys & `V`-after-open parity | Unified `gatewayReportHotkeySpecs.ts` & `gatewayReportItems.ts` with `shortcutMap.ts` and verified immediate `V` voucher entry after opening any company. |
| **Phase 17** | IT Act 1961 ↔ 2025 mapping & focused list cursor clamping | Added `Migration 022` seeding dual section map (`incomeTaxActMap.ts`), Tax Center section finder UI, single Gateway cursor & non-wrapping cursor bounds. |
| **Phase 18** | Safety controls, Budgets engine & `Alt+G` Backspace step-back | Added `voucherControlChecks.ts` (negative cash/stock & credit limit modal override), Budgets engine (`18ControlsAndBudgets`), and `Alt+G` arrow/`Backspace` nav. |
| **Phase 19** | Orders, Price Levels & Manufacturing BOM | Added Sales/Purchase Order conversion (`linkVouchers`), customer Price Levels, and BOM manufacturing tab (`AdvancedInventoryView`). |
| **Phase 20** | Preserve imported GST/Sales on Display & School/Trust DCB (`80G`) | Added `voucherImportedTaxHelper.ts` (`extractImportedTaxSummary`, `detectRevenueLedgerId`), `ImportedTaxBreakdownBanner.tsx`, Read-Only Display mode + `Ctrl+E` Alter; `Migration 023` + `TrustSchoolView.tsx`. |
| **Phase 21** | Tally consolidation, Forex multi-currency & Sec 32/33 Fixed Assets | Added `tallyVoucherConsolidator.ts`, monthly coverage strip in `TallyImportPreviewCard.tsx`, `Migration 024` (forex currency/rates), and IT Act block depreciation register. |
| **Phase 22** | Secure login profiles, real GSTR-1/3B fallback & zero-clip consolidation | Added `listLoginProfiles`, real settings GSTIN/header fallback in `gstr1Engine.ts`/`gstr3bEngine.ts`, consolidated `LedgerStatementView.tsx` & `useHiddenRegisterRows`. |
| **Phase 23** | Monthly Activity Chart, Live Dashboard, `F12` & Multi-Filter | Added `LedgerMonthlySummaryView.tsx` column chart, `dashboardUtils.ts` live closing Cash/Bank balances, `ledgerStatementEngine.ts`, and `reportF12Config.ts`. |
| **Phase 24** | Ratio Analysis, Cash Flow, Invoice HSN Summary & voucher ergonomics | Added `ratioAndCashFlowEngine.ts` + `RatioAndCashFlowView.tsx`, `InvoiceHsnSummary.tsx`, and streamlined keyboard focus flow across Sales/Purchase vouchers. |
| **Phase 25** | Single-click company open, per-company RBAC, split dates & A4 Tax Invoice | Enabled single-click open in `StartCompanyList.tsx`/`CompanyModalList.tsx`, scoped `authorizeSessionCompany`, fixed FY split dates, and enhanced `TaxInvoicePrint.tsx`. |
| **Phase 26** | Industry polish, QR invoices, GSTR-2B parser & pre-save checks | Added QR invoice support, `src/utils/gstr2bParser.ts`, and voucher pre-check polish (`tests/phase26IndustryPolishAndFixes.test.tsx`). |
| **Phase 27** | Universal settings keyboard engine & isolated Home layout | Unified `SettingsHubView.tsx` (`SettingsTaxGstPanel.tsx`) keyboard navigation and isolated Home dashboard (`DashboardView.tsx`). |
| **Phase 28** | Tally-simple Payment/Receipt/Contra & calm 6-Col Item Invoice | Defaulted Item Invoice to clean 6 columns (`VoucherStockGrid.tsx` toggle) and simplified Payment/Receipt/Contra entry layout. |
| **Phase 29** | Adaptive invoice output, `F12` live customize & Save PDF | Built `invoiceOutputConfig.ts` (`TaxInvoicePrint.tsx` column/bank/declaration toggles) and `PrintConfigPanel.tsx` live PDF preview. |
| **Phase 30** | Custom Export Studio (`Alt+E` columns, presets & formats) | Built `CustomExportModal.tsx` with selectable columns, saved presets, and CSV/Excel/JSON export formatting. |
| **Phase 31** | Whole-app keyboard polish & desktop setup build | Unified Escape/Tab/Focus restoration across all hubs, modals & reports + built `release/LekhaPro Setup 1.0.0.exe`. |
| **Phase 32** | Read-Only header lock, `Net Total` vs `Dr/Cr`, `6-Col` label & Alter GST | Locked `VoucherHeader.tsx`/`VoucherTypeBar.tsx`/`VoucherHeaderMetaRow.tsx` + guarded `useVoucherDraft.ts`; updated `VoucherFooter.tsx` (`Bill Net` + net Words); fixed `VoucherStockGrid.tsx` label & `VoucherPartyCard.tsx` height; preserved GST slab on Alter (`useVoucherForm.ts`); fixed manual `voucherNumber` & `voucher_entry_costcentres` cleanup (`postVoucher.ts`, `voucherInserters.ts`). |
| **Phase 33** | GST return tax attribution, mismatch repair & Credit/Debit Note parity | Created `voucherGstAttribution.ts` (proportional slab attribution on post & read); updated `postVoucher.ts`, `gstr1ExportHelper.ts`, `gstr3bEngine.ts`, `gstSummaryReport.ts`; added `GST_LINES_TAX_MISMATCH` + **`Fix Tax Classification Mismatches`** (`gstHealthCheckEngine.ts`, `gstDomainRouter.ts`, `GstHealthCheckSection.tsx`, `useGstHubState.ts`); unified note signs (`gstReconciliationEngine.ts`, `voucherImportedTaxHelper.ts`, `VoucherStockGrid.tsx`). |
| **Phase 34** | Trial Balance `Stock-in-Hand`, opening bills & TDL `$$StringPart` sync | Fixed `liveTallyMastersSync.ts` (`$$Upper:($$StringPart:$Name:0:1)`); added `<BATCHALLOCATIONS.LIST>` opening fallback & `<LEDGER>` `<BILLALLOCATIONS.LIST>` parser (`tallyNodeXmlParser.ts`, `tallyNodeXmlBillParser.ts`); added `Migration 033` (`external_guid` + `ledger_opening_bills`) wired into `billTrackingEngine.ts`; relaxed `reconcileStockInHandOpening` + 1-click **`Repair Stock-in-Hand Opening`** (`tallyOpeningSyncHelper.ts`, `TrialBalanceDiffModal.tsx`); added GUID upserts (`tallyGuidUpsertHelper.ts`, `tallyImportEngine.ts`) + **Monthly Coverage Audit** (`MigrationStatusBanner.tsx`). |
| **Phase 35** | Monthly chart px fix, 720p rows, missing-month alert & `.exe` rebuild | Fixed `0px` flex bars using explicit `54px` pixel bars + `₹1.66L` labels, `py-1` 720p rows, auto-focused `Mar 2026`, added **Partial-Year Data** alert + **`Hide 0 Months`** (`LedgerMonthlySummaryView.tsx`); added `src/shared/voucherVersionKey.ts` across all 7 reports for live refresh on Alter/Cancel; rebuilt `LekhaPro Setup 1.0.0.exe`. |

---

## 3. All 17 User-Reported & Internal Errors Fixed (Quick Audit Checklist)

1. **Packaged `.exe` SQLite crash** → Pinned Electron `37.10.3` + automated `smoke.mjs`.
2. **Typing fired shortcuts** → Built `typingGuard.ts` + ESLint raw-listener ban.
3. **Fake Home GSTIN/FY** → Stripped placeholders; wired real SQLite data.
4. **Double-click company open & fake switch error** → Single-click open, deduplication, real error alerts & per-company RBAC scope.
5. **Inverted FY archive split dates** → Chronological split date logic + legacy sanitizer.
6. **Read-Only Voucher Header editable + ghost `•`** → Locked header/mode controls & guarded `updateDraft`.
7. **`10p` Round-Off `Net Total` vs `Dr=Cr` conflict** → Shows `Bill Net` + `Balanced Dr=Cr` and Words from customer bill.
8. **Misleading `Simple 6-Col` label & 720p clipping** → Clear `Detailed Tax Cols (Click for 6-Col)` label + compact party card.
9. **Alter wiped GST / ignored manual No. / orphaned Cost Centres** → Preserved detected slab, allowed `voucherNumber` edit & cleaned `voucher_entry_costcentres`.
10. **Silent Nil-Tax trap in GSTR-1 / 3B / Summary** → Proportional `voucherGstAttribution.ts` + 1-click **`Fix Tax Classification Mismatches`**.
11. **Credit/Debit Note & Return sign mismatches** → Unified outward vs supplier ITC rules in GST engines & `VoucherStockGrid`.
12. **Trial Balance `₹52.17L` Stock-in-Hand missing** → Batch opening fallback, `Cr > Dr` sync & 1-click **`Repair Stock-in-Hand Opening`**.
13. **Tally TDL `$$StringFind` broken chunking** → Fixed to `$$Upper:($$StringPart:$Name:0:1)`.
14. **Pre-FY opening bills missing from Ageing / `AgstRef`** → Added `ledger_opening_bills` (`Migration 033`).
15. **Tally re-sync duplicated/skipped altered vouchers** → Added `external_guid` + `id` update fix + Monthly Coverage Audit.
16. **Blank Monthly bar chart & 720p `Apr`/`Mar` cut-off** → `54px` explicit pixel bars + `₹1.66L` labels, compact rows & `Hide 0 Months`.
17. **Altered vouchers left open reports stale** → `buildVoucherVersionKey(vouchers)` across all 7 report components.

---

## 4. What To Share With the Independent AI & 5 Review Prompts

Share **2 files** with the reviewing AI:
1. `docs/COMPLETE_TIMELINE_AND_AUDIT_REPORT.md` (this complete roadmap & bug log)
2. `LekhaPro-Review-Source.zip` (clean source-only archive containing `src/`, `electron/`, `tests/`, `e2e/`, `docs/`, `scripts/`, `package.json`, `AGENTS.md` — excluding `node_modules`, `release`, `dist`, `.git`).

Ask the reviewing AI to critique: (1) **50,000+ voucher scale** beyond `company:loadAllData`, (2) **remaining Tally migration edge cases** (multi-GSTIN branches, discount ledgers, non-stock price-diff notes), (3) **`1366×768` at 125% DPI** ergonomics, (4) **GSTN JSON v3.x** HSN Table 12 B2B/B2C split & validation, and (5) **Windows production hardening** (code signing, exit auto-backups, pre-migration snapshots, optional LAN auditor mode).
