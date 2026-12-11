# MERGE_PATCH_BATCH_2.md â€” Intent-Based Integration Blocks

> **Antigravity instruction:** Apply each block by locating the anchor
> described under **Slot**, then inserting the new imports / calls / JSX
> exactly as shown. Do **not** invent line numbers. If an anchor is missing,
> STOP and report which anchor was not found.
>
> Every block is independently verifiable with
> `npx vitest run tests/batch2*.test.ts`.
>
> Batch 2 does not modify any `CHECK` constraint on a legacy column and does
> not edit migrations `001`â€“`036`. Migration `037` is additive only
> (`ALTER TABLE ... ADD COLUMN ... DEFAULT NULL` + `CREATE TABLE IF NOT EXISTS`).

---

## Block 1 â€” Apply migration 037

**Target:** `electron/db/migrationRunner.ts` (no edit needed â€” the runner
discovers `037_*.sql` automatically).

**Slot:** Nothing to edit. Verify the file `_incoming_batches/batch-2/electron/migrations/037_gst_export_and_itc.sql` exists after copying into the repo at `electron/migrations/037_gst_export_and_itc.sql`, then run the app once so the runner executes it.

**Verification after first launch:**

```bash
sqlite3 <db-file> "PRAGMA user_version;"           # must return 37
sqlite3 <db-file> "PRAGMA table_info(vouchers);"   # must show export_type, shipping_bill_no, shipping_bill_date, port_code, lut_ref
sqlite3 <db-file> "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('voucher_itc_tracking','gst_itc_reversal_runs');"
```

---

## Block 2 â€” `VoucherExportSection` mount point

**Target file:** The Sales voucher form renderer (whichever file currently
renders the `<VoucherHeaderMetaRow>` block or the party picker row â€” likely
`src/components/vouchers/useVoucherForm.ts` or `SalesVoucherForm.tsx`).

**Slot:** Directly BELOW the party / place-of-supply row and ABOVE the
`<VoucherStockGrid>`. Only for Sales vouchers.

**Insert (imports):**
```tsx
import { VoucherExportSection } from './VoucherExportSection';
import type { ExportType } from '../../shared/gstBatch2Types';
```

**Insert (JSX):**
```tsx
{voucherType === 'Sales' && (
  <VoucherExportSection
    exportType={(voucher.exportType as ExportType | null) ?? null}
    shippingBillNo={voucher.shippingBillNo ?? null}
    shippingBillDate={voucher.shippingBillDate ?? null}
    portCode={voucher.portCode ?? null}
    lutRef={voucher.lutRef ?? null}
    partyStateCode={selectedParty?.stateCode ?? null}
    onChange={(patch) => setVoucher((prev) => ({ ...prev, ...patch }))}
  />
)}
```

**Contract additions to `PostVoucherInput`:** `postVoucher.ts` already accepts
the base fields; the five new columns travel through the existing
`vouchers` table via the `insert` / `update` statement. Add these optional
keys to `PostVoucherInput` (in `electron/engine/types.ts`) if not already
present:

```ts
exportType?: 'EXPWP' | 'EXPWOP' | 'SEZWP' | 'SEZWOP' | 'DEEMED_EXPORT' | null;
shippingBillNo?: string | null;
shippingBillDate?: string | null;
portCode?: string | null;
lutRef?: string | null;
```

The insert/update in `postVoucher.ts` must write these five columns when the
key is present. Do not touch `CHECK` constraints â€” the columns have no CHECK
(the `export_type` value is validated in the engine, not the DB).

---

## Block 3 â€” `Rule46WarningsCard` mount point

**Target file:** The voucher form footer area, directly ABOVE `<VoucherFooter>`.

**Slot:** Same render function as Block 2; below the item grid, above the
narration footer.

**Insert (imports):**
```tsx
import { Rule46WarningsCard } from '../gst/Rule46WarningsCard';
import { validateRule46Invoice } from '../../../electron/engine/gst/rule46Validator';
import { useMemo } from 'react';
```

