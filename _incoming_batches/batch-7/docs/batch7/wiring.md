# Batch 7 wiring notes

## Deferred to Turn 2B (behavioural)

- **Rule 43 dual-mode** â€” `computeRule43NonForced()` will be added alongside
  the existing `computeRule43()` (spec-literal). Gated by a new company pref
  `rule43Month60Mode: "spec_literal" | "non_forced"`. Default `"spec_literal"`
  preserves Batch 3 behaviour. Your CA picks.
- **Rule 46 B2C HSN relaxation** â€” 4 digits for B2C â‰¤ â‚¹5 Cr (currently 6).
  Will be applied in Turn 2B to `rule46Validator.ts`.

## Applied in Turn 1B

- `pluginSqlGuard.ts` â€” `pragma_*` functions, `sqlite_*` tables blocked;
  `replace()` string function allowed.
- `pluginRunner.ts` â€” worker_thread for SQL; `worker.terminate()` on timeout.
- `hsnDirectoryEngine.ts` â€” FTS5 prefix match on last token.
- `gstr2bJsonParser.ts` / `gstr2bTabularParser.ts` â€” `parsePaiseFromRupeeString`.
- `HsnAutoSuggestInput.tsx` â€” `formatRateBp` (no `(bp/100).toFixed(2)`).
- `VoucherStockRow.tsx` â€” `formatPaise` for amount display.

## Callsite wiring still needed after merge

Grep for `(paise/100).toFixed(2)` and `Math.round(*100)` across the repo.
Replace with `formatPaise` and `parsePaiseFromRupeeString` respectively. The
five known callsites are:
  - `src/components/vouchers/VoucherStockRow.tsx`        â€” done
  - `src/components/masters/hsn/HsnAutoSuggestInput.tsx` â€” done
  - `src/components/plugin/PluginReportRunnerView.tsx`   â€” TODO (uses formatPaise prop already)
  - `electron/engine/gst/gstr2bJsonParser.ts`            â€” done
  - `electron/engine/gst/gstr2bTabularParser.ts`         â€” done

## Worker path caveat

`pluginRunner.ts` computes `WORKER_PATH = resolve(__dirname, 'pluginRunnerWorker.js')`.
If your tsc/electron-builder emits to a different directory, adjust
`WORKER_PATH` to match the emitted file location. `__dirname` inside a
compiled Electron main-process file resolves to the compiled output dir, so
in a standard `tsc` setup no adjustment is needed.

## Adding the two new files to the build

`pluginRunnerWorker.ts` MUST be emitted as a separate JS file (not bundled
into `pluginRunner.js`). If you use webpack / esbuild, add an explicit entry:

```js
entry: {
  main: './electron/main.ts',
  pluginRunnerWorker: './electron/engine/plugin/pluginRunnerWorker.ts',
}
```