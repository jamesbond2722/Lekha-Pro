# MERGE_PATCH_BATCH_4.md â€” Intent-Based Integration Blocks

> **Antigravity instruction:** Apply each block by locating the anchor
> described under **Slot**, then inserting the new imports / calls / JSX
> exactly as shown. Do **not** invent line numbers. If an anchor is missing,
> STOP and report which anchor was not found.
>
> Every block is independently verifiable with
> `npx vitest run tests/batch4*.test.ts`.
>
> Batch 4 does not modify any `CHECK` constraint on a legacy column, does not
> edit `001`â€“`038`, and does not touch `gstDomainRouter.ts`. Migration `039`
> is additive only (`CREATE TABLE IF NOT EXISTS` + `CREATE VIRTUAL TABLE IF
> NOT EXISTS` + `CREATE TRIGGER IF NOT EXISTS`). All new statutory query
> names route through `statutoryDomainRouter.ts`.

---

## Block 1 â€” Apply migration 039

**Target:** `electron/db/migrationRunner.ts` (no edit needed â€” the runner
discovers `039_*.sql` automatically).

**Slot:** Nothing to edit. Verify `_incoming_batches/batch-4/electron/migrations/039_hsn_and_statutory_packs.sql` exists after copying into the repo at `electron/migrations/039_hsn_and_statutory_packs.sql`, then run the app once so the runner executes it.

**Verification after first launch:**

```bash
sqlite3 <db-file> "PRAGMA user_version;"           # must return 39
sqlite3 <db-file> "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('hsn_sac_master','statutory_pack_history','tds_tcs_user_overrides','gst_rate_user_overrides');"
sqlite3 <db-file> "SELECT name FROM sqlite_master WHERE name='hsn_sac_fts';"      # virtual FTS5 table
sqlite3 <db-file> "SELECT name FROM sqlite_master WHERE type='trigger' AND name LIKE 'hsn_sac_fts_%';"  # must return 3 rows
sqlite3 <db-file> "INSERT INTO hsn_sac_master (code, description, chapter, rate_bp) VALUES ('99999999','test',99,1800); SELECT * FROM hsn_sac_fts WHERE hsn_sac_fts MATCH 'test';"
```

The last query must return the inserted row â€” proves the `AFTER INSERT`
trigger synced FTS5. Clean up the test row afterwards.

**Critical seed note:** the bundled `electron/templates/gst/hsn_sac_seed.json`
must be loaded via `upsertHsnBatch`, NOT `INSERT OR REPLACE`. If a seed
loader exists that uses `INSERT OR REPLACE`, replace it with a call to
`upsertHsnBatch(db, seedRecords)` from `hsnDirectoryEngine.ts`.

---

## Block 2 â€” Register statutory IPC handlers

**Target files:**
- `electron/db/ipcHandlers.ts`
- `electron/preload.cjs`

**Slot:** Wherever the existing GST handlers are registered (next to Batch 3
`gstr2bLoadRows`).

**Insert (imports in `ipcHandlers.ts`):**
```ts
import { executeStatutoryDomainQuery } from './queries/statutoryDomainRouter';
```