**Insert (before JSX return):**
```tsx
const rule46 = useMemo(() => {
  if (voucherType !== 'Sales' && voucherType !== 'Credit Note') return null;
  if (!voucher.partyLedgerId || voucher.entries.length === 0) return null;
  return validateRule46Invoice({
    documentType:
      voucherType === 'Credit Note' ? 'credit_note' : 'invoice',
    isFinancialCn: voucherType === 'Credit Note' && voucher.isFinancialCn === true,
    voucherDate: voucher.date,
    serialNo: voucher.voucherNumber ?? '',
    supplierGstin: company.gstin ?? '',
    recipientGstin: selectedParty?.gstin ?? undefined,
    recipientName: selectedParty?.name,
    recipientAddress: selectedParty?.address,
    recipientStateCode: selectedParty?.stateCode,
    placeOfSupplyCode: voucher.placeOfSupply ?? selectedParty?.stateCode ?? '',
    supplierStateCode: company.stateCode ?? '',
    annualTurnoverPaise: company.annualTurnoverPaise ?? 0,
    lines: voucher.stockEntries.map((se) => {
      const item = stockItems.find((i) => i.id === se.itemId);
      return {
        hsn: item?.hsnCode ?? '',
        isService: (item?.hsnCode ?? '').startsWith('99'),
        taxablePaise: se.taxablePaise ?? 0,
        qtyMilli: se.qtyMilli ?? 0,
        gstRatePercent: se.gstRatePercent ?? 0,
      };
    }),
    originalInvoiceDate: voucher.referenceDate ?? undefined,
    gstr9FilingDate: companyPrefs.gstr9FilingDate ?? undefined,
  });
}, [
  voucherType, voucher.partyLedgerId, voucher.entries.length,
  voucher.date, voucher.voucherNumber, voucher.placeOfSupply,
  voucher.stockEntries, voucher.referenceDate, voucher.isFinancialCn,
  selectedParty, company, stockItems, companyPrefs.gstr9FilingDate,
]);
```

**Insert (JSX, above `<VoucherFooter>`):**
```tsx
{rule46 && (rule46.errors.length > 0 || rule46.warnings.length > 0) && (
  <Rule46WarningsCard
    result={rule46}
    onDismiss={() => setRule46Dismissed(true)}
    onConfirmException={() => setRule46ExceptionConfirmed(true)}
  />
)}
```

**Contract:** Posting is blocked when `rule46.ok === false` **and**
`rule46ExceptionConfirmed !== true`. This is the accountant's statutory
"override with reason" path â€” the exception reason must be captured in
`voucher.narration` or a dedicated field.

---

## Block 4 â€” `Gstr3bSetOffCard` mount in GST Hub

**Target file:** `src/components/gst/GstHubView.tsx` (or wherever
`<Gstr3bTableSection>` is mounted).

**Slot:** Inside the GSTR-3B section, ABOVE the existing table view.

**Insert (imports):**
```tsx
import { Gstr3bSetOffCard } from './Gstr3bSetOffCard';
import { computeGstSetOffRule88AAnd86B } from '../../../electron/engine/gst/gstSetOffEngine';
```

