# Phase 6B: Fixed Assets Schedule & Year-End Suggested Entries

## Overview
Phase 6B delivers the complete **Part G** specification and implementation files for LekhaPro's read-only Fixed Asset & Depreciation Schedule module (`fixed_assets`), dual Income-Tax (Sec 32 / Sec 33) and Books (SLM / WDV / Schedule II) depreciation engines, and the Year-End Suggested Entries framework (`G4A`, `G4B`, `G9`).

## Included Files (13 Files)
1. `PHASE_6B_INDEX.md` — Phase 6B manifest, architecture summary, and line-count verification.
2. `docs/10_ITC_CapitalGoods_FixedAssets_Depreciation.md` — Complete Part G specification (G2 purchase ITC check, G3 capital goods choice, G4A read-only schedule module, G4 dual depreciation, G4.7 ITR return schedule layout, G4B year-end depreciation check & one-click entry, G9 suggested-entries framework, G6 Statutory Master keys, G7 worked integer-paise examples, G8 owner decisions, and 17-layer `L1`–`L17` Impact Map).
3. `electron/migrations/046_fixed_assets_schedule_and_yearend.sql` — Additive SQLite schema creating separate module working tables (`fixed_asset_ledger_map`, `fixed_asset_items`, `fixed_asset_depreciation_runs`, `fixed_asset_snapshots`, `yearend_suggestion_runs`) without modifying core book tables.
4. `electron/engine/fixedAssets/fixedAssetSource.ts` — Read-only Balance Sheet `FIXED_ASSET_LINES` auto-fetch (`classifyBalanceSheetBucket`) with `₹0.00` reconciliation check against the Balance Sheet Fixed Assets total.
5. `electron/engine/fixedAssets/itDepreciationEngine.ts` — Block-wise Income Tax depreciation engine with 180-day half-rate rule, additions/deletions, excess deletion handling, and Statutory Master lookup (`getStatutoryValue`).
6. `electron/engine/fixedAssets/booksDepreciationEngine.ts` — Asset/class SLM & WDV pro-rata daily depreciation in integer paise (single half-up rounding per asset/block).
7. `electron/engine/yearEnd/suggestionEngine.ts` — General year-end suggested-entries framework (`SuggestedEntry`, provider registry, atomic `postVoucher` execution, and audited dismissal).
8. `electron/engine/yearEnd/depreciationSuggestionProvider.ts` — Year-end depreciation check (`Done` / `Partly booked` / `Not booked` / `Over-booked` / `Not applicable`), basis selector (`books` vs `income_tax`), and one-click posting with duplicate-post protection.
9. `src/components/fixedAssets/FixedAssetScheduleView.tsx` — Schedule screen with live Balance Sheet reconciliation banner, Books/IT toggle, and ITR Return Schedule layout view (`<300` lines).
10. `src/components/fixedAssets/AssetLedgerMappingModal.tsx` — Keyboard-first (Arrows, Space, Enter) ledger-to-IT-block & books-class mapping modal (`<300` lines).
11. `src/components/modals/YearEndSuggestedEntriesStep.tsx` — Year-End Closing Wizard step displaying suggested entries, side-by-side books vs tax figures, Dr/Cr preview, and `[Post this entry]` (`<300` lines).
12. `src/components/modals/YearEndClosingWizard.tsx` — Refactored 4-step Year-End Closing Wizard integrating `YearEndSuggestedEntriesStep` (`<300` lines).
13. `tests/phase6bFixedAssetsAndYearEnd.test.ts` — Vitest suite verifying worked integer-paise examples (`G7` examples 4–12), read-only SHA-256 book table hash invariance, Balance Sheet auto-fetch parity, duplicate-post refusal, reversal, and basis reconciliation.

## Core Invariants Enforced
- **Integer Paise Only:** Zero floating-point arithmetic for monetary values (`10050` = `₹100.50`).
- **Read-Only Book Boundary:** `fixedAssetSource.ts` never mutates `ledgers`, `vouchers`, `voucher_entries`, or `ledger_fy_opening`.
- **Single Posting Gateway:** Year-end depreciation entries post exclusively via `postVoucher` inside a single SQLite transaction with `Total Debit === Total Credit`, lock-date checks, and hash-chained `audit_log` / `audit_edit_log` entries.
- **Strict File Size Cap:** Every code file in Phase 6B is strictly under 300 lines.
