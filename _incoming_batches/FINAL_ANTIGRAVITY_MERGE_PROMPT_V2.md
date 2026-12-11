# FINAL_ANTIGRAVITY_MERGE_PROMPT_V2.md â€” Release Gate v2

> Paste into Google Antigravity after extracting all seven batch folders into
> `_incoming_batches/`. Supersedes v1.
>
> v2 adds:
> - Batch 7 merge (migration 041 + money/csv utilities + worker thread +
>   Rule 43 dual-mode + Rule 46 B2C relaxation + file splits)
> - Additional post-merge verifications: migration 041 schema, plugin worker
>   timeout, FTS5 prefix, charges polarity on Purchase
> - Batch 1â€“6 regression check (Batch 7 touches none of their behaviour)

---

```text
I have built Batches 1 through 7 in `_incoming_batches/` following
`LekhaPro_DeepSeek_Master_Spec.md` plus the Batch 7 corrections.

Merge them into LekhaPro ONE batch at a time, verifying each batch before
proceeding to the next.

For each batch N in [1..6]:
  1. Copy all new files from _incoming_batches/batch-N/ into their exact
     target paths.
  2. Apply the intent-based wiring edits from MERGE_PATCH_BATCH_N.md block
     by block. If an anchor is missing, STOP and report which anchor.
  3. Verify with:
       npx vitest run tests/batchN*.test.ts
       npm run typecheck
       node scripts/check-colors.mjs
       node scripts/check-modals.mjs
       node scripts/check-wording.mjs
     Batch 6 also runs:
       node scripts/check-sticky-headers.mjs
       node scripts/check-raw-uuids.mjs
  4. Confirm every file < 300 lines, integer paise, migrations 037-040
     applied in sequence (user_version ends at 40).
  5. Only then proceed to batch N+1.

After Batch 6 passes, merge Batch 7:
  1. Copy all new files from _incoming_batches/batch-7/ into their target
     paths. The split modules (chargeDiscountCore, chargeDiscountPolarity,
     gstSetOffRule88A, gstSetOffRule86B, gstSetOffRule31D,
     gstr2bMatchCore, gstr2bMatchIms, itcReversalRule4243Engine,
     itcReversalRule3737AEngine, gstr2bLoadHandlers, gstr2bCommitHandlers,
     statutoryPackParser, statutoryPackCommitter, auditDiffLabels,
     auditDiffFormatter) are NEW files. The corresponding original files
     (chargeDiscountCalculator, gstSetOffEngine, gstr2bMatcherEngine,
     itcReversalEngine, gstr2bDomainHandlers, statutoryPackImporter,
     auditDiffHumanizer, pluginPromptBuilder) become re-export shims.
  2. Apply MERGE_PATCH_BATCH_7.md blocks 1-9 in order.
  3. Verify:
       npx vitest run tests/batch7*.test.ts
       npm run typecheck
       node scripts/check-colors.mjs
       node scripts/check-modals.mjs
       node scripts/check-wording.mjs
       node scripts/check-sticky-headers.mjs
       node scripts/check-raw-uuids.mjs
  4. Verify migration 041:
       sqlite3 <db-file> "PRAGMA user_version;"          -- must return 41
       sqlite3 <db-file> "SELECT name FROM sqlite_master WHERE name IN
         ('gstr2b_imports','hsn_sac_master');"           -- 2 rows
       sqlite3 <db-file> "PRAGMA table_info(voucher_gst_lines);"  -- has itc_class_7
       sqlite3 <db-file> "SELECT COUNT(*) FROM hsn_sac_master;"    -- > 0
       sqlite3 <db-file> "SELECT rowid FROM hsn_sac_master LIMIT 1;" -- rowid_alias exists
  5. Verify the plugin worker file is emitted:
       find dist -name 'pluginRunnerWorker.js'           -- 1 result
       (if using webpack, check the entry is present)
  6. Regression check that Batch 1-6 still pass:
       npx vitest run tests/batch1*.test.ts tests/batch2*.test.ts
                     tests/batch3*.test.ts tests/batch4*.test.ts
                     tests/batch5*.test.ts tests/batch6*.test.ts
     All 293 prior cases must still pass.

Final gate:
  npm run typecheck
  npm test                    -- must run 11 suites, ~323 cases
  npm run build

Post-merge smoke checks (GUI):
  - Open a Purchase voucher with a Freight charge -> Freight ledger leg
    must be DR (Batch 7 polarity fix).
  - Open a Sales voucher with a Freight charge -> Freight ledger leg
    must be CR.
  - HSN search box: type "lapt" -> "Laptop" row appears (prefix match).
  - Install a sample plugin, run it, force a long query if possible ->
    "timed out" status after 3s (worker terminate).
  - Validate a B2C invoice at â‚¹4 Cr turnover with 4-digit HSN -> passes.
  - Validate a B2C invoice at â‚¹6 Cr turnover with 4-digit HSN -> fails
    with RULE_46_HSN_DIGITS.

Report at the end:
  - Which batches merged successfully
  - Which required manual intervention (with details)
  - Total test count and pass rate
  - Migration sequence result (user_version 41, all tables present)
  - Build artefact path and size
  - Smoke test results

If any step fails, STOP and report the exact error with file + line.
Do not auto-fix violations by editing files outside the batch merge.
```

