# LekhaPro: Combined Master Handover & Integration Guide (Phases 6B, 7A & 7B)

> **For Antigravity / Coding Agent:** This archive (`LekhaPro_Phases_6B_to_7B_Combined_Master.zip`) merges all **34 files** produced across **Phase 6B**, **Phase 7A**, and **Phase 7B** into a single, conflict-free bundle, together with every architectural invariant, chat integration note, and final verification command needed to apply them cleanly onto `lekha-full-code-latest.zip`.

---

## 1. What Is Included in This Combined Archive (`35` Files Total)

### A. Phase 6B — Fixed Assets Schedule & Year-End Suggested Entries (`13` files)
1. `PHASE_6B_INDEX.md` — Phase 6B manifest and line-count verification.
2. `docs/10_ITC_CapitalGoods_FixedAssets_Depreciation.md` — Part G specification (`G2` purchase ITC check, `G3` capital goods choice, `G4A` read-only schedule module, `G4` dual depreciation, `G4.7` ITR return schedule layout, `G4B` year-end depreciation check & one-click entry, `G9` suggested-entries framework, `G6` Statutory Master keys, `G7` worked integer-paise examples, `G8` owner decisions, and 17-layer Impact Map).
3. `electron/migrations/046_fixed_assets_schedule_and_yearend.sql` — Additive SQLite migration creating separate working tables (`fixed_asset_ledger_map`, `fixed_asset_items`, `fixed_asset_depreciation_runs`, `fixed_asset_snapshots`, `yearend_suggestion_runs`) without modifying core book tables.
4. `electron/engine/fixedAssets/fixedAssetSource.ts` — Read-only Balance Sheet `FIXED_ASSET_LINES` auto-fetch (`classifyBalanceSheetBucket`) with `₹0.00` reconciliation invariant against Balance Sheet Fixed Assets.
5. `electron/engine/fixedAssets/itDepreciationEngine.ts` — Block-wise Income-Tax depreciation engine (`Sec 32` 1961 Act / `Sec 33` 2025 Act) with 180-day half-rate rule, additions/deletions, excess deletion handling, and Statutory Master rate lookup.
6. `electron/engine/fixedAssets/booksDepreciationEngine.ts` — Asset/class SLM & WDV pro-rata daily depreciation in integer paise (single half-up rounding per asset/block).
7. `electron/engine/yearEnd/suggestionEngine.ts` — General year-end suggested-entries framework (`SuggestedEntry`, provider registry, atomic `postVoucher` execution, and audited dismissal).
8. `electron/engine/yearEnd/depreciationSuggestionProvider.ts` — Year-end depreciation check (`Done` / `Partly booked` / `Not booked` / `Over-booked` / `Not applicable`), basis selector (`books` vs `income_tax`), and one-click posting with duplicate-post lock.
9. `src/components/fixedAssets/FixedAssetScheduleView.tsx` — Schedule UI with live Balance Sheet reconciliation banner, Books/Income-Tax toggle, and ITR Return Schedule layout tab (`<300` lines).
10. `src/components/fixedAssets/AssetLedgerMappingModal.tsx` — Keyboard-first (`Up`/`Down`, `Space`, `Enter`, `Esc`) ledger-to-IT-block & books-class mapping modal (`<300` lines).
11. `src/components/modals/YearEndSuggestedEntriesStep.tsx` — Year-End Closing Wizard Step 2 showing Dr/Cr preview and `[Post this entry]` (`<300` lines).
12. `src/components/modals/YearEndClosingWizard.tsx` — Refactored 4-step Year-End Closing Wizard integrating `YearEndSuggestedEntriesStep` (`209` lines, strictly `<300` lines).
13. `tests/phase6bFixedAssetsAndYearEnd.test.ts` — Vitest suite verifying worked integer-paise examples (`G7` examples 4–12), SHA-256 read-only book table hash invariance, Balance Sheet auto-fetch parity, duplicate-post refusal, reversal, and basis reconciliation.