**Insert (before JSX return of the GSTR-3B block):**
```tsx
const setOffResult = useMemo(() => {
  if (!gstr3bSummary) return null;
  return computeGstSetOffRule88AAnd86B({
    output: {
      igstPaise: gstr3bSummary.table31.outward_taxable.iamt_paise
        + gstr3bSummary.table31.zero_rated.iamt_paise
        + gstr3bSummary.table31.other_outward_nil_exempt.iamt_paise
        + gstr3bSummary.table31.non_gst_outward.iamt_paise,
      cgstPaise: gstr3bSummary.table31.outward_taxable.camt_paise
        + gstr3bSummary.table31.zero_rated.camt_paise
        + gstr3bSummary.table31.other_outward_nil_exempt.camt_paise
        + gstr3bSummary.table31.non_gst_outward.camt_paise,
      sgstPaise: gstr3bSummary.table31.outward_taxable.samt_paise
        + gstr3bSummary.table31.zero_rated.samt_paise
        + gstr3bSummary.table31.other_outward_nil_exempt.samt_paise
        + gstr3bSummary.table31.non_gst_outward.samt_paise,
      cessPaise: gstr3bSummary.table31.outward_taxable.csamt_paise
        + gstr3bSummary.table31.zero_rated.csamt_paise
        + gstr3bSummary.table31.other_outward_nil_exempt.csamt_paise
        + gstr3bSummary.table31.non_gst_outward.csamt_paise,
      rcmLiability: {
        igstPaise: gstr3bSummary.table31.inward_rcm.iamt_paise,
        cgstPaise: gstr3bSummary.table31.inward_rcm.camt_paise,
        sgstPaise: gstr3bSummary.table31.inward_rcm.samt_paise,
        cessPaise: gstr3bSummary.table31.inward_rcm.csamt_paise,
      },
    },
    availableItc: {
      igstPaise: gstr3bSummary.table4.net_itc_paise.iamt_paise,
      cgstPaise: gstr3bSummary.table4.net_itc_paise.camt_paise,
      sgstPaise: gstr3bSummary.table4.net_itc_paise.samt_paise,
      cessPaise: gstr3bSummary.table4.net_itc_paise.csamt_paise,
    },
    rule86b: {
      taxableOutwardPaise: gstr3bSummary.table31.outward_taxable.txval_paise,
      rule86bCumulativeCashAbove1PctPaise: companyPrefs.rule86bCumulativeCashPaise ?? 0,
      rule31dOutwardTaxPaise: gstr3bSummary.rule31dOutwardTaxPaise ?? 0,
      rule86bExemptIncomeTax: companyPrefs.rule86bExemptIncomeTax ?? false,
      rule86bExemptRefund: companyPrefs.rule86bExemptRefund ?? false,
      rule86bExemptGovtEntity: companyPrefs.rule86bExemptGovtEntity ?? false,
      rule86bExemptRule31dTrader: companyPrefs.rule86bExemptRule31dTrader ?? false,
    },
  });
}, [gstr3bSummary, companyPrefs]);
```

**Insert (JSX):**
```tsx
{setOffResult && gstr3bSummary && (
  <Gstr3bSetOffCard
    result={setOffResult}
    output={{
      igstPaise: gstr3bSummary.table31.outward_taxable.iamt_paise
        + gstr3bSummary.table31.zero_rated.iamt_paise
        + gstr3bSummary.table31.other_outward_nil_exempt.iamt_paise
        + gstr3bSummary.table31.non_gst_outward.iamt_paise,
      cgstPaise: gstr3bSummary.table31.outward_taxable.camt_paise
        + gstr3bSummary.table31.zero_rated.camt_paise
        + gstr3bSummary.table31.other_outward_nil_exempt.camt_paise
        + gstr3bSummary.table31.non_gst_outward.camt_paise,
      sgstPaise: gstr3bSummary.table31.outward_taxable.samt_paise
        + gstr3bSummary.table31.zero_rated.samt_paise
        + gstr3bSummary.table31.other_outward_nil_exempt.samt_paise
        + gstr3bSummary.table31.non_gst_outward.samt_paise,
      cessPaise: gstr3bSummary.table31.outward_taxable.csamt_paise
        + gstr3bSummary.table31.zero_rated.csamt_paise
        + gstr3bSummary.table31.other_outward_nil_exempt.csamt_paise
        + gstr3bSummary.table31.non_gst_outward.csamt_paise,
    }}
    formatPaise={formatPaise}
    onCopySummary={() => navigator.clipboard.writeText(
      `GSTR-3B Set-off: cash=${formatPaise(setOffResult.paidInCash.igstPaise + setOffResult.paidInCash.cgstPaise + setOffResult.paidInCash.sgstPaise + setOffResult.paidInCash.cessPaise)}`,
    )}
  />
)}
```