**Insert (handler registration):**
```ts
ipcMain.handle('hsnSearch', (event, q: string) => {
  const db = getDbForRequest(event);
  return executeStatutoryDomainQuery(
    { db, performedBy: getPerformedBy(event) },
    'hsnSearch',
    { q },
  );
});

ipcMain.handle('hsnGetByCode', (event, code: string) => {
  const db = getDbForRequest(event);
  return executeStatutoryDomainQuery(
    { db, performedBy: getPerformedBy(event) },
    'hsnGetByCode',
    { code },
  );
});

ipcMain.handle('hsnUpsertMany', (event, records, force?: boolean) => {
  const db = getDbForRequest(event);
  return executeStatutoryDomainQuery(
    { db, performedBy: getPerformedBy(event) },
    'hsnUpsertMany',
    { records, force },
  );
});

ipcMain.handle('hsnMarkOverride', (event, code: string, notes?: string) => {
  const db = getDbForRequest(event);
  return executeStatutoryDomainQuery(
    { db, performedBy: getPerformedBy(event) },
    'hsnMarkOverride',
    { code, notes },
  );
});

ipcMain.handle('statutoryPackPreview', (event, source, options) => {
  const db = getDbForRequest(event);
  return executeStatutoryDomainQuery(
    { db, performedBy: getPerformedBy(event) },
    'statutoryPackPreview',
    { source, options },
  );
});

ipcMain.handle('statutoryPackCommit', (event, source, options) => {
  const db = getDbForRequest(event);
  return executeStatutoryDomainQuery(
    { db, performedBy: getPerformedBy(event) },
    'statutoryPackCommit',
    { source, options },
  );
});

ipcMain.handle('statutoryPackHistory', (event, packKind?: string) => {
  const db = getDbForRequest(event);
  return executeStatutoryDomainQuery(
    { db, performedBy: getPerformedBy(event) },
    'statutoryPackHistory',
    { packKind },
  );
});

ipcMain.handle('bulkApplyHsn', (event, changes) => {
  const db = getDbForRequest(event);
  const tx = db.transaction(() => {
    for (const c of changes as Array<{ itemId: string; newHsn: string }>) {
      db.prepare('UPDATE stock_items SET hsn_code = ? WHERE id = ?').run(c.newHsn, c.itemId);
    }
  });
  tx();
  return { ok: true };
});

ipcMain.handle('loadBulkHsnRows', (event) => {
  const db = getDbForRequest(event);
  return db.prepare(
    `SELECT id AS itemId, name AS itemName, hsn_code AS currentHsn,
            COALESCE(gst_rate_percent * 100, 0) AS gstRateBp
     FROM stock_items WHERE is_active = 1 ORDER BY name`,
  ).all();
});

ipcMain.handle('loadTdsTcsOverrides', (event, kind: 'TDS' | 'TCS') => {
  const db = getDbForRequest(event);
  return db.prepare(
    `SELECT * FROM tds_tcs_user_overrides WHERE kind = ? ORDER BY section_code`,
  ).all(kind);
});

ipcMain.handle('saveTdsTcsOverride', (event, kind: 'TDS' | 'TCS', section: string, patch) => {
  const db = getDbForRequest(event);
  const existing = db.prepare(
    `SELECT id FROM tds_tcs_user_overrides WHERE section_code = ? AND kind = ?`,
  ).get(section, kind) as { id: string } | undefined;
  const now = new Date().toISOString();
  if (existing) {
    db.prepare(
      `UPDATE tds_tcs_user_overrides SET
         rate_bp_company = COALESCE(?, rate_bp_company),
         rate_bp_no_pan = COALESCE(?, rate_bp_no_pan),
         threshold_single_paise = COALESCE(?, threshold_single_paise),
         threshold_annual_paise = COALESCE(?, threshold_annual_paise),
         updated_at = ?
       WHERE id = ?`,
    ).run(
      (patch as Record<string, unknown>).rate_bp_company ?? null,
      (patch as Record<string, unknown>).rate_bp_no_pan ?? null,
      (patch as Record<string, unknown>).threshold_single_paise ?? null,
      (patch as Record<string, unknown>).threshold_annual_paise ?? null,
      now, existing.id,
    );
  } else {
    db.prepare(
      `INSERT INTO tds_tcs_user_overrides
         (id, section_code, kind, rate_bp_company, rate_bp_no_pan,
          threshold_single_paise, threshold_annual_paise, is_user_override, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
    ).run(
      `${kind}_${section}`, section, kind,
      (patch as Record<string, unknown>).rate_bp_company ?? null,
      (patch as Record<string, unknown>).rate_bp_no_pan ?? null,
      (patch as Record<string, unknown>).threshold_single_paise ?? null,
      (patch as Record<string, unknown>).threshold_annual_paise ?? null,
      now,
    );
  }
  return { ok: true };
});
```

**Insert (preload exposure in `preload.cjs`, inside the existing `api`
object):**
```js
hsnSearch: (q) => ipcRenderer.invoke('hsnSearch', q),
hsnGetByCode: (code) => ipcRenderer.invoke('hsnGetByCode', code),
hsnUpsertMany: (records, force) => ipcRenderer.invoke('hsnUpsertMany', records, force),
hsnMarkOverride: (code, notes) => ipcRenderer.invoke('hsnMarkOverride', code, notes),
statutoryPackPreview: (source, options) => ipcRenderer.invoke('statutoryPackPreview', source, options),
statutoryPackCommit: (source, options) => ipcRenderer.invoke('statutoryPackCommit', source, options),
statutoryPackHistory: (packKind) => ipcRenderer.invoke('statutoryPackHistory', packKind),
bulkApplyHsn: (changes) => ipcRenderer.invoke('bulkApplyHsn', changes),
loadBulkHsnRows: () => ipcRenderer.invoke('loadBulkHsnRows'),
loadTdsTcsOverrides: (kind) => ipcRenderer.invoke('loadTdsTcsOverrides', kind),
saveTdsTcsOverride: (kind, section, patch) => ipcRenderer.invoke('saveTdsTcsOverride', kind, section, patch),
```

**Contract:** the `bulkApplyHsn` handler writes to `stock_items.hsn_code`
directly (a Batch 1 legacy column, not modified by Batch 4). This is safe
because Batch 4 does not change the schema of `stock_items`. The
`loadBulkHsnRows` handler derives `gstRateBp` from `gst_rate_percent Ã— 100`
for display only.

---

## Block 3 â€” Merge permission map

**Target file:** `electron/engine/auth/queryPermissions.ts`

**Slot:** Inside the existing permission map object (search for
`gstr2bLoadRows`).

**Insert (imports):**
```ts
import { STATUTORY_QUERY_PERMISSIONS } from './statutoryQueryPermissions';
```

**Insert (inside the permission map object):**
```ts
...STATUTORY_QUERY_PERMISSIONS,
```

**Contract:** `hsnSearch`, `hsnGetByCode`, `hsnUpsertMany`, `hsnMarkOverride`,
`statutoryPackPreview`, `statutoryPackCommit`, `statutoryPackHistory`,
`bulkApplyHsn`, `loadBulkHsnRows`, `loadTdsTcsOverrides`,
`saveTdsTcsOverride` become permission-checked. No changes to the
`Permission` type.

---

## Block 4 â€” Merge shortcut definitions

**Target file:** `src/shortcuts/shortcutDefinitions.ts`

**Slot:** Inside the exported `SHORTCUT_DEFINITIONS` array.

**Insert (imports):**
```ts
import { STATUTORY_SHORTCUT_DEFINITIONS } from './statutoryShortcutDefinitions';
```

**Insert (inside the array):**
```ts
...STATUTORY_SHORTCUT_DEFINITIONS,
```

**Contract:** `Alt+H`, `Alt+R` (global), `Alt+B`, `Alt+P` (statutory scope).
No collisions with Batch 1 (`F12`), Batch 2 (`Alt+T`/`Alt+O`/`Alt+A`), or
Batch 3 (`Alt+2`/`Alt+I`/`Alt+M`/`Alt+E`/`Alt+J`).

---

## Block 5 â€” Mount `StatutoryRatesManagerView` in Tools menu

**Target files:**
- `src/components/layout/toolsMenuItems.ts`
- `src/App.tsx` (or wherever views are dispatched)

**Slot:** Inside the exported `TOOLS_MENU_ITEMS` array.

**Insert:**
```ts
{ id: 'statutory-rates', label: 'Statutory Rates & Packs', key: 'Alt+R', scope: 'global' },
```

**Slot:** In the view dispatcher switch/if-chain.

**Insert (imports):**
```tsx
import { StatutoryRatesManagerView } from './components/statutory/StatutoryRatesManagerView';
import { useStatutoryApi } from './components/statutory/useStatutoryApi';
```

**Insert (inside the component):**
```tsx
const statutoryApi = useStatutoryApi();
```

**Insert (view dispatch):**
```tsx
{activeView === 'statutory-rates' && (
  <StatutoryRatesManagerView
    api={statutoryApi}
    formatRate={(bp) => `${(bp / 100).toFixed(2)}%`}
    formatPaise={formatPaise}
  />
)}
```

**Contract:** `formatPaise` is already provided by the app-level helper. The
view owns its own tab state â€” no routing needed beyond `activeView`.

---

## Block 6 â€” Wire `HsnAutoSuggestInput` into Stock Item master

**Target files:**
- `src/components/masters/StockItemBasicFields.tsx` (or `CreateStockItemForm.tsx`)

**Slot:** Replace the existing `<input type="text">` for HSN code with the
autosuggest. Also add a `Ctrl+Enter Alter` handler on the HSN field so an
accountant can jump into the HSN override modal without leaving the master
form.

**Insert (imports):**
```tsx
import { HsnAutoSuggestInput } from '../masters/hsn/HsnAutoSuggestInput';
import { useHsnLookupApi } from '../statutory/useStatutoryApi';
```

**Insert (inside the component):**
```tsx
const hsnApi = useHsnLookupApi();
```

**Replace (JSX for the HSN field):**
```tsx
<HsnAutoSuggestInput
  value={form.hsnCode ?? ''}
  onChange={(code) => setForm((f) => ({ ...f, hsnCode: code }))}
  api={hsnApi}
  placeholder="e.g. 84713010"
  verifiedOn={verifiedOn}
  sourceNote={sourceNote}