---

## Pre-merge checklist

```bash
# 1. All 7 batch directories present
ls _incoming_batches/batch-1 _incoming_batches/batch-2 _incoming_batches/batch-3 \
   _incoming_batches/batch-4 _incoming_batches/batch-5 _incoming_batches/batch-6 \
   _incoming_batches/batch-7

# 2. All 7 MERGE_PATCH_BATCH_N.md present
for n in 1 2 3 4 5 6 7; do
  test -f "_incoming_batches/batch-$n/MERGE_PATCH_BATCH_${n}.md" \
    && echo "B$n OK" \
    || echo "B$n MISSING"
done

# 3. All 5 migrations present
ls _incoming_batches/batch-2/electron/migrations/037_*.sql \
   _incoming_batches/batch-3/electron/migrations/038_*.sql \
   _incoming_batches/batch-4/electron/migrations/039_*.sql \
   _incoming_batches/batch-5/electron/migrations/040_*.sql \
   _incoming_batches/batch-7/electron/migrations/041_*.sql

# 4. No production .ts/.tsx > 300 lines
find _incoming_batches -name "*.ts" -not -path "*/tests/*" -not -path "*/docs/*" | while read f; do
  lines=$(wc -l < "$f")
  if [ "$lines" -gt 300 ]; then echo "OVER 300: $f ($lines)"; fi
done
```

## Post-merge checklist

```bash
# Schema state
sqlite3 <db-file> "PRAGMA user_version;"              -- 41
sqlite3 <db-file> "PRAGMA foreign_keys;"              -- 1
sqlite3 <db-file> "SELECT name FROM sqlite_master WHERE type='trigger'
  AND name LIKE 'hsn_sac_fts_%';"                     -- 3 rows

# Test totals
npx vitest run 2>&1 | tail -20   -- ~323 passing

# Build + smoke
npm run typecheck
npm test
npm run build
npm run electron:dev
```

## Rollback

Each batch is independently reversible. Batch 7 in particular:

1. Delete all new Batch 7 files listed in `MERGE_PATCH_BATCH_7.md` rollback section.
2. Restore the original files (from `git`) for shims: `chargeDiscountCalculator.ts`, `auditDiffHumanizer.ts`, `gstSetOffEngine.ts`, `gstr2bMatcherEngine.ts`, `itcReversalEngine.ts`, `gstr2bDomainHandlers.ts`, `pluginPromptBuilder.ts`, `statutoryPackImporter.ts`.
3. Remove Batch 7's added company prefs: `rule43Month60Mode`, `rule46B2cHsnDigitsAtSmallAto`, `rule46StrictB2cHsn`.
4. Migration 041 stays in place (additive). Restore from `.bak_v40` if the schema rebuild must be reverted.