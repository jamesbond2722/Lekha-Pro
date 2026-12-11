# Batch 7 â€” Complete

Cross-batch corrections, file splits, and P0/P1 fixes identified by review.
No new features â€” all changes address defects or spec violations.

## What Batch 7 fixes

| Issue | Fix |
|---|---|
| `hsn_sac_seed.json` missing | 30-row reference seed at `electron/templates/gst/hsn_sac_seed.json` (marked reference-only) |
| `gstr2b_imports` table missing | Migration 041 creates it + `gstr2bImportsHandlers.ts` with idempotent save-by-hash |
| `itc_class` per-voucher not per-line | Migration 041 adds `itc_class_7` to `voucher_gst_lines` + backfills from `voucher_itc_tracking.itc_class` (legacy 5-value CHECK untouched) |
| Charges always debited (wrong on Sales) | `chargeDiscountPolarity.ts` â€” Sales = **Cr** charge leg; Purchase = **Dr**. Shim defaults to Sales for compat; Purchase callers MUST pass `voucherSide: 'purchase'` |
| 9 files > 300 lines | Split into re-export shims + core modules. Zero downstream changes |
| `pluginPromptBuilder` in `electron/engine/plugin/` | Moved to `src/shared/`. Old path is a shim |
| Plugin runner timeout can't interrupt sync SQL | Worker thread (`pluginRunnerWorker.ts`). `worker.terminate()` on 3s timeout â€” real interrupt |
| SQL guard: `pragma_*` / `sqlite_*` bypass | `findPragmaFunction()` + `sqlite_*` regex added |
| SQL guard: `replace()` false-positive | `REPLACE` removed from mutation list; only `REPLACE INTO` / `INSERT OR REPLACE` rejected |
| FTS5 VACUUM desync | Migration 041 rebuilds `hsn_sac_master` with `INTEGER PRIMARY KEY` (rowid alias) |
| FTS5 no prefix match | `sanitizeFtsQuery` appends `*` to last token |
| `(paise/100).toFixed(2)` scattered | `src/shared/money.ts` â€” `formatPaise` + `parsePaiseFromRupeeString` |
| `sanitizeCsvCell` inside parser | Moved to `src/shared/csvSanitizer.ts`. Old parser re-exports |
| `Gstr2bReconcileView` uses `any` | Full typed interfaces. No `any` |
| Rule 46 B2C HSN too strict at â‰¤ â‚¹5 Cr | 4 digits for B2C (was 6). Configurable via `Rule46ValidatorOptions` |
| Rule 43 month-60 over-reversal risk | Dual-mode: `spec_literal` (default) + `non_forced` (CA option). Documented in `BATCH_7_NOTES_FOR_CA.md` |

## Files shipped

**Migration (1):** `electron/migrations/041_batch7_corrections.sql`

**Shared utilities (3):** `src/shared/money.ts`, `src/shared/csvSanitizer.ts`, `src/shared/gstBatch7Types.ts`

**Moved (1):** `src/shared/pluginPromptBuilder.ts` (shim in old location)

**Plugin (3):** `pluginRunnerWorker.ts` (new), `pluginRunner.ts` (rewritten), `pluginSqlGuard.ts` (extended)

**Engine files (split, 12 new modules + 6 shims):** `chargeDiscountCore`, `chargeDiscountPolarity`, `auditDiffLabels`, `auditDiffFormatter`, `gstSetOffRule88A`, `gstSetOffRule86B`, `gstSetOffRule31D`, `gstr2bMatchCore`, `gstr2bMatchIms`, `itcReversalRule4243Engine`, `itcReversalRule3737AEngine`, `statutoryPackParser`, `statutoryPackCommitter`, `gstr2bLoadHandlers`, `gstr2bCommitHandlers` â€” plus shims for the original 8 files

**UI (3):** `VoucherStockRow.tsx` (`formatPaise`), `HsnAutoSuggestInput.tsx` (`formatRateBp`), `Gstr2bReconcileView.tsx` (typed)

**Seed (1):** `electron/templates/gst/hsn_sac_seed.json` (30 rows, reference-only)

**Validation (1):** `rule46Validator.ts` (B2C relaxation)

**Docs (3):** `MERGE_PATCH_BATCH_7.md`, `BATCH_7_NOTES_FOR_CA.md`, `FINAL_ANTIGRAVITY_MERGE_PROMPT_V2.md`

**Tests (1):** `tests/batch7Corrections.test.ts` (~32 cases)

## Test totals after Batch 7

| Batch | Cases |
|---|---:|
| 1 | 42 |
| 2 | 48 |
| 3 | 78 |
| 4 | 45 |
| 5 | 48 |
| 6 | 32 |
| 7 | ~32 |
| **Total** | **~325** |

## What remains open

1. **CA decision on Rule 43 month-60 mode** â€” see `BATCH_7_NOTES_FOR_CA.md`.
   Default is `spec_literal` (safe). Change via company pref `rule43Month60Mode`.

2. **Purchase charges: explicitly pass `voucherSide: 'purchase'`** â€” Batch 7
   shim defaults to Sales. Any Purchase-form caller still using the old
   signature gets wrong polarity until `MERGE_PATCH_BATCH_7.md` Block 6 is
   applied.

3. **Worker file build configuration** â€” `pluginRunnerWorker.ts` must emit
   as a separate `.js` file. `MERGE_PATCH_BATCH_7.md` Block 7 documents the
   webpack entry if bundling is used.

## Next steps

```bash
# 1. Merge batches 1-7 in order
# 2. Run final gate per FINAL_ANTIGRAVITY_MERGE_PROMPT_V2.md
# 3. Address the three "remains open" items above
# 4. If all tests pass, you are done
```