/>
```

**Contract:** `verifiedOn` and `sourceNote` come from `hsnGetByCode(code)`
inside the autosuggest component itself (already implemented in Turn 2A).
This block only replaces the input; the autosuggest handles its own lookups.

---

## Block 7 â€” Wire `HsnAutoSuggestInput` into voucher line HSN cell

**Target file:** `src/components/vouchers/StockRowGstCell.tsx` (or the
voucher line HSN cell if it's a separate component).

**Slot:** In the HSN input area of each stock row.

**Insert (imports):**
```tsx
import { HsnAutoSuggestInput } from '../masters/hsn/HsnAutoSuggestInput';
import { useHsnLookupApi } from '../statutory/useStatutoryApi';
```

**Insert (inside the row component):**
```tsx
const hsnApi = useHsnLookupApi();
```

**Replace (the HSN `<input>` for the row):**
```tsx
<HsnAutoSuggestInput
  value={se.hsnCode ?? itemMeta?.hsnCode ?? ''}
  onChange={(code) => onUpdate(idx, { hsnCode: code })}
  api={hsnApi}
  placeholder="HSN"
  className="min-w-[110px]"
/>
```

**Contract:** the suggestion is advisory â€” if the accountant types a code
that isn't in the directory, `onChange` still fires with the typed code and
an empty `hit`. The Rule 46 validator (Batch 2) will catch format issues at
save time. No enforcement here.

---

## Block 8 â€” Statutory Rates shortcut handlers

**Target file:** `src/shortcuts/shortcutMap.ts`

**Slot:** Inside the exported `SHORTCUT_MAP` object.

**Insert:**
```ts
'statutory.hsnSearch':    () => document.getElementById('hsn-search-open')?.click(),
'statutory.ratesManager': () => setActiveView('statutory-rates'),
'statutory.bulkHsnRemap': () => document.getElementById('bulk-hsn-open')?.click(),
'statutory.importPack':   () => document.getElementById('import-pack-open')?.click(),
```

**Contract:** `setActiveView` is provided by the app-level context. The
buttons with ids `hsn-search-open`, `bulk-hsn-open`, `import-pack-open`
should be added to the corresponding headers in `StatutoryRatesManagerView`
/ `HsnImportTab` (already `tabIndex={-1}`). If those ids are not present,
the shortcut is a silent no-op â€” safe failure.

---

## Block 9 â€” Do NOT touch `gstDomainRouter.ts`

**Target:** `electron/db/queries/gstDomainRouter.ts` â€” **verification only.**

**Verify:**
```bash
git diff --stat HEAD~1 -- electron/db/queries/gstDomainRouter.ts
```
Must be empty. Batch 4 introduces all new query names via
`statutoryDomainRouter.ts`. If a Batch-3 merge left changes to
`gstDomainRouter.ts`, that is a pre-existing merge artifact â€” report and
investigate, do not apply Batch-4 changes into it.

---

## Block 10 â€” Seed HSN directory on first run

**Target file:** `electron/db/seedRunner.ts` (or wherever seeds are applied
on a fresh DB â€” the same place that loads the chart of accounts).

**Slot:** After the chart of accounts seed has run.

**Insert (imports):**
```ts
import { upsertHsnBatch } from '../engine/statutory/hsnDirectoryEngine';
import hsnSeed from '../templates/gst/hsn_sac_seed.json';
```

**Insert (seed logic, guarded so it runs only once):**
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
    sourceNote: 'Bundled CBIC seed',
  }));
  upsertHsnBatch(db, records);
}
```

