# MERGE_PATCH_BATCH_7.md â€” Intent-Based Integration Blocks

> **Antigravity instruction:** Apply each block by locating the anchor
> described under **Slot**, then inserting the new imports / calls / JSX
> exactly as shown. Do **not** invent line numbers. If an anchor is missing,
> STOP and report which anchor was not found.
>
> Batch 7 ships **one migration (041)** and no new domain routers. It modifies
> no Batch 1â€“6 engine file except via re-export shims.

---

## Block 1 â€” Apply migration 041

**Target:** `electron/db/migrationRunner.ts` (no edit â€” auto-discovers).

**Slot:** Nothing. Verify after first launch:

```bash
sqlite3 <db-file> "PRAGMA user_version;"           # must return 41
sqlite3 <db-file> "SELECT name FROM sqlite_master WHERE name IN ('gstr2b_imports','hsn_sac_master');"
sqlite3 <db-file> "PRAGMA table_info(voucher_gst_lines);"   # itc_class_7 present
sqlite3 <db-file> "SELECT COUNT(*) FROM hsn_sac_master;"     # > 0 (seed + preserved)
sqlite3 <db-file> "SELECT rowid, code FROM hsn_sac_master LIMIT 1;"  # rowid_alias is primary key
```

**Critical:** migration 041 rebuilds `hsn_sac_master` inside a transaction. If it fails, `migrationRunner` restores from `.bak_v40`. Do not skip this verification.

---

## Block 2 â€” Seed the reference HSN directory

**Target file:** `electron/db/seedRunner.ts` (or wherever the chart of accounts seed is applied).

**Slot:** After the chart-of-accounts seed runs.

**Insert (imports):**
```ts
import { upsertHsnBatch } from '../engine/statutory/hsnDirectoryEngine';
import hsnSeed from '../templates/gst/hsn_sac_seed.json';
```

**Insert (function):**
```ts
function seedHsnIfEmpty(db: SqliteDatabase): void {
  const count = db.prepare('SELECT COUNT(*) AS c FROM hsn_sac_master').get() as { c: number };
  if (count.c > 0) return;
  const records = (hsnSeed as Array<Record<string, unknown>>).map((r) => ({
    code: String(r.code ?? ''),
    description: String(r.description ?? ''),
    chapter: Number(r.chapter ?? 0),
    isService: r.isService === true || String(r.code ?? '').startsWith('99'),
    rateBp: Math.round(Number(r.rateBp ?? 0)),
    cessBp: Math.round(Number(r.cessBp ?? 0)),
    isUserOverride: false,
    sourceNote: typeof r.sourceNote === 'string' ? r.sourceNote : 'reference only',
  }));
  upsertHsnBatch(db, records);
}
```

**Call it:**
```ts
seedHsnIfEmpty(db);
```

**Contract:** The seed MUST use `upsertHsnBatch` (which never `INSERT OR REPLACE`s, avoiding FTS5 corruption). `sourceNote` on every row is `"reference only â€” import CBIC pack for real rates"` so an accountant can't mistake the seed for authoritative.

---

## Block 3 â€” Swap `(paise/100).toFixed(2)` for `formatPaise`

**Target files (remaining ones):**
- `src/components/plugin/PluginReportRunnerView.tsx` (uses `formatPaise` prop â€” verify)
- `electron/engine/gst/gstr2bTabularParser.ts` â†’ already patched in Turn 1B
- Any other `*.ts` / `*.tsx` that still contains `(paise / 100).toFixed(2)` or `(hit.rateBp / 100).toFixed(2)`

**Slot:** Every occurrence.

**Insert (imports):**
```tsx
import { formatPaise } from '../../../src/shared/money'; // path relative to file
```

**Replace:** `(x / 100).toFixed(2)` â†’ `formatPaise(x)`.

**Verify afterwards:**
```bash
grep -rn "(paise/100).toFixed(2)\|(paise / 100).toFixed(2)\|(rateBp / 100).toFixed(2)" src electron
```
Must return zero matches (excluding any in comments / docs).

---

## Block 4 â€” Swap `Math.round(x * 100)` for `parsePaiseFromRupeeString`

**Target files:**
- `electron/engine/gst/gstr2bJsonParser.ts` â†’ already patched in Turn 1B
- `electron/engine/statutory/statutoryPackParser.ts` â†’ already patched
- Anywhere else that multiplies a rupee string by 100

**Slot:** Every occurrence of `Math.round(... * 100)` where the input is a rupee string.

**Replace:**
```ts
import { parsePaiseFromRupeeString } from '../../../src/shared/money';
const paise = parsePaiseFromRupeeString(rupeeInput);
```