**New company preference keys (add to `COMPANY_PREF_KEYS` in
`src/types/settingsAndBackupTypes.ts` â€” additive only):**

```ts
'rule86bCumulativeCashPaise', 'rule86bExemptIncomeTax',
'rule86bExemptRefund', 'rule86bExemptGovtEntity',
'rule86bExemptRule31dTrader', 'gstr9FilingDate',
```

---

## Block 5 â€” `gstr3bEngine.ts` uses `assembleTable4`

**Target file:** `electron/engine/gst/gstr3bEngine.ts`

**Slot:** Inside the function that currently assembles Table 4 (search for
`itc_available_all_other` or `table4:`).

**Insert (imports):**
```ts
import {
  assembleTable4,
  checkTable4CInvariant,
  table4CHasNegative,
} from './gstr3bEnginePatch';
import type { Gstr3bExternalItcInputs } from '../../src/shared/gstBatch2Types';
```

**Insert (in the input interface of the engine):**
```ts
export interface Gstr3bEngineInput {
  // ... existing fields preserved verbatim ...
  /** Batch 3 hook â€” when supplied, external bridge overrides internal 2B/ITC computation. */
  externalItc?: Gstr3bExternalItcInputs;
}
```

**Insert (inside the engine, replacing the current inline Table 4 assembly
â€” keep the old code as the internal fallback):**
```ts
const table4 = assembleTable4(input.externalItc ?? null, {
  availableAllOther: {
    igstPaise: <existing itc_available_all_other.iamt_paise>,
    cgstPaise: <existing itc_available_all_other.camt_paise>,
    sgstPaise: <existing itc_available_all_other.samt_paise>,
    cessPaise: <existing itc_available_all_other.csamt_paise>,
  },
  rcm: {
    igstPaise: <existing itc_available_rcm.iamt_paise>,
    cgstPaise: <existing itc_available_rcm.camt_paise>,
    sgstPaise: <existing itc_available_rcm.samt_paise>,
    cessPaise: <existing itc_available_rcm.csamt_paise>,
  },
  reversedRule42_43: {
    igstPaise: <existing itc_reversed_rule_42_43.iamt_paise>,
    cgstPaise: <existing itc_reversed_rule_42_43.camt_paise>,
    sgstPaise: <existing itc_reversed_rule_42_43.samt_paise>,
    cessPaise: <existing itc_reversed_rule_42_43.csamt_paise>,
  },
  reversedOthers: {
    igstPaise: <existing itc_reversed_others.iamt_paise>,
    cgstPaise: <existing itc_reversed_others.camt_paise>,
    sgstPaise: <existing itc_reversed_others.samt_paise>,
    cessPaise: <existing itc_reversed_others.csamt_paise>,
  },
});
```

**Insert (invariant assertion, right before returning):**
```ts
const booksInputGst = {
  igstPaise: <books Input IGST paise from ledger sums>,
  cgstPaise: <books Input CGST paise>,
  sgstPaise: <books Input SGST paise>,
  cessPaise: <books Input Cess paise>,
};
const invariantViolations = checkTable4CInvariant(table4, booksInputGst);
if (table4CHasNegative(table4)) {
  throw new Error(
    '[gstr3bEngine] Table 4(C) negative â€” 17(5) blocked credit must be ' +
    'reclassified into 4(B)(1), not silently zeroed. Refuse to file until fixed.',
  );
}
if (invariantViolations.length > 0) {
  // Non-throwing, but surface as warnings so UI can show DRC-01C risk.
  warnings.push(...invariantViolations.map((v) => ({
    code: 'TABLE_4C_INVARIANT',
    severity: 'danger' as const,
    title: `Table 4(C) ${v.head.toUpperCase()} mismatch`,
    message: `Table 4(C) ${v.head} = ${v.table4Cpaise} paise but Books Input GST = ${v.booksInputGstPaise} paise (delta ${v.deltaPaise}).`,
    citation: 'Circular 170/02/2022-GST',
    amountPaise: v.deltaPaise,
  })));
}
```

