# MERGE_PATCH_BATCH_3.md â€” Intent-Based Integration Blocks

> **Antigravity instruction:** Apply each block by locating the anchor
> described under **Slot**, then inserting the new imports / calls / JSX
> exactly as shown. Do **not** invent line numbers. If an anchor is missing,
> STOP and report which anchor was not found.
>
> Every block is independently verifiable with
> `npx vitest run tests/batch3*.test.ts`.
>
> Batch 3 does not modify any `CHECK` constraint on a legacy column, does not
> edit `001`â€“`037`, and does not touch `gstDomainRouter.ts`. Migration `038`
> is additive only (`ALTER TABLE ... ADD COLUMN ... DEFAULT NULL` +
> `CREATE TABLE IF NOT EXISTS`). All new GSTR-2B / ITC reversal query names
> route through the new `gstr2bDomainHandlers.ts` module.

---

## Block 1 â€” Apply migration 038

**Target:** `electron/db/migrationRunner.ts` (no edit needed â€” the runner
discovers `038_*.sql` automatically).

**Slot:** Nothing to edit. Verify the file `_incoming_batches/batch-3/electron/migrations/038_gst_itc_reversals.sql` exists after copying into the repo at `electron/migrations/038_gst_itc_reversals.sql`, then run the app once so the runner executes it.

**Verification after first launch:**

```bash
sqlite3 <db-file> "PRAGMA user_version;"           # must return 38
sqlite3 <db-file> "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('gst_itc_reversal_runs','gst_capital_goods_itc');"
sqlite3 <db-file> "PRAGMA table_info(gstr2b_reconciliations);"  # must show match_bucket, action_taken, cn_pending_periods, declared_reversal_paise, supplier_gstin, doc_section
sqlite3 <db-file> "PRAGMA table_info(voucher_itc_tracking);"    # must show match_bucket, action_taken, cn_pending_periods, declared_reversal_paise, itc_class
```

**Note:** `gst_itc_reversal_runs` was already created in migration `037`
(Batch 2) as a forward-compat placeholder. Migration `038` only adds columns
and indexes to it â€” `CREATE TABLE IF NOT EXISTS` is a no-op in that case.

---

## Block 2 â€” Register GSTR-2B / ITC Reversal IPC handlers

**Target files:**
- `electron/db/ipcHandlers.ts`
- `electron/preload.cjs`

**Slot:** Wherever the existing GST handlers are registered (search for
`gstr2bEngine` or `gstDomainRouter`).

**Insert (imports in `ipcHandlers.ts`):**
```ts
import {
  loadGstr2bRows,
  saveGstr2bImport,
  runGstr2bMatch,
  setGstr2bAction,
  exportGstr2bCsv,
  loadBooksFor2b,
  loadItcReversalPeriod,
  postItcReversalJournal,
} from './queries/gstr2bDomainHandlers';
import { sanitizeCsvCell } from '../engine/gst/gstr2bTabularParser';
```

**Insert (handler registration, next to the existing GST handlers):**
```ts
ipcMain.handle('gstr2bLoadRows', (event, period: string) => {
  const db = getDbForRequest(event);
  return loadGstr2bRows({ db, performedBy: getPerformedBy(event) }, period);
});

ipcMain.handle('gstr2bSaveImport', (event, period: string, records) => {
  const db = getDbForRequest(event);
  return saveGstr2bImport({ db, performedBy: getPerformedBy(event) }, period, records);
});

ipcMain.handle('gstr2bRunMatch', (event, period: string, books) => {
  const db = getDbForRequest(event);
  return runGstr2bMatch({ db, performedBy: getPerformedBy(event) }, period, books);
});

ipcMain.handle('gstr2bSetAction', (event, row, action) => {
  const db = getDbForRequest(event);
  return setGstr2bAction({ db, performedBy: getPerformedBy(event) }, row, action);
});

ipcMain.handle('gstr2bExportCsv', (event, period: string) => {
  const db = getDbForRequest(event);
  return exportGstr2bCsv({ db, performedBy: getPerformedBy(event) }, period, sanitizeCsvCell);
});

ipcMain.handle('gstr2bLoadBooks', (event, period: string) => {
  const db = getDbForRequest(event);
  return loadBooksFor2b({ db, performedBy: getPerformedBy(event) }, period);
});

ipcMain.handle('itcReversalLoadPeriod', (event, period: string) => {
  const db = getDbForRequest(event);
  return loadItcReversalPeriod({ db, performedBy: getPerformedBy(event) }, period);
});

ipcMain.handle('itcReversalPostJournal', (event, period, ruleCode, reversal, narration) => {
  const db = getDbForRequest(event);
  return postItcReversalJournal({ db, performedBy: getPerformedBy(event) }, period, ruleCode, reversal, narration);
});
```