### B. Phase 7A — AI Chatbot Bill Intake, Scan & Voice Upgrades, First-Run Tour, Daily Spotlight, Help Center & Roadmap (`15` files)
14. `PHASE_7A_INDEX.md` — Phase 7A manifest and line-count verification.
15. `docs/04_Bill_JSON_Schema_and_Chatbot_Prompt.md` — Part C `LekhaPro Bill JSON` schema (`schemaVersion: "1.0"`), privacy warning, copy-ready English & Hindi prompts, and sample replies.
16. `src/shared/billJsonSchema.ts` — Versioned TypeScript schema, decimal-to-integer-paise / `qty_milli` converters, and prompt generator (`196` lines).
17. `scan-engine/src/adapters/chatbotBillParser.ts` — Untrusted chatbot JSON extractor & repairer (strips conversational prose/fences, smart quotes, trailing commas, Indian comma numbers) + GSTIN/HSN/FY/totals validator (`251` lines).
18. `src/components/voice/audioMath.ts` — Raises `MAX_RECORD_MS` from `20000` to `120000` (2 minutes) and adds final-15s countdown helper (`115` lines).
19. `voice-engine/src/intents/guidedDraftFlow.ts` — Greetings, help, navigation, and Journal/Sales/Purchase/Contra intents, step-by-step guided voucher drafting, and company-aware `"did you mean…"` ledger suggestions (`281` lines).
20. `scan-engine/src/extract/supplierAndLineGuard.ts` — Scan Bill `S1` quality guards: prefers `"Party's Name"` over masthead, filters email/address lines, suppresses tax on zero rows, humanizes internal labels (`Line 1 qtyMilli` -> `Item 1 — Quantity`), and checks FY invoice dates (`174` lines).
21. `docs/09_Tour_Spotlight_Help_Safety_and_Polish.md` — Part F specification (`F1`–`F7`), `Keep`/`Add`/`Reject`/`Merge` decisions for `PL1`–`PL22`, Practice Company (`F7`), and 17-layer Impact Map.
22. `src/components/guide/CoachmarkEngine.tsx` — Offline Coachmark & Spotlight overlay with Esc stack handling, reduced-motion support, and focus restoration (`156` lines).
23. `src/content/tourRegistry.ts` — 11-step skippable First-Run Product Tour (`F1`) filtered by active Company Features and entity type (`142` lines).
24. `src/services/dailySpotlightEngine.ts` — Once-a-day Feature Spotlight selector (`F2`) with 60 offline tips, priority rules (backup/compliance/what's-new/rotating), and 3-dismissal auto-offer (`165` lines).
25. `src/components/help/HelpCenterView.tsx` — Context-aware (`F1`) Help Center UI with screen topic auto-selection, search, shortcuts button (`Ctrl+/`), glossary, and offline diagnostics trigger (`246` lines).
26. `src/content/help/helpTopicsRegistry.ts` — Offline Help Center registry in English (`en`), Hindi (`hi` — *"draft, owner to review"*), and Kannada (`kn` — *"draft, owner to review"*) (`235` lines).
27. `docs/05_Feature_Ideas_Roadmap.md` — Ranked Part D (`D1`–`D9`) and Part G (`G9`) feature roadmap + triage of unwired backend operations.
28. `tests/phase7aChatbotVoiceTourAndHelp.test.ts` — Vitest suite verifying untrusted chatbot JSON repair & paise conversion, Scan `S1` guards, 2-minute Voice & guided Journal drafting, 11-step Tour filtering, Daily Spotlight rules, and `en`/`hi`/`kn` Help Center (`222` lines).

### C. Phase 7B — Whole-System 17-Layer Impact Map, Change Sets, Security/Performance/Installer & Agent Prompts (`6` files)
29. `PHASE_7B_INDEX.md` — Phase 7B manifest and scope summary.
30. `docs/07_Impact_Map_and_Sweeps.md` — Complete 17-layer (`L1`–`L17`) Impact Map across all concepts, verified codebase hit counts across `1,162` files, completion check commands, and adversarial second-look pass.
31. `docs/08_Change_Sets_and_Order.md` — Atomic change sets (`CS-0` through `CS-7`), dependency graph, and database/audit hash-chain guarantees.
32. `docs/11_Security_Performance_Installer.md` — Part H security audit, 100k-voucher benchmark budgets (`tests/bench`), NSIS installer & migration (`044`–`046`) safety checklist, and `en`/`hi`/`kn` translation review sheet.
33. `docs/12_Phase_Prompts_for_Coding_Agent.md` — Ready-to-paste self-contained coding agent prompts for Phases `0` through `6` and the Final Release Gate.
34. `tests/phase7bImpactAndSecurityChecks.test.ts` — Vitest suite verifying zero accounting data leakage in support bundles, SHA-256 update installer checks, and strict `<300`-line compliance (`81` lines).

### D. Master Handover File (`1` file)
35. `LEKHAPRO_PHASES_6B_TO_7B_MASTER_HANDOVER.md` — This consolidated master integration & Antigravity checklist document.

---

## 2. Critical Integration Instructions for Antigravity (Chat Guidance & Wiring Notes)

When integrating this archive onto `lekha-full-code-latest.zip` alongside Phases `1A`–`6A`, follow these exact wiring rules:

### 2.1 Windows Backslash ZIP Extraction Rule
- `lekha-full-code-latest.zip` stores paths with Windows backslashes (`electron\engine\...`). Always normalize entry names (`entry.replace(/\\/g, "/")`) before extracting or reading files so no path collisions or `KeyError` issues occur.

### 2.2 IPC & Router Wiring Required for Phase 6B & 7A Screens
1. **Tax & Year-End IPC Routes (`electron/db/queries/taxDomainRouter.ts` & `voucherDomainRouter.ts`):**
   - Wire `fy:getSuggestions` -> `buildDepreciationSuggestion(db, params)` (`electron/engine/yearEnd/depreciationSuggestionProvider.ts`).
   - Wire `fy:postDepreciationSuggestion` -> `postYearEndDepreciationEntry(db, params)` (`electron/engine/yearEnd/depreciationSuggestionProvider.ts`).
   - Wire `fixedAssets:getSnapshot` -> `fetchFixedAssetSourceSnapshot(db, params.fyId)` + `computeIncomeTaxScheduleFromSnapshot` + `computeBooksScheduleFromSnapshot`.
   - Wire `fixedAssets:saveMappings` -> upsert into `fixed_asset_ledger_map` (`046_fixed_assets_schedule_and_yearend.sql`) wrapped in `withAudit`.
2. **RBAC Permission Registration (`electron/engine/auth/queryPermissions.ts`):**
   - Register `'fy:postDepreciationSuggestion': 'lockDate.manage'` and `'fixedAssets:saveMappings': 'settings.manage'` so `Auditor` (read-only) and `DataEntry` roles cannot post year-end adjustments or alter asset block mappings.
3. **Shortcut Registry Updates (`src/shortcuts/ribbonShortcuts.ts` & `src/components/common/KeyboardManager.tsx`):**
   - Route `F1` (`f1_help`) to open `HelpCenterView.tsx` on the current screen's topic (`resolveHelpTopicForScreen(activeTab?.view || 'dashboard')`).
   - Keep `Ctrl+/` (`ctrl_slash_help`) bound exclusively to `ShortcutsModal.tsx` (and accessible as a tab/button inside `HelpCenterView.tsx`).
   - Register the AI Chatbot Bill import trigger (`"Scan not working? Use an AI chatbot"`) in `src/shortcuts/shortcutMap.ts` rather than hard-coding key listeners inside components.
4. **Menu & Navigation Registration (`gatewayMenuItems.ts`, `sidebarNavItems.ts`, `goToOptions.ts`, `TaxCenterView.tsx`):**
   - **Gateway ▸ Accounts:** `Fixed Assets & Depreciation` -> `FixedAssetScheduleView` (gated by feature key `fixed_assets`).
   - **Gateway ▸ Reports:** `Fixed Asset Schedule (Books)` and `Depreciation Schedule (Income Tax)` -> `FixedAssetScheduleView`.
   - **Tax Center (`TaxCenterView.tsx`):** Replace the manual preset block form (`FixedAssetsRegisterSection.tsx` with hard-coded `PRESET_BLOCKS`) with a live summary card + button opening `FixedAssetScheduleView`, while preserving read compatibility for any legacy rows in `tax_asset_blocks`.
   - **Balance Sheet Drill-Down:** Clicking the `Fixed Assets` row opens `FixedAssetScheduleView`.
5. **Scan Bill & Voice Wiring (`ScanBillView.tsx` & `voiceRunner.ts`):**
   - Note that `ScanBillView.tsx` (`472` lines) and `postVoucher.ts` (`302` lines) are over the 300-line ceiling — split helper panels before adding the `"Use an AI chatbot"` button (`parseAndValidateChatbotBill`) or wiring `supplierAndLineGuard.ts`.
   - Route `voiceRunner.ts` utterances through `processGuidedVoiceTurn` (`voice-engine/src/intents/guidedDraftFlow.ts`) before falling back to single-turn regex commands so greetings, help, navigation, and multi-turn Journal/Sales/Purchase/Contra drafts work seamlessly.
   - Ensure Voice drafts and AI Chatbot JSON imports **always** land in the unposted **Drafts Inbox** (`draftRecoveryEngine.ts` / `is_optional = 1`) for human review—never auto-post to the general ledger.
6. **App-Level Persistence (`electron/db/queries/appSettingsQueries.ts`):**
   - Store First-Run Tour state (`FIRST_RUN_TOUR`) and Daily Feature Spotlight state (`SpotlightState` from `dailySpotlightEngine.ts`) in global `app.db` `app_settings` (never `localStorage`, and not per-company `.lekha` files, because the welcome/tour flow begins before a company is opened).

### 2.3 Hard Codebase Invariants (Zero-Tolerance Gate)
- **Money & Quantities:** Integer paise (`10050` = `₹100.50`) and integer thousandths (`qty_milli`). Zero `REAL`, `FLOAT`, or `DOUBLE` columns in any migration (`044`–`046`).
- **Read-Only Fixed Assets Boundary:** `electron/engine/fixedAssets/fixedAssetSource.ts` executes `SELECT` queries only; the sole write path to core accounting tables is `postYearEndDepreciationEntry` -> `postSuggestedYearEndEntry` -> `postVoucher`.
- **File Line Cap:** Every `.ts`, `.tsx`, `.cjs`, and `.sql` file must remain strictly `< 300` lines.
- **No User-Visible `"Tally"` String:** Always display `"previous software"` or `"Legacy"` in UI labels, help topics, tour steps, and spotlights.
- **Fictional Sample Identities Only:** Use `src/shared/sampleIdentity.ts` (`Demo Traders Private Limited`, `29ABCDE1234F1ZW`, `27ABCDE1234F1Z0`, `Sample Customer A`, `Sample Supplier A`) in all fixtures and tests.
- **Statutory Honesty & i18n Review:** All statutory rates/limits resolve from the Statutory Master (`044_statutory_master.sql`) and carry `"needs CA confirmation"`; all AI-drafted Hindi (`hi`) and Kannada (`kn`) strings carry `"draft, owner to review"` until verified by the owner.

---

## 3. Verification Commands for Antigravity

```bash
# 1. Run targeted Vitest suites for Phases 6B, 7A & 7B
npx vitest run tests/phase6bFixedAssetsAndYearEnd.test.ts tests/phase7aChatbotVoiceTourAndHelp.test.ts tests/phase7bImpactAndSecurityChecks.test.ts

# 2. Verify TypeScript compilation (renderer + electron)
npm run typecheck

# 3. Verify read-only fixedAssets boundary, zero localStorage, zero native pop-ups, and <300-line cap
grep -rnE "(INSERT INTO|UPDATE|DELETE FROM)\s+(ledgers|vouchers|voucher_entries|ledger_fy_opening)" electron/engine/fixedAssets/
grep -rn "localStorage" src/ electron/
grep -rnE "\bwindow\.(alert|confirm|prompt)\s*\(" src/ electron/

# 4. Run full release gate once all phases (1A-7B) are applied
npm test && npm run check && npm run build && npm run dist && npm run smoke:packaged
```
