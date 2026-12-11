# Atomic Change Sets, Dependency Graph & Safe Build Sequence

## 1. Dependency Order Diagram

```text
[CS-0: Safety Net, Golden Company & Plugin .cjs Fix] (Phase 1A & 1B)
        │
        ▼
[CS-1: Design System Tokens, Shared UI & Focus/Scroll/Space Keyboard Model] (Phase 2A & 2B)
        │
        ├──────────────────────────────────────────────────────┐
        ▼                                                      ▼
[CS-2: Read-Only Voucher View, Audit Diff & Tally Extras]   [CS-3: Pre-Tax Discount, GST & Typed Exports/PathPicker]
     (Phase 3A & 3B)                                             (Phase 4A & 4B: ModuleManifest Core)
        │                                                      │
        └──────────────────────────┬───────────────────────────┘
                                   ▼
                 [CS-4: One-File Statutory Master & Signed .lekhapack] (Phase 5A & 5B)
                                   │
                                   ▼
                 [CS-5: Purchase ITC Check, Capital Goods, Read-Only Fixed Assets & Year-End Entries] (Phase 6A & 6B)
                                   │
                                   ▼
                 [CS-6: AI Chatbot Bill JSON, Scan/Voice Upgrades, Tour, Daily Spotlight & Help] (Phase 7A)
                                   │
                                   ▼
                 [CS-7: Full-System Verification Gate, 100k Bench & NSIS Installer] (Phase 7B)
```

---

## 2. Atomic Change Sets (`CS-0` to `CS-7`)

| Change Set | Phases | Atomic Coupling (Must Ship Together) | Can Ship Alone? | Schema / Data Impact |
|---|---|---|---|---|
| **`CS-0` Safety & Build Stability** | `1A`, `1B` | `scripts/build-electron.mjs` + `pluginRunner.ts` (`.cjs` worker); `ErrorBoundary` + `main.tsx`; `draftRecoveryEngine.ts` + `useVoucherForm.ts`; `goldenCompanySeed.ts` | **Yes** (Foundation gate) | No migration; creates `golden_company` test fixture |
| **`CS-1` Design System & Keyboard Core** | `2A`, `2B` | `themes.css` + `tailwind.config.js` + `src/components/ui/*`; `useFocusZone` + `useScrollSelectorSync` + `useRowMarking` + `SelectionTray` | **Yes** (UI primitives) | Zero schema change; preserves all 5 themes |
| **`CS-2` Registers, Audit & Report Extras** | `3A`, `3B` | `ReadOnlyVoucherView` + `EditLogDiffModal`; `movementAnalysisEngine` + `savedViewsEngine` + `safeFormulaCatalog` + `PluginsView` | **Yes** | Uses existing `report_views` (`013`) |
| **`CS-3` Discount/GST & Typed Exports** | `4A`, `4B` | **ATOMIC:** `tradeDiscountEngine` + `VoucherStockGrid` + `TotalsStrip` + `voucherGstEngine` + `registerExportBuilders` + `xlsxWriter` + `fileSaveHelper` + `PathPickerModal` | **No** (Discount & GST totals must ship atomically) | Uses existing `discount_percent` (`001`/`014`); zero migration |
| **`CS-4` Statutory Master System** | `5A`, `5B` | **ATOMIC:** `044_statutory_master.sql` + `statutoryMasterEngine` + `lekhapackVerifier` + `lekhapackImporter` + `StatutoryUpdatesView` + schema JSONs | **No** (Engine + migration + verifier ship together) | Additive migration `044`; auto-backup before migration |
| **`CS-5` ITC, Fixed Assets & Year-End** | `6A`, `6B` | **ATOMIC:** `045` + `046` migrations + `purchaseItcCheckEngine` + `ItcCheckDialog` + `CapitalGoodsChoiceDialog` + `fixedAssetSource` + `itDepreciationEngine` + `booksDepreciationEngine` + `suggestionEngine` + `depreciationSuggestionProvider` + `FixedAssetScheduleView` + `YearEndClosingWizard` | **No** (Reads Statutory Master from `CS-4`) | Additive migrations `045` & `046`; zero modification to `ledgers`/`vouchers` |
| **`CS-6` Chatbot, Scan/Voice & Guidance** | `7A` | `billJsonSchema` + `chatbotBillParser` + `supplierAndLineGuard` + `audioMath` + `guidedDraftFlow` + `CoachmarkEngine` + `tourRegistry` + `dailySpotlightEngine` + `HelpCenterView` | **Yes** (Each sub-feature is self-contained) | Persists tour/spotlight state in `app.db` `app_settings` |
| **`CS-7` Final Release Gate** | `7B` | `npm run typecheck`, `npm test`, `npm run check`, `npm run build`, `npm run dist`, `npm run smoke:packaged`, `tests/bench` | **Yes** (Release sign-off) | Verifies `editLog:verifyChain` & backup/restore round-trip |

---

## 3. Stored Data & Audit Hash-Chain Guarantees (Rule 6)
1. **Zero Historical Mutation:** Migrations `044`, `045`, and `046` only create new tables (`CREATE TABLE IF NOT EXISTS`) and add nullable/defaulted metadata columns (`ALTER TABLE ledgers ADD COLUMN itc_nature TEXT DEFAULT 'eligible_inputs'`). No existing row in `vouchers`, `voucher_entries`, `ledgers`, or `audit_edit_log` is ever updated or deleted.
2. **Audit Hash-Chain Continuity:** Every new write action (`statutoryPackCommit`, `postYearEndDepreciationEntry`, `dismissSuggestedYearEndEntry`) executes through `withAudit` (`electron/engine/audit/withAudit.ts`) inside a single SQLite transaction, guaranteeing `editLog:verifyChain` passes before and after every upgrade.
3. **Automatic Pre-Migration & Pre-Pack Rollback:** `migrationRunner.ts` (lines 42–51) automatically writes `<company>.lekha.bak_v<N>` before applying `044`–`046`, and `lekhapackImporter.ts` creates a timestamped backup prior to committing any `.lekhapack` update.