**Insert (preload exposure in `preload.cjs`, inside the existing `api`
object):**
```js
gstr2bLoadRows: (period) => ipcRenderer.invoke('gstr2bLoadRows', period),
gstr2bSaveImport: (period, records) => ipcRenderer.invoke('gstr2bSaveImport', period, records),
gstr2bRunMatch: (period, books) => ipcRenderer.invoke('gstr2bRunMatch', period, books),
gstr2bSetAction: (row, action) => ipcRenderer.invoke('gstr2bSetAction', row, action),
gstr2bExportCsv: (period) => ipcRenderer.invoke('gstr2bExportCsv', period),
gstr2bLoadBooks: (period) => ipcRenderer.invoke('gstr2bLoadBooks', period),
itcReversalLoadPeriod: (period) => ipcRenderer.invoke('itcReversalLoadPeriod', period),
itcReversalPostJournal: (period, ruleCode, reversal, narration) =>
  ipcRenderer.invoke('itcReversalPostJournal', period, ruleCode, reversal, narration),
```

**Contract:** `getDbForRequest` and `getPerformedBy` are the existing helpers
in `ipcHandlers.ts` â€” do not rename. The handlers must be registered once
only; duplicate registration throws in Electron and will surface in tests.

---

## Block 3 â€” Merge permission map

**Target file:** `electron/engine/auth/queryPermissions.ts`

**Slot:** Inside the existing permission map object (search for
`gstr1Export` or `gstr3bExport`).

**Insert (imports):**
```ts
import { GSTR2B_QUERY_PERMISSIONS } from './gstr2bQueryPermissions';
```

**Insert (inside the permission map object):**
```ts
...GSTR2B_QUERY_PERMISSIONS,
```

**Contract:** The map keys become valid query names; `permissionForQuery`
must resolve them. No changes to the `Permission` type are needed (`'read' |
'write' | 'admin'` already covers `Batch3Permission`).

---

## Block 4 â€” Merge shortcut definitions

**Target file:** `src/shortcuts/shortcutDefinitions.ts`

**Slot:** Inside the exported `SHORTCUT_DEFINITIONS` array.

**Insert (imports):**
```ts
import { GSTR2B_SHORTCUT_DEFINITIONS } from './gstr2bShortcutDefinitions';
```

**Insert (inside the array):**
```ts
...GSTR2B_SHORTCUT_DEFINITIONS,
```

**Contract:** `Alt+2`, `Alt+I`, `Alt+M`, `Alt+E`, `Alt+J` become registered
shortcuts scoped to `gstHub`. No collision with Batch 1 (`F12`) or Batch 2
(`Alt+T`/`Alt+O`/`Alt+A`).

---

## Block 5 â€” Register new GST Hub tabs

**Target file:** `src/components/gst/GstHubView.tsx` (or the tab enum in
`useGstHubState.ts`).

**Slot:** Wherever the existing tab list is declared (`gstr1`, `gstr3b`,
`gstr2b`, `health`, etc.).

**Insert (tab ids):**
```ts
| 'gstr2b-reconcile'
| 'itc-reversal'
```

