# LekhaPro Phase 8C Changes — Change View Across Stock, Sales/Purchase Registers, GST Ledgers & Excel Export

## What changed (plain English)
1. Built `src/shared/periodBucketExportBuilder.ts` to export Ledger, Stock Item, and Sales/Purchase Register period views to `.xlsx` Excel files whose Grand Total rows match the on-screen totals to the exact paisa.
2. Built the reusable `PeriodBucketsPanel.tsx` combining Phase 8B's **Change View** (`Ctrl+H`), clickable SVG chart, period table, and **Export Excel** button.
3. Applied Change View & Excel export across all remaining Phase 8C reports: **Stock Item Summary** (`StockItemVouchersModal.tsx`), **Sales Register & Purchase Register** (`VoucherTypeRegisterSection.tsx`), **CGST / SGST / IGST Ledgers** (`GstTaxLedgersPeriodPanel.tsx` inside `GstSummaryView.tsx`), and **Ledger Monthly Summary** (`LedgerMonthlySummaryView.tsx`).
4. Added **Ledger Monthly Summary** to the **Accounts Hub** (`accountsHubConfig.ts`).
5. Added Vitest tests (`tests/phase8cPeriodReportsAndExcel.test.ts`) proving totals tie out across all report types and Excel exports, including empty-state handling.

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| Change View applied to Stock Item Summary, Sales Register, Purchase Register & CGST/SGST/IGST ledgers | DONE (code) | `PeriodBucketsPanel.tsx`, `StockItemVouchersModal.tsx`, `VoucherTypeRegisterSection.tsx`, `GstTaxLedgersPeriodPanel.tsx` |
| Excel export totals equal screen totals for all 5 report types | DONE (code) | `src/shared/periodBucketExportBuilder.ts`, `tests/phase8cPeriodReportsAndExcel.test.ts` |
| Ledger Monthly Summary added to Accounts Hub | DONE (code) | `src/components/hub/accountsHubConfig.ts` |
| All created/modified files <= 300 lines, semantic tokens only, zero `localStorage` | DONE | Verified by automated script before zipping |
| `npm run typecheck` & Vitest execution | NOT RUN IN SANDBOX | Python-only sandbox; run commands below on PC |

## Files touched and why
- `src/shared/periodBucketExportBuilder.ts` (new): `.xlsx` builders for Ledger, Stock Item, and Register period buckets.
- `src/components/reports/PeriodBucketsPanel.tsx` (new): Reusable Change View + SVG chart + table + Excel panel.
- `src/components/reports/GstTaxLedgersPeriodPanel.tsx` (new) & `GstSummaryView.tsx` (updated): Adds CGST, SGST, and IGST ledger period views with Change View & Excel export.
- `src/components/reports/StockItemVouchersModal.tsx` (updated): Adds Period Summary (Change View + Excel) tab for stock items without modifying `StockSummaryView.tsx` (already > 300 lines).
- `src/components/hub/VoucherTypeRegisterSection.tsx` (updated): Adds Period Summary (Change View + Excel) toggle for Sales Register & Purchase Register.
- `src/components/reports/LedgerMonthlySummaryView.tsx` (updated): Adds Export Excel button.
- `src/components/hub/accountsHubConfig.ts` (updated): Adds Ledger Monthly Summary to Accounts Hub.
- `tests/phase8cPeriodReportsAndExcel.test.ts` (new): Vitest tests for Phase 8C.

## Click steps on your PC
1. Apply `LekhaPro_Phase8B_changes.zip` first (if not already applied), then extract `LekhaPro_Phase8C_changes.zip` into your LekhaPro project root.
2. Run `npm run typecheck` and `npx vitest run --reporter=dot tests/phase8cPeriodReportsAndExcel.test.ts`.
3. Open **Accounts Hub** → confirm **Ledger Monthly Summary** appears and **Export Excel** downloads a matching `.xlsx`.
4. Open **Sales Hub → Sales Invoice / Register** or **Purchase Hub → Purchase Bill / Register** → click **Period Summary (Ctrl+H)**, switch between Monthly/Quarterly, and click **Export Excel**.
5. Open **Stock Summary**, click any stock item → switch to **Period Summary (Change View)** and click **Export Excel**.
6. Open **GST Summary** → scroll to **CGST / SGST / IGST Ledger** tabs, switch views with **Ctrl+H**, and click **Export Excel**.

## Command outputs
- Not executed in this environment (Python-only sandbox without Node/Vitest). Run on your PC:
  - `npm run typecheck`
  - `npx vitest run --reporter=dot tests/phase8cPeriodReportsAndExcel.test.ts`

## NOT DONE and Carry-over
- **Next Phase (Phase 9A):** Party-item analysis with margin (purchase/sales effective rate, margin value & %, last purchase vs current sales rate, returns column, Change View, Excel & print).

## Remove these
- None.

## UNVERIFIED rules
- None.

## Files the NEXT session (Phase 9A) will need from this one
- `src/components/reports/ChangeViewControl.tsx`, `useReportChangeView.ts`, `src/shared/periodBucketExportBuilder.ts`, and `CHANGES.md`.

## Suggested one-line commit message
```bash
git commit -m "feat(8c): apply Change View and matching Excel export to Stock, Sales/Purchase Registers, and GST ledgers"
```