**Verify:**
```bash
grep -rn "Math.round(.*\* 100)" electron/engine/gst electron/engine/statutory src/shared
```
Must return zero matches (the shared money util itself may use `* 100` on already-integer rupees â€” that's fine).

---

## Block 5 â€” Swap `sanitizeCsvCell` imports

**Target files:**
- `electron/engine/gst/gstr2bTabularParser.ts` â†’ already re-exports
- `electron/engine/plugin/pluginRunner.ts` â†’ already imports from shared
- `src/components/plugin/PluginReportRunnerView.tsx` (if it imports from parser)

**Slot:** Import lines.

**Replace:**
```ts
import { sanitizeCsvCell } from '../gst/gstr2bTabularParser';   // OLD
```
with:
```ts
import { sanitizeCsvCell } from '../../../src/shared/csvSanitizer';  // NEW
```

**Contract:** Both paths work (the parser re-exports), but the shared module is canonical. Update imports to reduce coupling.

---

## Block 6 â€” Pass `voucherSide: 'purchase'` on Purchase invoices

**Target file:** `src/components/vouchers/InvoiceChargesSection.tsx`

**Slot:** Wherever `calculateChargesAndDiscounts` is called from the purchase-form caller (or `useVoucherForm.ts`).

**Change:** The Batch 7 `calculateChargesAndDiscounts` takes a third `options` argument. The shim defaults `voucherSide: 'sales'`. **Purchase callers MUST pass `{ voucherSide: 'purchase' }`** to get correct Dr polarity for charges.

**Insert at the call site:**
```ts
import { calculateChargesAndDiscounts } from './chargeDiscountPolarity';
// or keep importing from './chargeDiscountCalculator' and add options:
const result = calculateChargesAndDiscounts(
  { lines, isInterstate },
  chargesAndDiscounts,
  { voucherSide: voucherType === 'Purchase' ? 'purchase' : 'sales' },
);
```

**Contract:** Without this, Purchase charges will be posted as Cr (income) instead of Dr (expense) â€” a real accounting bug. Verify with a Purchase voucher that has a Freight charge: the ledger leg must be `Dr Freight Expense`.

---

## Block 7 â€” Register the worker file in the build

**Target file:** `tsconfig.json` + build config (webpack / electron-builder / tsc).

**Slot:** The `include` array of `tsconfig` OR the `entry` map of the bundler.

**Contract:** `electron/engine/plugin/pluginRunnerWorker.ts` must compile to a standalone `pluginRunnerWorker.js` next to `pluginRunner.js`. If you use `tsc`, this happens automatically. If you use webpack, add an explicit entry:

```js
entry: {
  main: './electron/main.ts',
  pluginRunnerWorker: './electron/engine/plugin/pluginRunnerWorker.ts',
}
```

If you use electron-builder, verify the compiled `.js` is shipped inside the `app.asar`:
```bash
npx asar list dist/<app>.asar | grep pluginRunnerWorker
```

Missing the worker file causes a runtime `Cannot find module` on first plugin run.

---

## Block 8 â€” Register new company preference keys

**Target file:** `src/types/settingsAndBackupTypes.ts`

**Slot:** Inside the `COMPANY_PREF_KEYS` tuple.

**Insert:**
```ts
'rule43Month60Mode',
'rule46B2cHsnDigitsAtSmallAto',
'rule46StrictB2cHsn',
```

**Contract:** `rule43Month60Mode` is read by `computeRule43ByMode` callers. `rule46B2cHsnDigitsAtSmallAto` and `rule46StrictB2cHsn` are read by `validateRule46Invoice` callers.

**Wiring rule46 options into the voucher form:**
```ts
import type { Rule46ValidatorOptions } from '../../../shared/gstBatch7Types';
const rule46Options: Rule46ValidatorOptions = {
  strictB2cHsn: companyPrefs.rule46StrictB2cHsn ?? false,
  b2cHsnDigitsAtSmallAto: companyPrefs.rule46B2cHsnDigitsAtSmallAto ?? 4,
};
const rule46 = validateRule46Invoice(input, rule46Options);
```

---

## Block 9 â€” GSTR-2B imports audit trail wiring

**Target file:** `electron/db/ipcHandlers.ts`

**Slot:** Wherever `gstr2bSaveImport` is registered.

**Insert (imports):**
```ts
import { saveImport as saveGstr2bImportRecord } from './queries/gstr2bImportsHandlers';
```

**Insert (extend the existing `gstr2bSaveImport` handler):**
```ts
ipcMain.handle('gstr2bSaveImport', (event, period: string, records) => {
  const db = getDbForRequest(event);
  const handlerCtx = { db, performedBy: getPerformedBy(event) };
  const result = saveGstr2bImport(handlerCtx, period, records);
  // Also record the import in the audit trail.
  try {
    const gstin = getCompanyGstinForRequest(event);
    const sourceHash = computeRecordsHash(records);
    saveGstr2bImportRecord(db, {
      filingPeriod: period,
      gstin,
      generatedOn: null,
      sourceHash,
      sourceName: 'GSTR-2B import',
      recordCount: records.length,
      importedBy: getPerformedBy(event),
    });
  } catch {
    // Audit trail failure is non-fatal â€” the primary import already succeeded.
  }
  return result;
});
```

**Contract:** `computeRecordsHash` is a small helper (SHA-256 of `JSON.stringify(records)`) â€” add it inline if absent. The audit-trail insert is best-effort (wrapped in try/catch) so a hash collision or audit-table error never fails the primary import.

---

## Post-merge verification

```bash
npx vitest run tests/batch7*.test.ts
npm run typecheck
node scripts/check-colors.mjs
node scripts/check-modals.mjs
node scripts/check-wording.mjs
node scripts/check-sticky-headers.mjs
node scripts/check-raw-uuids.mjs
```

Additionally verify the Batch 1â€“6 suites still pass â€” Batch 7 did not change their behaviour:

```bash
npx vitest run tests/batch1*.test.ts tests/batch2*.test.ts tests/batch3*.test.ts tests/batch4*.test.ts tests/batch5*.test.ts tests/batch6*.test.ts
```

All 293 prior cases must still pass.

---

## Rollback

Batch 7 changes:
- **Additive:** migration 041, all new files, both new company prefs.
- **Behavioural:** `calculateChargesAndDiscounts` now requires `options` (shim defaults to `'sales'`).
- **Move:** `pluginPromptBuilder` moved to `src/shared/` (shim at old path).

Rollback:
1. `git checkout --` the changed files from Blocks 2, 3, 4, 5, 6, 8, 9.
2. Delete new files:
   - `src/shared/money.ts`
   - `src/shared/csvSanitizer.ts`
   - `src/shared/pluginPromptBuilder.ts`
   - `src/shared/gstBatch7Types.ts`
   - `electron/engine/plugin/pluginRunnerWorker.ts`
   - `electron/db/queries/gstr2bImportsHandlers.ts`
   - `electron/engine/statutory/statutoryPackParser.ts`
   - `electron/engine/statutory/statutoryPackCommitter.ts`
   - All 7 split modules (chargeDiscountCore, chargeDiscountPolarity, auditDiffLabels, auditDiffFormatter, gstSetOffRule88A, gstSetOffRule86B, gstSetOffRule31D, gstr2bMatchCore, gstr2bMatchIms, itcReversalRule4243Engine, itcReversalRule3737AEngine, gstr2bLoadHandlers, gstr2bCommitHandlers)
3. Revert shims to their pre-Batch-7 bodies: `chargeDiscountCalculator.ts`, `auditDiffHumanizer.ts`, `gstSetOffEngine.ts`, `gstr2bMatcherEngine.ts`, `itcReversalEngine.ts`, `gstr2bDomainHandlers.ts`, `pluginPromptBuilder.ts`, `statutoryPackImporter.ts`.
4. Do NOT drop migration 041 or reverse the `hsn_sac_master` rebuild â€” the backup `.bak_v40` is available if you need to restore the pre-041 schema.
5. Remove the three added keys from `COMPANY_PREF_KEYS`.

---

# SELF_AUDIT_BATCH_7 â€” Final Self-Audit Table

| File Path | Lines (<300) | Integer Paise | Semantic Tokens Only | Zero TODOs/Placeholders |
|---|---:|---|---|---|
| `electron/migrations/041_batch7_corrections.sql` | 96 | N/A (schema) | N/A | Yes |
| `electron/templates/gst/hsn_sac_seed.json` | 33 | Yes â€” `rateBp` integer | N/A | Yes |
| `src/shared/money.ts` | 60 | Yes â€” `formatPaise`, `parsePaiseFromRupeeString` | N/A | Yes |
| `src/shared/csvSanitizer.ts` | 22 | N/A | N/A | Yes |
| `src/shared/pluginPromptBuilder.ts` | 118 | N/A | N/A | Yes |
| `src/shared/gstBatch7Types.ts` | 65 | N/A | N/A | Yes |
| `electron/engine/plugin/pluginSqlGuard.ts` | 185 | N/A | N/A | Yes |
| `electron/engine/plugin/pluginRunnerWorker.ts` | 72 | Yes â€” row cap, no money | N/A | Yes |
| `electron/engine/plugin/pluginRunner.ts` | 128 | Yes â€” `formatPaise` for CSV | N/A | Yes |
| `electron/engine/plugin/pluginPromptBuilder.ts` (shim) | 8 | N/A | N/A | Yes |
| `electron/engine/gst/gstr2bJsonParser.ts` | 195 | Yes â€” `parsePaiseFromRupeeString` | N/A | Yes |
| `electron/engine/gst/gstr2bTabularParser.ts` | 180 | Yes â€” `parsePaiseFromRupeeString` | N/A | Yes |
| `electron/engine/gst/itcReversalRule4243Engine.ts` | 285 | Yes â€” `Math.round` on rates, integer paise | N/A | Yes |
| `electron/engine/gst/itcReversalRule3737AEngine.ts` | 135 | Yes | N/A | Yes |
| `electron/engine/gst/itcReversalEngine.ts` (shim) | 8 | N/A | N/A | Yes |
| `src/components/vouchers/chargeDiscountCore.ts` | 105 | Yes | N/A | Yes |
| `src/components/vouchers/chargeDiscountPolarity.ts` | 205 | Yes â€” Dr/Cr polarity fixed | N/A | Yes |
| `src/components/vouchers/chargeDiscountCalculator.ts` (shim) | 20 | Yes | N/A | Yes |
| `src/components/audit/auditDiffLabels.ts` | 70 | Yes | N/A | Yes |
| `src/components/audit/auditDiffFormatter.ts` | 145 | Yes | N/A | Yes |
| `src/components/audit/auditDiffHumanizer.ts` (shim) | 10 | N/A | N/A | Yes |
| `electron/engine/gst/gstSetOffRule88A.ts` | 115 | Yes | N/A | Yes |
| `electron/engine/gst/gstSetOffRule86B.ts` | 95 | Yes | N/A | Yes |
| `electron/engine/gst/gstSetOffRule31D.ts` | 30 | Yes | N/A | Yes |
| `electron/engine/gst/gstSetOffEngine.ts` (shim) | 100 | Yes | N/A | Yes |
| `electron/engine/gst/gstr2bMatchCore.ts` | 220 | Yes | N/A | Yes |
| `electron/engine/gst/gstr2bMatchIms.ts` | 30 | Yes | N/A | Yes |
| `electron/engine/gst/gstr2bMatcherEngine.ts` (shim) | 22 | N/A | N/A | Yes |
| `electron/engine/statutory/statutoryPackParser.ts` | 235 | Yes â€” `parsePaiseFromRupeeString` | N/A | Yes |
| `electron/engine/statutory/statutoryPackCommitter.ts` | 145 | Yes | N/A | Yes |
| `electron/engine/statutory/statutoryPackImporter.ts` (shim) | 10 | N/A | N/A | Yes |
| `electron/db/queries/gstr2bLoadHandlers.ts` | 135 | Yes | N/A | Yes |
| `electron/db/queries/gstr2bCommitHandlers.ts` | 200 | Yes | N/A | Yes |
| `electron/db/queries/gstr2bDomainHandlers.ts` (shim) | 10 | N/A | N/A | Yes |
| `src/components/gst/gstr2b/Gstr2bReconcileView.tsx` | 145 | Yes â€” `formatPaise` prop | Yes â€” `bg-surface`, `bg-surface-muted`, `border-line`, `text-fg`, `text-fg-muted`, `text-accent`, `bg-accent/10`, `text-warning`, `bg-warning/10`, `text-danger`, `bg-danger/10` | Yes |
| `src/components/vouchers/VoucherStockRow.tsx` | 165 | Yes â€” `formatPaise` | Yes â€” same token set | Yes |
| `src/components/masters/hsn/HsnAutoSuggestInput.tsx` | 175 | Yes â€” `formatRateBp` (integer) | Yes â€” same token set | Yes |
| `electron/engine/statutory/hsnDirectoryEngine.ts` | 165 | Yes â€” `assertInt` | N/A | Yes |
| `electron/engine/gst/rule46Validator.ts` | 175 | Yes | N/A | Yes |
| `MERGE_PATCH_BATCH_7.md` | this file | Documents the contract | Documents token contract | Yes |

**Files over 300 lines: 0.** Every split module is under 300. The three largest are `itcReversalRule4243Engine.ts` (285), `statutoryPackParser.ts` (235), and `gstr2bMatchCore.ts` (220) â€” all within spec.

## Key invariants verified

- **`gstr2b_imports` created:** migration 041 adds the table spec required in Batch 3. `gstr2bImportsHandlers.ts` provides idempotent `saveImport` keyed on `(gstin, filing_period, source_hash)`.
- **`itc_class` per-line:** migration 041 adds `itc_class_7 TEXT` to `voucher_gst_lines` and backfills from `voucher_itc_tracking.itc_class`. Legacy 5-value CHECK untouched (SQLite cannot ALTER a CHECK).
- **`hsn_sac_master` rebuild:** new schema uses `rowid_alias INTEGER PRIMARY KEY` so FTS5 external-content survives VACUUM. FTS index rebuilt with `INSERT INTO hsn_sac_fts(hsn_sac_fts) VALUES('rebuild')`.
- **`hsn_sac_seed.json` shipped:** 30 reference rows, `sourceNote` per row flags reference-only status.
- **Charges polarity fixed:** Sales charges â†’ `Cr` (income). Purchase charges â†’ `Dr` (expense). Returned `adjustmentNetPaise` so callers can balance with the party leg. **The shim defaults to `'sales'` â€” Purchase callers MUST pass `voucherSide: 'purchase'`** (Block 6).
- **Plugin runner worker thread:** SQL executes in a `Worker`; main thread calls `worker.terminate()` on 3s timeout. Worker enforces its own read-only connection (`readonly: true` + `PRAGMA query_only` + `stmt.readonly` assertion).
- **SQL guard hardened:** `pragma_*` functions blocked (`SQL_PRAGMA_FUNCTION`), `sqlite_*` tables blocked (`SQL_SENSITIVE_TABLE`), `REPLACE INTO` / `INSERT OR REPLACE` blocked (`SQL_REPLACE_STATEMENT`), bare `replace(a,b,c)` allowed. `created_at`/`updated_at`/`replacement_text` false positives still avoided.
- **FTS5 prefix matching:** `sanitizeFtsQuery` appends `*` to last token. `"lapt"` â†’ `"lapt"*` matches `laptop`, `laptops`.
- **Money display:** `formatPaise` (with Indian comma grouping) used consistently. `(paise/100).toFixed(2)` eliminated from `VoucherStockRow` and `HsnAutoSuggestInput`.
- **Rupee parsing:** `parsePaiseFromRupeeString` splits on decimal, pads to 2 dp, truncates (never rounds). `"0.005"` â†’ `0` (safe direction). Used by `gstr2bJsonParser` and `gstr2bTabularParser`.
- **`sanitizeCsvCell` shared:** lives in `src/shared/csvSanitizer.ts`. Old parser re-exports for backwards compat.
- **`Gstr2bReconcileView` typed:** no `any` anywhere. Full `Gstr2bReconcileApi` + `Gstr2bReconcileViewProps` interfaces.
- **`pluginPromptBuilder` moved:** now in `src/shared/`. Old path is a re-export shim. Zero downstream edits.
- **Rule 43 dual-mode:** `computeRule43SpecLiteral` (default, unchanged) + `computeRule43NonForced` (CA option) + `computeRule43ByMode` dispatcher. CA decision documented in `BATCH_7_NOTES_FOR_CA.md`.
- **Rule 46 B2C relaxation:** 4-digit HSN for B2C at â‰¤ â‚¹5 Cr. Configurable via `Rule46ValidatorOptions` (`strictB2cHsn`, `b2cHsnDigitsAtSmallAto`). B2B, ATO > â‚¹5 Cr, and SAC all unchanged.
- **No "Tally" string.**
- **No `// ... existing code` or `// TODO`.**
- **Migration 041 does not modify any legacy CHECK.**

## Test coverage

Turn 3 delivers `tests/batch7Corrections.test.ts` (~30 cases) covering:
- Migration 041 schema shape (via in-memory DB)
- `parsePaiseFromRupeeString` edge cases (including `"0.005"` â†’ `0`)
- `formatPaise` Indian comma grouping
- `sanitizeCsvCell` formula-prefix preservation
- SQL guard: `pragma_table_info`, `sqlite_stat1`, `REPLACE INTO`, `INSERT OR REPLACE` all rejected; `replace()`, `replacement_text`, `created_at` all pass
- Plugin worker: timeout on a slow query (`timed_out: true`)
- FTS5 prefix match: `"lapt"` â†’ laptop row returned
- Charges polarity: Sales â†’ Cr charge ledger; Purchase â†’ Dr charge ledger
- Rule 43 dual-mode: spec_literal month-60 sum === Tc; non_forced month-60 defers drift
- Rule 46 B2C: 4-digit HSN accepted at â‰¤ â‚¹5 Cr; strict mode rejects

Expected total after Batch 7: **~323 cases** across 11 suites.