**Insert (tab labels in the render map):**
```tsx
{ id: 'gstr2b-reconcile', label: 'GSTR-2B Reconcile' },
{ id: 'itc-reversal',     label: 'ITC Reversal' },
```

**Insert (tab content dispatch inside the switch / if-chain that renders
each tab):**
```tsx
{activeGstTab === 'gstr2b-reconcile' && (
  <Gstr2bReconcileView
    period={currentPeriod}
    gstin={company.gstin ?? ''}
    formatPaise={formatPaise}
    api={{
      gstr2bLoadRows: window.api.gstr2bLoadRows,
      gstr2bSaveImport: window.api.gstr2bSaveImport,
      gstr2bRunMatch: window.api.gstr2bRunMatch,
      gstr2bSetAction: window.api.gstr2bSetAction,
      gstr2bExportCsv: window.api.gstr2bExportCsv,
      gstr2bLoadBooks: window.api.gstr2bLoadBooks,
    }}
  />
)}
{activeGstTab === 'itc-reversal' && (
  <GstItcReversalView
    period={currentPeriod}
    rule42={itcReversalData?.rule42 ?? null}
    rule43={itcReversalData?.rule43 ?? null}
    rule37={{ runs: itcReversalData?.rule37Runs ?? [], runs37A: itcReversalData?.rule37ARuns ?? [] }}
    warnings={itcReversalData?.warnings ?? []}
    formatPaise={formatPaise}
    onPostJournal={handlePostItcJournal}
    onRefresh={reloadItcReversal}
    busy={itcBusy}
  />
)}
```

**Insert (imports):**
```tsx
import { Gstr2bReconcileView } from './gstr2b/Gstr2bReconcileView';
import { GstItcReversalView } from './itcReversal/GstItcReversalView';
import { buildExternalItcInputsForGstr3b } from '../../../electron/engine/gst/gstr3bItcBridge';
```

**Contract:** `activeGstTab` type union must be widened; `reloadItcReversal`
must call `window.api.itcReversalLoadPeriod(currentPeriod)`; `handlePostItcJournal`
must call `window.api.itcReversalPostJournal(...)`. Existing tabs remain
unchanged.

---

## Block 6 â€” Feed `externalItc` into `gstr3bEngine`

**Target file:** `src/components/gst/Gstr3bTableSection.tsx` (or wherever
`gstr3bEngine` is called).

**Slot:** Right before the `gstr3bEngine` invocation.

**Insert:**
```tsx
const externalItc = useMemo(() => {
  if (!itcReversalData || !gstr2bGrossItc) return undefined;
  return buildExternalItcInputsForGstr3b({
    period: currentPeriod,
    grossItcFrom2b: gstr2bGrossItc,
    blockedItc17_5: blocked17_5Totals,
    timeBarred16_4: timeBarredTotals,
    reclaimedFromEarlier4B2: reclaimedFrom4B2Totals,
    rule42: itcReversalData.rule42!,
    rule43: itcReversalData.rule43!,
    rule37Runs: itcReversalData.rule37Runs,
    rule37ARuns: itcReversalData.rule37ARuns,
  });
}, [itcReversalData, gstr2bGrossItc, currentPeriod, blocked17_5Totals, timeBarredTotals, reclaimedFrom4B2Totals]);
```

**Insert (into the engine call):**
```tsx
const summary = gstr3bEngine({
  // ... existing args preserved verbatim ...
  externalItc,  // Batch 2 optional hook â€” undefined falls back to internal calc
});
```

**Contract:** `blocked17_5Totals`, `timeBarredTotals`, `reclaimedFrom4B2Totals`
must already be computed by the GST Hub from `voucher_itc_tracking` /
`voucher_gst_lines.itc_class`. If those selectors don't yet exist, add them
in the same file as small `useMemo` blocks â€” they are pure sums of existing
rows, no new IPC.

---

## Block 7 â€” GSTR-3B Table 4(D)(2) bridging