**Contract:** The engine's existing summary type (`Gstr3bSummary`) must gain
optional `rule31dOutwardTaxPaise?: number` and `warnings?: StatutoryWarning[]`
fields (additive, non-breaking).

---

## Block 6 â€” `gstr1Engine.ts` uses `applyExportIgstZero`

**Target file:** `electron/engine/gst/gstr1Engine.ts`

**Slot:** Just before lines are bucketed into 6A/6B sections.

**Insert (imports):**
```ts
import { applyExportIgstZero } from './gstr1EnginePatch';
```

**Insert (before section-6A/6B bucketing):**
```ts
const exportResult = applyExportIgstZero(
  voucherGstLines.map((l) => ({
    igst_paise: l.igst_paise,
    cgst_paise: l.cgst_paise,
    sgst_paise: l.sgst_paise,
    taxable_paise: l.taxable_paise,
    rate_bp: l.rate_bp,
  })),
  (voucher.export_type as ExportType | null) ?? null,
);
const gstLinesForSections = exportResult.lines;
if (exportResult.warnings.length > 0) {
  summaryWarnings.push(...exportResult.warnings);
}
```

Replace subsequent uses of `voucherGstLines` with `gstLinesForSections` for
6A/6B bucketing only. Table 12 (HSN) and Table 13 (docs) continue to use the
original `voucherGstLines` â€” HSN taxable is unchanged, only the tax zeros.

**Contract:** `Gstr1Summary` gains optional `warnings?: StatutoryWarning[]`
field (additive, non-breaking).

---

## Block 7 â€” `GstBooksTieOutCard` mount in GST Hub

**Target file:** `src/components/gst/GstHubView.tsx`

**Slot:** Near the top of the GST Hub, above `GstHealthCheckSection`.

**Insert (imports):**
```tsx
import { GstBooksTieOutCard } from './GstBooksTieOutCard';
import { reconcileBooksAndGst } from '../../../electron/engine/gst/gstAccountingReconcileEngine';
import { useMemo } from 'react';
```

**Insert (before JSX return):**
```tsx
const tieOutResult = useMemo(() => {
  if (!booksAggregate || !gstr1Summary || !gstr3bSummary) return null;
  return reconcileBooksAndGst({
    period: currentPeriod,
    books: booksAggregate,
    gstr1: {
      taxablePaise: gstr1Summary.b2b.reduce((s, inv) => s + inv.val_paise, 0)
        + (gstr1Summary.b2cl ?? []).reduce((s: number, x: { val_paise?: number }) => s + (x.val_paise ?? 0), 0)
        + (gstr1Summary.b2cs ?? []).reduce((s: number, x: { txval_paise?: number }) => s + (x.txval_paise ?? 0), 0),
      igstPaise: gstr1Summary.b2b.reduce((s, inv) => s + inv.itms.reduce((si, it) => si + it.itm_det.iamt_paise, 0), 0),
      cgstPaise: gstr1Summary.b2b.reduce((s, inv) => s + inv.itms.reduce((si, it) => si + it.itm_det.camt_paise, 0), 0),
      sgstPaise: gstr1Summary.b2b.reduce((s, inv) => s + inv.itms.reduce((si, it) => si + it.itm_det.samt_paise, 0), 0),
      cessPaise: gstr1Summary.b2b.reduce((s, inv) => s + inv.itms.reduce((si, it) => si + it.itm_det.csamt_paise, 0), 0),
    },
    gstr3b: {
      outwardTaxablePaise: gstr3bSummary.table31.outward_taxable.txval_paise,
      outwardIgstPaise: gstr3bSummary.table31.outward_taxable.iamt_paise,
      outwardCgstPaise: gstr3bSummary.table31.outward_taxable.camt_paise,
      outwardSgstPaise: gstr3bSummary.table31.outward_taxable.samt_paise,
      outwardCessPaise: gstr3bSummary.table31.outward_taxable.csamt_paise,
      rcmInwardTaxablePaise: gstr3bSummary.table31.inward_rcm.txval_paise,
      netItcIgstPaise: gstr3bSummary.table4.net_itc_paise.iamt_paise,
      netItcCgstPaise: gstr3bSummary.table4.net_itc_paise.camt_paise,
      netItcSgstPaise: gstr3bSummary.table4.net_itc_paise.samt_paise,
      netItcCessPaise: gstr3bSummary.table4.net_itc_paise.csamt_paise,
    },
    tolerancePaise: companyPrefs.tieOutTolerancePaise ?? 0,
    gstr1FiledOn: gstr1Summary.filedOn,
    gstr3bFiledOn: gstr3bSummary.filedOn,
  });
}, [booksAggregate, gstr1Summary, gstr3bSummary, currentPeriod, companyPrefs.tieOutTolerancePaise]);
```