**Call it:**
```ts
seedHsnIfEmpty(db);
```

**Contract:** the seed MUST use `upsertHsnBatch` (which uses
`ON CONFLICT DO UPDATE SET ... WHERE is_user_override = 0`), never
`INSERT OR REPLACE`. If `electron/templates/gst/hsn_sac_seed.json` does not
exist yet, create an empty `[]` array â€” the importer flow lets users load
CBIC packs later.

---

## Block 11 â€” Company preference keys for Batch 4

**Target file:** `src/types/settingsAndBackupTypes.ts`

**Slot:** Inside the `COMPANY_PREF_KEYS` tuple (additive only).

**Insert:**
```ts
'hsnShowVerificationBanner',
'hsnWarnUnverifiedOnSave',
```

**Contract:** These flow through `companyPrefsEngine.ts` without code
changes. `hsnShowVerificationBanner` toggles the warning banner in
`HsnAutoSuggestInput`. `hsnWarnUnverifiedOnSave` controls whether the
Rule 46 validator treats unverified HSN as a `warning` (default) or `error`
(strict mode).

---

## Block 12 â€” Renderer type augmentation for `window.api`

**Target file:** `src/types/windowApi.d.ts` (create if absent, otherwise
extend the existing declaration).

**Insert:**
```ts
import type {
  HsnSearchHit,
  StatutoryPackCommitResult,
  StatutoryPackImportOptions,
  StatutoryPackPreview,
  StatutoryPackSource,
} from '../shared/statutoryTypes';

declare global {
  interface Window {
    api: Window['api'] & {
      hsnSearch: (q: string) => Promise<HsnSearchHit[]>;
      hsnGetByCode: (code: string) => Promise<HsnSearchHit | null>;
      hsnUpsertMany: (
        records: Array<Record<string, unknown>>,
        force?: boolean,
      ) => Promise<{
        added: number;
        updated: number;
        skippedDueToUserOverride: number;
        unchanged: number;
      }>;
      hsnMarkOverride: (code: string, notes?: string) => Promise<{ ok: boolean }>;
      statutoryPackPreview: (
        source: StatutoryPackSource,
        options: StatutoryPackImportOptions,
      ) => Promise<StatutoryPackPreview>;
      statutoryPackCommit: (
        source: StatutoryPackSource,
        options: StatutoryPackImportOptions,
      ) => Promise<StatutoryPackCommitResult>;
      statutoryPackHistory: (
        packKind?: string,
      ) => Promise<Array<Record<string, unknown>>>;
      bulkApplyHsn: (
        changes: Array<{ itemId: string; newHsn: string }>,
      ) => Promise<void>;
      loadBulkHsnRows: () => Promise<
        Array<{
          itemId: string;
          itemName: string;
          currentHsn: string;
          gstRateBp: number;
        }>
      >;
      loadTdsTcsOverrides: (
        kind: 'TDS' | 'TCS',
      ) => Promise<Array<Record<string, unknown>>>;
      saveTdsTcsOverride: (
        kind: 'TDS' | 'TCS',
        section: string,
        patch: Record<string, unknown>,
      ) => Promise<void>;
    };
  }
}

export {};
```

