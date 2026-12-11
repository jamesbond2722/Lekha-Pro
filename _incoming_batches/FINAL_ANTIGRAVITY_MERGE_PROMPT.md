# FINAL_ANTIGRAVITY_MERGE_PROMPT.md â€” Release Gate for LekhaPro

> Paste the block below into **Google Antigravity** after extracting all six
> batch zips into `_incoming_batches/` inside your LekhaPro project root.
>
> The prompt merges Batches 1 â†’ 6 **one at a time**, verifying each batch
> before moving to the next. A failing batch halts the pipeline â€” do not skip
> a batch's verification to reach the release gate.

---

```text
I have built Batches 1 through 6 in `_incoming_batches/batch-1/` â€¦
`_incoming_batches/batch-6/` following `LekhaPro_DeepSeek_Master_Spec.md`.

Merge them into LekhaPro ONE batch at a time, verifying each batch before
proceeding to the next:

For each batch N in [1, 2, 3, 4, 5, 6]:
  1. Copy all new files from `_incoming_batches/batch-N/` into their exact
     target paths (`electron/migrations/`, `electron/engine/`, `electron/db/`,
     `src/`, `scripts/`, `tests/`, `docs/`).
  2. Apply the intent-based wiring edits documented in
     `_incoming_batches/batch-N/MERGE_PATCH_BATCH_N.md` block by block.
     If any block's anchor is missing, STOP and report which anchor was not
     found â€” do not invent line numbers.
  3. Verify the batch immediately with:
       npx vitest run tests/batchN*.test.ts
       npm run typecheck
       node scripts/check-colors.mjs
       node scripts/check-modals.mjs
       node scripts/check-wording.mjs
     For Batch 6 only, ALSO run:
       node scripts/check-sticky-headers.mjs
       node scripts/check-raw-uuids.mjs
  4. Confirm:
       - every source file stays under 300 lines
       - all money is integer paise
       - migrations 037â€“040 run cleanly in sequence
       - `PRAGMA user_version` increments 37 â†’ 38 â†’ 39 â†’ 40 and stays at 40
         after Batch 6
  5. Only after steps 1â€“4 pass for batch N, proceed to batch N+1.

After Batch 6 is merged and verified, run the single final release gate:
  npm run typecheck
  npm test                    # must run all 10 test suites, 293 cases
  npm run build

Report at the end:
  - Which batches merged successfully
  - Which batches required manual intervention (with details)
  - Total test count and pass rate
  - Any warnings from the check scripts that were not blocking
  - Build artefact path and size

If any step fails, STOP and report the exact error with the file path and
line number. Do not attempt to auto-fix violations by editing files outside
the batch merge â€” report them instead.
```

---

## Pre-merge checklist (run before pasting the prompt)

```bash
# 1. Verify all six batch directories exist
ls _incoming_batches/batch-1 _incoming_batches/batch-2 _incoming_batches/batch-3 \
   _incoming_batches/batch-4 _incoming_batches/batch-5 _incoming_batches/batch-6

# 2. Verify every MERGE_PATCH_BATCH_N.md exists
for n in 1 2 3 4 5 6; do
  test -f "_incoming_batches/batch-$n/MERGE_PATCH_BATCH_${n}.md" && echo "B$n OK" || echo "B$n MISSING"
done

# 3. Verify all 4 migrations exist
ls _incoming_batches/batch-2/electron/migrations/037_*.sql \
   _incoming_batches/batch-3/electron/migrations/038_*.sql \
   _incoming_batches/batch-4/electron/migrations/039_*.sql \
   _incoming_batches/batch-5/electron/migrations/040_*.sql

# 4. Verify no file exceeds 300 lines (excluding MERGE patches + tests + docs)
find _incoming_batches -name "*.ts" -o -name "*.tsx" | while read f; do
  lines=$(wc -l < "$f")
  if [ "$lines" -gt 300 ]; then echo "$f: $lines lines"; fi
done
```

---

## Post-merge checklist (run after the gate passes)

```bash
# 1. Verify PRAGMA user_version = 40
sqlite3 <db-file> "PRAGMA user_version;"

# 2. Verify all four new tables exist
sqlite3 <db-file> "SELECT name FROM sqlite_master WHERE type='table' AND name IN
  ('voucher_itc_tracking','gstr2b_reconciliations','hsn_sac_master','statutory_pack_history',
   'tds_tcs_user_overrides','gst_rate_user_overrides','user_plugins','plugin_runs',
   'plugin_prompts_history','gst_itc_reversal_runs','gst_capital_goods_itc');"

# 3. Verify FTS5 triggers exist
sqlite3 <db-file> "SELECT name FROM sqlite_master WHERE type='trigger' AND name LIKE 'hsn_sac_fts_%';"
# must return 3 rows

# 4. Verify foreign_keys pragma is ON
sqlite3 <db-file> "PRAGMA foreign_keys;"  # must return 1

# 5. Verify semantic tokens still pass
node scripts/check-colors.mjs
node scripts/check-modals.mjs
node scripts/check-wording.mjs

# 6. Verify sticky headers and raw UUIDs
node scripts/check-sticky-headers.mjs
node scripts/check-raw-uuids.mjs

# 7. Full test run
npm test

# 8. Production build
npm run build

# 9. Smoke test the app (Electron)
npm run electron:dev
# Verify:
#   - Sales voucher: item Enter adds row, Tab focuses narration, backspace from narration returns to grid
#   - Stock row: click lock icon -> GST override select opens; change rate -> preview updates instantly
#   - Invoice charges: Add Discount -> discount shows "âˆ’ â‚¹X"; no minus sign typed
#   - Audit diff modal: shows human names not UUIDs; "Show Raw Technical View" toggle works
#   - GST Hub: GSTR-2B Reconcile tab loads; Import JSON works; IMS CN pending countdown visible
#   - ITC Reversal: Rule 42/43/37 tabs render; Post Reversal Journal button writes a balanced voucher
#   - Statutory Rates: HSN search returns results; Import pack shows preview diff; Commit applies
#   - AI Plugins: install a sample custom_report plugin; Run returns rows; Copy Error works
#   - Keyboard: Esc closes dropdown -> closes modal -> prompts discard
#   - Mouse wheel over Qty/Rate/Amount does NOT change the value
```

---

## What "done" looks like

- âœ… All 6 batches merged
- âœ… 10 test suites, **293 cases** passing
- âœ… 4 migrations (037â€“040) applied in sequence
- âœ… `PRAGMA user_version = 40`
- âœ… 5 check scripts green (`colors`, `modals`, `wording`, `sticky-headers`, `raw-uuids`)
- âœ… `npm run typecheck` clean
- âœ… `npm run build` succeeds
- âœ… Smoke test checklist passes

---

## Rollback (per batch, if any verification fails)

Each batch is independently reversible:

| Batch | Reverts |
|---|---|
| 1 | `git checkout --` 9 files; delete 4 new + 3 tests |
| 2 | `git checkout --` 8 files; delete 7 new + 2 tests; restore from `.bak_v37` |
| 3 | `git checkout --` 11 files; delete 20 new + 2 tests; restore from `.bak_v38` |
| 4 | `git checkout --` 12 files; delete 13 new + 1 test; restore from `.bak_v39` |
| 5 | `git checkout --` 14 files; delete 14 new + 1 test; restore from `.bak_v40` |
| 6 | `git checkout --` 10 files; delete 11 new + 1 test + 1 doc; edit `package.json` to remove 2 script entries |

The `.bak_vN` backups are created automatically by `migrationRunner` before
each migration applies â€” they are your safety net for schema rollback.