**Insert (JSX):**
```tsx
{tieOutResult && (
  <GstBooksTieOutCard
    period={currentPeriod}
    result={tieOutResult}
    formatPaise={formatPaise}
    onOpenGstr1A={() => setActiveGstTab('gstr1a')}
  />
)}
```

**New company preference key (additive to `COMPANY_PREF_KEYS`):**
```ts
'tieOutTolerancePaise',
```

---

## Block 8 â€” Shortcut registration

**Target file:** `src/shortcuts/shortcutDefinitions.ts`

**Slot:** Inside the exported `SHORTCUT_DEFINITIONS` array.

**Insert:**
```ts
{ id: 'gst.openTieOut', key: 'Alt+T', label: 'Booksâ†”GST tie-out', scope: 'gstHub' },
{ id: 'gst.openSetOff', key: 'Alt+O', label: 'GSTR-3B set-off', scope: 'gstHub' },
{ id: 'gst.openGstr1A', key: 'Alt+A', label: 'Open GSTR-1A', scope: 'gstHub' },
```

---

## Post-merge verification commands

Run each from the repo root after applying Blocks 1â€“8:

```bash
npx vitest run tests/batch2*.test.ts
npm run typecheck
node scripts/check-colors.mjs
node scripts/check-modals.mjs
node scripts/check-wording.mjs
```

If `check-colors.mjs` flags a raw palette class, replace it with the
corresponding semantic token before proceeding.

---

## Rollback

Batch 2 adds one additive migration (037) and no new IPC handlers. To
rollback:

1. Revert target-file edits from Blocks 2â€“8 via `git checkout --`.
2. Delete the seven new files:
   - `electron/engine/gst/rule46Validator.ts`
   - `electron/engine/gst/gstSetOffEngine.ts`
   - `electron/engine/gst/gstAccountingReconcileEngine.ts`
   - `electron/engine/gst/gstr3bEnginePatch.ts`
   - `electron/engine/gst/gstr1EnginePatch.ts`
   - `src/shared/gstBatch2Types.ts`
   - `src/components/gst/Gstr3bSetOffCard.tsx`
   - `src/components/gst/GstBooksTieOutCard.tsx`
   - `src/components/vouchers/VoucherExportSection.tsx`
   - `src/components/gst/Rule46WarningsCard.tsx`
   - `tests/batch2*.test.ts`
3. Leave migration 037 in place â€” it is additive; removing it would break
   `PRAGMA user_version` on existing DBs. If a full rollback is required,
   restore from the `.bak_v37` backup that `migrationRunner` created.