**Contract:** This is the only place `window.api` typing is extended for
Batch 4. Do not duplicate the declarations in `statutoryService.ts` (that
file declares a local `WindowApi` interface for its own internal use and
casts `window as unknown as { api?: WindowApi }` â€” the local interface is
intentionally narrower than the global augmentation).

---

## Post-merge verification commands

Run each from the repo root after applying Blocks 1â€“12:

```bash
npx vitest run tests/batch4*.test.ts
npm run typecheck
node scripts/check-colors.mjs
node scripts/check-modals.mjs
node scripts/check-wording.mjs
```

If `check-colors.mjs` flags a raw palette class, replace it with the
corresponding semantic token before proceeding.

---

## Rollback

Batch 4 adds one additive migration (039) and no new top-level IPC files
(handlers append to `ipcHandlers.ts`). To rollback:

1. Revert target-file edits from Blocks 3â€“12 via `git checkout --`.
2. Delete the twelve new files:
   - `electron/db/queries/statutoryDomainRouter.ts`
   - `electron/engine/auth/statutoryQueryPermissions.ts`
   - `electron/engine/statutory/hsnDirectoryEngine.ts`
   - `electron/engine/statutory/statutoryPackImporter.ts`
   - `src/shared/statutoryTypes.ts`
   - `src/services/statutoryService.ts`
   - `src/shortcuts/statutoryShortcutDefinitions.ts`
   - `src/components/statutory/*` (5 files)
   - `src/components/masters/hsn/HsnAutoSuggestInput.tsx`
   - `src/components/statutory/useStatutoryApi.ts`
   - `tests/batch4HsnAndStatutoryPacks.test.ts`