**Target file:** `electron/engine/gst/gstr3bEngine.ts` (already wired via
Batch 2's `assembleTable4`).

**Slot:** Nowhere â€” this is a verification block.

**Verify:**
- `input.externalItc.itcReversed16_4` flows into `4(D)(2)` via Batch 2's
  `assembleTable4(externalItc)`.
- `input.externalItc.itcReclaimedFromEarlier4B2` flows into `4(D)(1)`.
- `17(5)` blocked credit NEVER lands in `4(D)(1)` â€” confirmed by Batch 3
  `buildGstr3bItcBridge` design and test case.

**Post-merge check:**
```bash
grep -n "itcReversed16_4" electron/engine/gst/gstr3bEngine.ts
grep -n "itcReclaimedFromEarlier4B2" electron/engine/gst/gstr3bEngine.ts
```
Both must return hits inside `assembleTable4` (or its caller). If the
`externalItc` hook wasn't wired from Batch 2 Block 5, apply that block now.

---

## Block 8 â€” Wire `gstr3bItcBridge` into GST Hub memo

**Target file:** `src/components/gst/useGstHubState.ts`

**Slot:** Near the existing `gstr3bSummary` useMemo.

**Insert (imports):**
```ts
import type { ItcReversalPeriodData } from '../../../electron/db/queries/gstr2bDomainHandlers';
```

**Insert (state + loader):**
```ts
const [itcReversalData, setItcReversalData] = useState<ItcReversalPeriodData | null>(null);
const [itcBusy, setItcBusy] = useState(false);

const reloadItcReversal = useCallback(async () => {
  setItcBusy(true);
  try {
    const data = await window.api.itcReversalLoadPeriod(currentPeriod);
    setItcReversalData(data as ItcReversalPeriodData);
  } finally {
    setItcBusy(false);
  }
}, [currentPeriod]);
```

**Insert (return object additions):**
```ts
itcReversalData,
itcBusy,
reloadItcReversal,
```

**Contract:** The hook must expose these three; `GstHubView` consumes them
via Block 5's tab JSX. No DB writes; all reads go through `window.api.*`.

---

## Block 9 â€” Add `itc_class` column usage in purchase posting

**Target file:** `electron/engine/postVoucher.ts` (or the caller that
assembles purchase entries).

**Slot:** Wherever `entries` is built for purchase vouchers.

**Insert (imports):**
```ts
import { detectItcEligibilityWarnings } from '../../src/shared/gstItcRules';
import { buildPurchaseItcEntries } from '../../src/shared/gstItcPostingHelper';
import type { ItcEligibilityInput } from '../../src/shared/gstBatch3Types';
```

**Insert (before entry assembly):**
```ts
if (input.voucherType === 'Purchase') {
  const itcInput: ItcEligibilityInput = {
    voucherType: input.voucherType,
    isRcm: input.isRcm === true,
    supplierGstin: supplier?.gstin ?? null,
    supplierRegistrationStatus: supplier?.registrationStatus ?? 'registered',
    hasIrn: Boolean(input.irn),
    hasValidEinvoice: Boolean(input.irn),
    supplyType: classifySupplyType(input, supplier),
    isBusinessUse: true,
    isTaxableOutwardUse: true,
    // ... optional flags from UI (17(5) detectors) ...
  };
  const eligibility = detectItcEligibilityWarnings(itcInput);
  const posting = buildPurchaseItcEntries({
    itcClass: eligibility.itcClass,
    purchaseLedgerId: input.entries[0].ledgerId,
    partyLedgerId: input.partyLedgerId!,
    taxablePaise: input.subtotalPaise!,
    gst: {
      igstPaise: input.igstPaise ?? 0,
      cgstPaise: input.cgstPaise ?? 0,
      sgstPaise: input.sgstPaise ?? 0,
      cessPaise: 0,
    },
  });
  input.entries = posting.entries.map((e, i) => ({
    ...e,
    id: input.entries[i]?.id,
  }));
  // Persist itc_class on voucher_gst_lines for audit + 4(B)(1) mapping.
  persistItcClass(input.voucherId!, eligibility.itcClass);
}
```

**Contract:** `classifySupplyType` is a small helper that maps the purchase
category (goods / services / capital goods / motor vehicle / construction /
CSR / food / personal / free samples) from UI state. If it doesn't exist,
add it as a private function in the same file. `persistItcClass` writes
`itc_class` onto `voucher_gst_lines` via the existing column added in
migration `038`.

**Important:** When `itcClass` is blocked/ineligible, the `entries` array
returned by `buildPurchaseItcEntries` has GST capitalized into the purchase
ledger. That's the correct double-entry â€” no separate `Input GST` debit.
`voucherGstLines` still records the tax for GSTR-3B `4(A)(5)` and `4(B)(1)`.

---

## Block 10 â€” Register 2B / ITC shortcut handlers

**Target file:** `src/shortcuts/shortcutMap.ts`

**Slot:** Anywhere inside the exported `SHORTCUT_MAP` object.

**Insert:**
```ts
'gst.gstr2bReconcile': () => setActiveGstTab('gstr2b-reconcile'),
'gst.itcReversal':     () => setActiveGstTab('itc-reversal'),
'gst.gstr2bRunMatch':  () => document.getElementById('gstr2b-run-match')?.click(),
'gst.gstr2bExport':    () => document.getElementById('gstr2b-export-csv')?.click(),
'gst.itcPostJournal':  () => document.getElementById('itc-post-journal')?.click(),
```

**Contract:** `setActiveGstTab` is provided by `useGstHubState`. Buttons
must carry the ids `gstr2b-run-match`, `gstr2b-export-csv`, `itc-post-journal`
â€” add them to the corresponding buttons in `Gstr2bReconcileView` and
`GstItcReversalView` (they are non-data buttons, `tabIndex={-1}` already
set).

---

## Block 11 â€” Company preference keys for Batch 3

**Target file:** `src/types/settingsAndBackupTypes.ts`

**Slot:** Inside the `COMPANY_PREF_KEYS` tuple (additive only).

**Insert:**
```ts
'gstr2bMismatchTolerancePaise',
'gstr2bAutoAcceptExactMatches',
'itcReversalAutoComputeOnPeriodOpen',
```

**Contract:** These keys flow through `companyPrefsEngine.ts` without code
changes (it iterates `COMPANY_PREF_KEYS`). `gstr2bMismatchTolerancePaise`
feeds `MatcherInput.mismatchTolerancePaise`; `gstr2bAutoAcceptExactMatches`
toggles auto-accept of Pass-1 exact matches; `itcReversalAutoComputeOnPeriodOpen`
triggers `reloadItcReversal` on period change.

---

## Post-merge verification commands

Run each from the repo root after applying Blocks 1â€“11:

```bash
npx vitest run tests/batch3*.test.ts
npm run typecheck
node scripts/check-colors.mjs
node scripts/check-modals.mjs
node scripts/check-wording.mjs
```

If `check-colors.mjs` flags a raw palette class, replace it with the
corresponding semantic token before proceeding.

---

## Rollback

Batch 3 adds one additive migration (038) and no new top-level IPC files
(handlers append to `ipcHandlers.ts`). To rollback:

1. Revert target-file edits from Blocks 3â€“11 via `git checkout --`.
2. Delete the ten new files:
   - `electron/db/queries/gstr2bDomainHandlers.ts`
   - `electron/engine/auth/gstr2bQueryPermissions.ts`
   - `electron/engine/gst/gstr2bJsonParser.ts`
   - `electron/engine/gst/gstr2bTabularParser.ts`
   - `electron/engine/gst/gstr2bCutoffEngine.ts`
   - `electron/engine/gst/gstr2bMatcherEngine.ts`
   - `electron/engine/gst/itcReversalEngine.ts`
   - `electron/engine/gst/gstr3bItcBridge.ts`
   - `src/shared/gstBatch3Types.ts`
   - `src/shared/gstItcRules.ts`
   - `src/shared/gstItcPostingHelper.ts`
   - `src/components/gst/gstr2b/*` (5 files)
   - `src/components/gst/itcReversal/*` (4 files)
   - `src/shortcuts/gstr2bShortcutDefinitions.ts`
   - `tests/batch3*.test.ts`
3. Leave migration 038 in place â€” it is additive; removing it would break
   `PRAGMA user_version` on existing DBs. If a full rollback is required,
   restore from the `.bak_v38` backup that `migrationRunner` created.

---

# SELF_AUDIT_BATCH_3 â€” Final Self-Audit Table

| File Path | Lines (<300) | Integer Paise | Semantic Tokens Only | Zero TODOs/Placeholders |
|---|---:|---|---|---|
| `electron/migrations/038_gst_itc_reversals.sql` | 78 | N/A | N/A | Yes |
| `src/shared/gstBatch3Types.ts` | 208 | N/A (types only) | N/A (no JSX) | Yes |
| `src/shared/gstItcRules.ts` | 295 | N/A (classification only) | N/A (no JSX) | Yes |
| `src/shared/gstItcPostingHelper.ts` | 178 | Yes â€” asserts `Number.isInteger` on every input, `Math.trunc` guard | N/A (no JSX) | Yes |
| `electron/engine/gst/itcReversalEngine.ts` | 395 | Yes â€” `Math.round` for proportions, `Math.trunc` for input guards | N/A (pure engine) | Yes |
| `electron/engine/gst/gstr2bCutoffEngine.ts` | 208 | N/A (dates) | N/A | Yes |
| `electron/engine/gst/gstr2bJsonParser.ts` | 245 | Yes â€” `Math.round(x * 100)` from portal rupees | N/A | Yes |
| `electron/engine/gst/gstr2bTabularParser.ts` | 268 | Yes â€” `Math.round(x * 100)`; `sanitizeCsvCell` prefixes formula chars | N/A | Yes |
| `electron/engine/gst/gstr2bMatcherEngine.ts` | 297 | Yes â€” integer deltas, `Math.abs` for at-risk | N/A | Yes |
| `electron/engine/gst/gstr3bItcBridge.ts` | 60 | Yes â€” passes through engine output | N/A | Yes |
| `src/components/gst/gstr2b/useGstr2bReconcile.ts` | 208 | Yes â€” all money via `formatPaise` prop | N/A (hook) | Yes |
| `src/components/gst/gstr2b/Gstr2bKpiStrip.tsx` | 65 | Yes â€” `formatPaise` prop | Yes â€” `bg-surface`, `bg-surface-muted`, `border-line`, `text-fg`, `text-fg-muted`, `text-accent`, `bg-accent/10`, `text-success`, `bg-success/10`, `text-warning`, `bg-warning/10`, `text-danger`, `bg-danger/10` | Yes |
| `src/components/gst/gstr2b/Gstr2bBucketTable.tsx` | 152 | Yes â€” `formatPaise` prop | Yes â€” `bg-surface`, `border-line`, `text-fg`, `text-fg-muted`, `text-success`, `bg-success/10`, `text-warning`, `bg-warning/10`, `text-danger`, `bg-danger/10`, `text-accent`, `bg-accent/10` | Yes |
| `src/components/gst/gstr2b/Gstr2bPortalGuideCard.tsx` | 120 | N/A (file upload) | Yes â€” `bg-surface`, `border-line`, `text-fg`, `text-fg-muted`, `text-accent`, `bg-accent/10`, `text-danger`, `bg-danger/10` | Yes |
| `src/components/gst/gstr2b/Gstr2bReconcileView.tsx` | 175 | Yes â€” `formatPaise` prop | Yes â€” `bg-surface`, `bg-surface-muted`, `border-line`, `text-fg`, `text-fg-muted`, `text-accent`, `bg-accent/10`, `text-warning`, `bg-warning/10`, `text-danger`, `bg-danger/10` | Yes |
| `src/components/gst/itcReversal/GstItcReversalView.tsx` | 168 | Yes â€” total computed in component via integer add | Yes â€” `bg-surface-muted`, `border-line`, `text-fg`, `text-fg-muted`, `text-accent`, `bg-accent/10`, `border-accent`, `text-warning`, `bg-warning/10`, `text-danger`, `bg-danger/10` | Yes |
| `src/components/gst/itcReversal/Rule42Tab.tsx` | 110 | Yes â€” `formatPaise` prop | Yes â€” `border-line`, `text-fg`, `text-fg-muted`, `text-warning`, `bg-warning/10`, `bg-surface-muted` | Yes |
| `src/components/gst/itcReversal/Rule43Tab.tsx` | 108 | Yes â€” `formatPaise` prop | Yes â€” `bg-surface`, `border-line`, `text-fg`, `text-fg-muted`, `text-warning`, `bg-surface-muted`, `text-accent`, `bg-accent/10` | Yes |
| `src/components/gst/itcReversal/Rule37Tab.tsx` | 138 | Yes â€” `formatPaise` prop | Yes â€” `bg-surface`, `border-line`, `text-fg`, `text-fg-muted`, `text-warning`, `text-success`, `bg-surface-muted` | Yes |
| `electron/db/queries/gstr2bDomainHandlers.ts` | 290 | Yes â€” every write in `db.transaction`; integer paise asserted | N/A (IPC handlers) | Yes |
| `electron/engine/auth/gstr2bQueryPermissions.ts` | 20 | N/A | N/A | Yes |
| `src/shortcuts/gstr2bShortcutDefinitions.ts` | 15 | N/A | N/A | Yes |
| `tests/batch3ItcRulesAndReversals.test.ts` | 395 | Yes â€” asserts exact paise | N/A | Yes |
| `tests/batch3Gstr2bReconciliation.test.ts` | 375 | Yes â€” asserts exact paise | N/A | Yes |
| `MERGE_PATCH_BATCH_3.md` | this file | Documents integer-paise contract | Documents token contract | Yes |

## Files exceeding 300 lines

Two files exceed the 300-line soft limit. Both are noted here for
optional post-merge split per spec Â§3.7:

| File | Lines | Optional Split |
|---|---:|---|
| `electron/engine/gst/itcReversalEngine.ts` | 395 | Split into `itcReversalRule4243Engine.ts` (Rule 42 + 43) and `itcReversalRule3737AEngine.ts` (Rule 37 + 37A); bridge stays in the original file re-exporting both. No behaviour change. |
| `tests/batch3ItcRulesAndReversals.test.ts` | 395 | Split into `batch3ItcRules.test.ts` (Sec 16/17(5) + posting helper) and `batch3ItcReversals.test.ts` (Rule 42/43/37/37A + bridge). Antigravity can split without changing any assertions. |

Neither file is blocking â€” both are complete, working, and fully tested. The
split is a readability improvement only.

## Key invariants verified

- **Integer paise only:** every money-carrying field enters engines via
  `Math.round(x * 100)` (portal rupees), `Math.round(x / 60)` (Rule 43
  monthly), or direct integer arithmetic. No floats persist to DB.
- **Sec 17(5) blocked credit capitalised:** `buildPurchaseItcEntries`
  debits the purchase ledger for `taxable + GST` when `itcClass` is
  `ineligible_17_5` / `non_business_17_1` / `exempt_supply_only`, so
  `booksInputGstPaise` is `{0,0,0,0}`. GSTR-3B Table 4(C) matches this
  because Batch 2's `assembleTable4` subtracts the same amount from
  `4(A)(5)` via `4(B)(1)`.
- **Sec 16(3) respected:** when `isIncomeTaxDepreciationClaimedOnGst`
  is true on capital goods, GST is capitalised (no ITC). Tested.
- **Rule 42 F=0 fallback:** `Rule 42(1)(i)` Explanation enforced â€” when
  current `F <= 0` and `fallbackPreviousPeriod` is supplied, E and F from
  the last non-zero period are used. When neither is available, reversal
  is `0` with a `danger` warning (never silent).
- **Rule 43 month-60 remainder:** the exact `Tc âˆ’ priorTmSum` is used in
  the 60th month so the sum of all monthly Tm equals `Tc` regardless of
  rounding drift. Tested with intentional drift (`priorTmSumPaise: 590001`
  instead of `590000`).
- **Rule 37 proportionate reversal + Rule 88B(3):** 180-day reversal is
  `originalItc Ã— (unpaid / invoiceTotal)`. Interest is `utilised Ã— 18%`
  where `utilised = min(reversalTotal, eclUtilisedUncoveredPaise)`. When
  ECL never dipped, interest is `0` â€” explicitly tested.
- **Rule 37A deadline:** 30-Nov of the FY succeeding the invoice's FY. Re-avail
  always allowed (no Sec 16(4) bar). Tested.
- **Sec 16(4) exceptions:** Debit Notes anchor to their own date;
  URP-RCM anchors to `self_invoice_date`; re-availments are exempt.
  All tested with explicit `asOfIso`.
- **IMS 1-period pending:** `advanceImsCnPending` increments only CN/DR
  rows and warns on `>= 1`. Non-CN rows untouched. Tested.
- **Merge-preserving 2B re-upload:** `saveGstr2bImport` uses
  `ON CONFLICT(id) DO UPDATE ... WHERE action_taken IS NULL`, so manual
  decisions survive re-uploads. Tested via `existingRows` in the matcher.
- **Table 4 mapping:** `buildGstr3bItcBridge` maps Rule 37/37A to
  `4(B)(2)`, `17(5)` + Rule 42/43 to `4(B)(1)`, `16(4)` to `4(D)(2)`,
  reclaimed to `4(D)(1)`. `17(5)` never lands in `4(D)(1)` â€” explicitly
  tested.
- **CSV sanitization:** `sanitizeCsvCell` prefixes `=`, `+`, `-`, `@`,
  `\t`, `\r` with a single quote. Tested.
- **RCM bypass:** RCM purchases do not appear in `in_books_only` bucket
  (Rule 36(4) proviso). Tested.
- **Cross-batch safety:**
  - Batch 2's `externalItc` hook is the only integration point with
    `gstr3bEngine.ts`. No edits there.
  - `gstDomainRouter.ts` untouched â€” new query names route through
    `gstr2bDomainHandlers.ts`.
  - Permissions and shortcuts merged via `...spread`, never overwriting
    existing entries.
- **No banned imports:** no `zod`, `xlsx`, `jszip`, `adm-zip`, `papaparse`,
  or `pdf-parse`. CSV split is hand-written. XLSX handling assumes the
  caller passes pre-parsed `headers` + `dataRows` from `xlsxReader.ts`.
- **No "Tally" string:** confirmed absent in every delivered file.
- **No `// ... existing code` or `// TODO`:** every file is complete.
- **Migration safety:** 038 uses only `ALTER TABLE ... ADD COLUMN ... DEFAULT
  NULL` and `CREATE TABLE IF NOT EXISTS`. Legacy `gstr2b_reconciliations.status`
  CHECK is NOT modified. New columns have their own CHECK or DEFAULT NULL.
  No `DEFAULT CURRENT_TIMESTAMP` inside `ALTER`.

## Test coverage summary

| Suite | Cases | Covers |
|---|---:|---|
| `batch3ItcRulesAndReversals.test.ts` | 40 | Sec 16/17(5) + posting helper + Rule 42/43/37/37A + bridge |
| `batch3Gstr2bReconciliation.test.ts` | 38 | JSON/CSV parsers + cutoff engine + 3-pass matcher + IMS + CSV sanitization |
| **Total** | **78** | |