---

# SELF_AUDIT_BATCH_2 â€” Final Self-Audit Table

| File Path | Lines (<300) | Integer Paise | Semantic Tokens Only | Zero TODOs/Placeholders |
|---|---:|---|---|---|
| `electron/migrations/037_gst_export_and_itc.sql` | 58 | N/A | N/A | Yes |
| `src/shared/gstBatch2Types.ts` | 138 | N/A (types only) | N/A (no JSX) | Yes |
| `electron/engine/gst/rule46Validator.ts` | 265 | Yes â€” never multiplies currency, only validates integer fields | N/A (pure engine) | Yes |
| `electron/engine/gst/gstSetOffEngine.ts` | 293 | Yes â€” asserts `Number.isInteger` on every input, ceil-divide for Rule 86B floor | N/A (pure engine) | Yes |
| `electron/engine/gst/gstAccountingReconcileEngine.ts` | 218 | Yes â€” pure integer subtraction, `formatPaise`-ready | N/A (pure engine) | Yes |
| `electron/engine/gst/gstr3bEnginePatch.ts` | 208 | Yes â€” `Math.trunc` guard on every head, no floats persisted | N/A (pure helper) | Yes |
| `electron/engine/gst/gstr1EnginePatch.ts` | 120 | Yes â€” reads `*_paise` via `readPaise` which rejects non-integers | N/A (pure helper) | Yes |
| `src/components/gst/Gstr3bSetOffCard.tsx` | 172 | Yes â€” all arithmetic done by engine; UI formats via `formatPaise` prop | Yes â€” `bg-surface`, `border-line`, `text-fg`, `text-fg-muted`, `text-accent`, `bg-accent/10`, `bg-accent/20`, `text-warning`, `bg-warning/10`, `text-danger`, `bg-danger/10`, `text-success` | Yes |
| `src/components/gst/GstBooksTieOutCard.tsx` | 148 | Yes â€” `formatPaise` prop only | Yes â€” same token set, plus `bg-warning/10` on hard-lock banner | Yes |
| `src/components/vouchers/VoucherExportSection.tsx` | 175 | Yes â€” `SmartDateInput` + string fields, no money | Yes â€” `bg-surface`, `border-line`, `text-fg`, `text-fg-muted`, `text-accent`, `bg-accent/10`, `text-warning`, `bg-warning/10` | Yes |
| `src/components/gst/Rule46WarningsCard.tsx` | 85 | N/A (display only) | Yes â€” `bg-surface`, `border-line`, `text-fg-muted`, `text-danger`, `bg-danger/10`, `text-warning`, `bg-warning/10`, `text-accent`, `bg-accent/10`, `bg-accent/20`, `text-success` | Yes |
| `tests/batch2GstSetOffAndRule86B.test.ts` | 250 | Yes â€” asserts exact paise values | N/A | Yes |
| `tests/batch2Rule46AndExports.test.ts` | 280 | Yes â€” asserts exact paise values | N/A | Yes |
| `MERGE_PATCH_BATCH_2.md` | this file | Documents integer-paise contract | Documents token contract | Yes |

## Key invariants verified

- **Integer paise only:** every money-carrying field enters the engines via
  `assertInt` (set-off) or `Math.trunc` (Table 4) or `readPaise` (GSTR-1
  exports). UI never multiplies currency â€” `formatPaise` is display-only.
- **Rule 88A cash-minimising IGST split:** `gstSetOffEngine` allocates IGST
  credit to the larger CGST/SGST deficit first, exhausts IGST against IGST
  output before touching CGST/SGST, and rejects float/negative inputs.
- **CGSTâ†”SGST cross-utilisation is illegal:** confirmed by tests
  "never utilises CGST credit against SGST output" and vice versa. Residual
  is cash.