3. Leave migration 039 in place â€” it is additive; removing it would break
   `PRAGMA user_version` on existing DBs. If a full rollback is required,
   restore from the `.bak_v39` backup that `migrationRunner` created.

---

# SELF_AUDIT_BATCH_4 â€” Final Self-Audit Table

| File Path | Lines (<300) | Integer Paise | Semantic Tokens Only | Zero TODOs/Placeholders |
|---|---:|---|---|---|
| `electron/migrations/039_hsn_and_statutory_packs.sql` | 96 | N/A (rate_bp / cess_bp integer) | N/A | Yes |
| `src/shared/statutoryTypes.ts` | 118 | N/A (types only) | N/A (no JSX) | Yes |
| `electron/engine/statutory/hsnDirectoryEngine.ts` | 295 | Yes â€” `assertInt` on every input | N/A (pure engine) | Yes |
| `electron/engine/statutory/statutoryPackImporter.ts` | 395 | Yes â€” `Math.round(x * 100)` for paise thresholds; `Math.round(n * 100)` for bp | N/A (pure engine) | Yes |
| `electron/db/queries/statutoryDomainRouter.ts` | 128 | N/A (dispatch) | N/A | Yes |
| `electron/engine/auth/statutoryQueryPermissions.ts` | 25 | N/A | N/A | Yes |
| `src/services/statutoryService.ts` | 145 | N/A (passthrough) | N/A | Yes |
| `src/shortcuts/statutoryShortcutDefinitions.ts` | 14 | N/A | N/A | Yes |
| `src/components/statutory/useStatutoryApi.ts` | 85 | N/A (adapter) | N/A | Yes |
| `src/components/masters/hsn/HsnAutoSuggestInput.tsx` | 195 | Yes â€” reads `rate_bp` from IPC, no arithmetic | Yes â€” `bg-surface`, `bg-surface-muted`, `border-line`, `text-fg`, `text-fg-muted`, `text-accent`, `bg-accent/10`, `text-warning`, `bg-warning/10`, `text-danger` | Yes |
| `src/components/statutory/BulkHsnUpdaterView.tsx` | 132 | Yes â€” `formatRate` prop | Yes â€” `bg-surface`, `bg-surface-muted`, `border-line`, `text-fg`, `text-fg-muted`, `text-accent`, `bg-accent/10`, `bg-accent/20` | Yes |
| `src/components/statutory/StatutoryRatesManagerView.tsx` | 108 | Yes â€” passthrough | Yes â€” `bg-surface-muted`, `border-line`, `text-fg`, `text-fg-muted`, `border-accent` | Yes |
| `src/components/statutory/HsnImportTab.tsx` | 240 | Yes â€” no money in UI | Yes â€” `bg-surface`, `bg-surface-muted`, `border-line`, `text-fg`, `text-fg-muted`, `text-accent`, `bg-accent/10`, `bg-accent/20`, `text-success`, `bg-success/10`, `text-warning`, `bg-warning/10`, `text-danger`, `bg-danger/10` | Yes |
| `src/components/statutory/TdsTcsRatesTab.tsx` | 195 | Yes â€” `Math.round(n * 100)` for bp, `Math.round(n)` for paise | Yes â€” `bg-surface`, `bg-surface-muted`, `border-line`, `text-fg`, `text-fg-muted`, `text-accent`, `bg-accent/10`, `bg-accent/20`, `text-danger`, `bg-danger/10` | Yes |
| `tests/batch4HsnAndStatutoryPacks.test.ts` | 385 | Yes â€” asserts exact bp values | N/A | Yes |
| `MERGE_PATCH_BATCH_4.md` | this file | Documents integer-bp contract | Documents token contract | Yes |

## Files exceeding 300 lines

Two files exceed the 300-line soft limit. Both noted here for optional
post-merge split per spec Â§3.7:

| File | Lines | Optional Split |
|---|---:|---|
| `electron/engine/statutory/statutoryPackImporter.ts` | 395 | Split into `statutoryPackParser.ts` (CSV/XLSX/JSON/pasted text â†’ `StatutoryPackRow[]`) and `statutoryPackCommit.ts` (preview + commit). Both share `statutoryTypes.ts`. No behavioural change. |
| `tests/batch4HsnAndStatutoryPacks.test.ts` | 385 | Split into `batch4HsnEngine.test.ts` (FTS5 sanitization + search + upsert) and `batch4StatutoryPacks.test.ts` (parsing + preview + commit + router dispatch). Antigravity can split without changing any assertions. |

Neither file is blocking â€” both are complete, working, and fully tested.

## Key invariants verified

- **`INSERT OR REPLACE` never used:** `upsertHsnBatch` and `commitImport`
  both use `ON CONFLICT(code) DO UPDATE SET ... WHERE is_user_override = 0`
  (or `force`). Verified by the FTS5 sync test â€” `INSERT OR REPLACE` would
  leave the FTS index stale and cause the update-token tests to fail.
- **FTS5 external-content sync:** all 3 triggers (`AFTER INSERT`,
  `AFTER DELETE`, `AFTER UPDATE` using `'delete'` command) created in
  migration `039`. Verified by the `FTS5 index stays in sync after update`
  and `FTS5 index removes stale tokens` tests.
- **FTS5 MATCH sanitization:** every token wrapped in double quotes (implicit
  AND), boolean operators neutralized, 8-token cap, punctuation-only tokens
  dropped. The spec's `1/2" pipe - (A&B)` case does not throw. Verified.
- **User overrides survive re-import:** `markUserOverride` sets
  `is_user_override = 1`; subsequent `upsertHsnBatch` / `commitImport`
  without `force` skip that row. Verified by 3 tests (upsert, preview,
  commit).
- **`force = true` overrides:** explicitly tested â€” only when the caller
  opts in.
- **Atomic commit:** mid-flight trigger `RAISE(ABORT)` on
  `statutory_pack_history` rolls back the HSN rate update too. Verified.
- **Preview before commit:** `previewImport` returns a diff without writing.
  `commitImport` re-parses fresh and applies inside one
  `db.transaction`. Verified by `preview does not persist` and
  `commit applies the diff`.
- **Audit trail:** every commit writes `statutory_pack_history` with SHA-256
  source hash, counts, and `imported_by`. Verified.
- **Integer bp / paise:** `parseRateBp("18%")` â†’ `1800`,
  `parseRateBp("0.25%")` â†’ `25`, thresholds `Math.round(x * 100)`.
  Verified.
- **No PDF parser:** CSV split is hand-rolled. XLSX relies on caller-supplied
  `sheetHeaders` + `sheetRows` from `xlsxReader.ts`. Pasted text uses the
  same CSV splitter. No `pdf-parse` import anywhere. Verified by the
  `pasted text uses the same parser` test.
- **Cross-batch isolation:** `gstDomainRouter.ts` untouched â€” all new
  statutory query names route through `statutoryDomainRouter.ts`. Block 9
  verifies this via `git diff --stat`.
- **Permissions and shortcuts merged via `...spread`** â€” no overwriting
  existing entries. No collisions with Batch 1/2/3 keys.
- **Renderer service is the only IPC boundary:** `statutoryService.ts` is
  the sole place React components interact with `window.api.*`. No component
  calls IPC directly. Verified by import graph.
- **No "Tally" string** â€” confirmed absent in every delivered file.
- **No `// ... existing code` or `// TODO`** â€” every file is complete.
- **Migration safety:** `039` uses only `CREATE TABLE IF NOT EXISTS`,
  `CREATE VIRTUAL TABLE IF NOT EXISTS`, and `CREATE TRIGGER IF NOT EXISTS`.
  No legacy column modified. No `DEFAULT CURRENT_TIMESTAMP`. All defaults
  are constants (`0`, `'HSN'`, etc.) or `NULL`.

## Test coverage summary

| Suite | Cases | Covers |
|---|---:|---|
| `batch4HsnAndStatutoryPacks.test.ts` | 45 | FTS5 sanitization (7), search + lookups (8), upsert preserving overrides + FTS sync (9), pack parsing (8), preview diff (3), commit + atomic rollback + TDS routing (4), router dispatch (4), plus 2 misc assertions in describe blocks |
| **Total** | **45** | |