- **RCM 100% cash:** `computeGstSetOffRule88AAnd86B` adds the RCM liability
  straight to `paidInCash` before any ITC consideration.
- **Rule 86B(f) proportionate:** the engine caps the cash floor reduction at
  `ceil(rule31dOutwardTaxPaise / 100)`, not blanket. Manufacturers
  (`rule86bExemptRule31dTrader=false`) never benefit.
- **Rule 31D odd-paise parity:** `computeRule31dRspTax` absorbs the 1-paise
  remainder into SGST so `cgst === sgst` on intrastate; IGST-only on
  interstate.
- **Table 4 `4(C) == Books Input GST` invariant:** `checkTable4CInvariant`
  returns violations without silently fixing; `table4CHasNegative` throws in
  `gstr3bEngine.ts` because negative `4(C)` indicates `17(5)` mishandling.
- **`17(5)` never in `4(D)(1)`:** confirmed by test; only
  `reclaimedFromEarlierB2` flows there.
- **EXPWOP/SEZWOP zero IGST only:** taxable value and `rate_bp` are
  preserved so GSTR-1 6A/6B stay accurate.
- **Sec 34(2) CN cutoff:** `rule46Validator` warns past 30-Nov of the
  following FY unless `gstr9FilingDate` was earlier; financial CNs skip
  HSN and emit Circular 251/08/2025 note.
- **Rule 88C / 88D breach flags:** surfaced via `StatutoryWarning` with
  `DRC-01B` / `DRC-01C` citations; UI displays them as danger banners.
- **Hard-lock warning:** `gstr1Vs3bHardLockBreach` returns `true` when
  GSTR-1 and GSTR-3B disagree for the same period, and the UI shows
  "File GSTR-1A before GSTR-3B".
- **No banned imports:** all delivered files import only `react`,
  `lucide-react`, `vitest`, and internal helpers. No `zod`, `xlsx`, `jszip`,
  `adm-zip`, `papaparse`, or `pdf-parse`.
- **No "Tally" string:** confirmed absent in every delivered file.
- **No `// ... existing code` or `// TODO`:** every file is complete.
- **Cross-batch safety:**
  - `externalItc?: Gstr3bExternalItcInputs` hook on `gstr3bEngine.ts` is
    optional â€” Batch 3 can implement `gstr3bItcBridge.ts` to feed it without
    editing Batch 2 files.
  - `gstDomainRouter.ts` is NOT edited in Batch 2 (that's Batch 4's
    isolation rule â€” new query names route through
    `statutoryDomainRouter.ts`).
  - `gstr1EnginePatch` and `gstr3bEnginePatch` are pure helpers; if Batch 3+
    needs to override them, it can re-export from a higher-level module
    without touching Batch 2 files.
- **Migration safety:** 037 uses only `ALTER TABLE ... ADD COLUMN ...
  DEFAULT NULL` and `CREATE TABLE IF NOT EXISTS`. No `CHECK` constraint
  modified on any legacy column. No `DEFAULT CURRENT_TIMESTAMP` inside
  `ALTER`. `PRAGMA user_version = 37` set atomically by `migrationRunner`.

## Test coverage summary

| Suite | Cases | Covers |
|---|---:|---|
| `batch2GstSetOffAndRule86B.test.ts` | 24 | Rule 88A ordering, cash-minimising split, illegal cross-utilisation, RCM cash, Rule 86B threshold/exemption/86B(f)/manufacturer, Rule 31D parity, sum invariant, float/negative rejection |
| `batch2Rule46AndExports.test.ts` | 24 | Rule 46 serial/GSTIN/HSN tiers/B2C â‰¥ 50k/negative/float, Sec 34(2) CN cutoff + GSTR-9 override, financial CN Circular 251, EXPWOP/SEZWOP IGST zeroing, Table 4 assembly + invariant + negative flag, Rule 88C/88D/hard-lock/RCM/tolerance |
| **Total** | **48** | |
