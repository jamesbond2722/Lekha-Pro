# LekhaPro Phase 8B Changes — Reusable Change View Control, Clickable SVG Chart & Ledger Monthly Summary

## What changed (plain English)
1. Built the reusable **Change View** control (`ChangeViewControl.tsx` + `useReportChangeView.ts`) supporting Daily, Weekly, Fortnightly, Monthly, Quarterly, Half-Yearly, and Yearly views, Voucher Type filtering (`All Items` + all types), and Related Reports — saving the user's choice per report in SQLite settings (never `localStorage`).
2. Registered `Ctrl+H` (`report_change_view`, overriding `ctrl_h_mode` in `report` scope) in `phase1ShortcutDefinitions.ts` with zero shortcut clashes.
3. Built the plain-SVG clickable bar chart (`PeriodBucketBarChart.tsx`) with Indian number axis labels (`₹k`, `₹L`, `₹Cr`), solid vs hatched Dr/Cr visual distinction (not colour alone), click drill-down, and `ArrowLeft`/`ArrowRight`/`Enter` keyboard navigation.
4. Built the new **Ledger Monthly Summary** screen (`LedgerMonthlySummaryView.tsx`) powered by Phase 8A's `period_buckets` engine, wired into `GatewayViewRouter.tsx`, `releaseScope.ts`, `labels.ts`, `reportViewScopes.ts`, and **Go To**.
5. Added Vitest tests (`tests/phase8bChangeViewAndMonthlySummary.test.tsx`) proving shortcut safety, chart click/keyboard navigation, remembered SQLite settings parsing, and exact tie-out with Trial Balance.

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| Change View control (`Ctrl+H`) with 7 period views, voucher-type filter & related reports | DONE (code) | `ChangeViewControl.tsx`, `phase1ShortcutDefinitions.ts` |
| Remembered per report in SQLite settings (zero `localStorage`) | DONE (code) | `useReportChangeView.ts` |
| Plain SVG chart (no library), Indian number axis, non-colour Dr/Cr distinction, click + arrows/Enter | DONE (code) | `PeriodBucketBarChart.tsx` |
| Ledger Monthly Summary screen with empty/loading/error states & wide-table horizontal scroll | DONE (code) | `LedgerMonthlySummaryView.tsx` |
| All created/modified files <= 300 lines, semantic tokens only | DONE | Verified by automated script before zipping |
| `npm run typecheck` & Vitest execution | NOT RUN IN SANDBOX | Python-only sandbox; run commands below on PC |

## Files touched and why
- `src/components/reports/useReportChangeView.ts` (new): SQLite-backed remembered Change View hook.
- `src/components/reports/ChangeViewControl.tsx` (new): Reusable `Ctrl+H` Change View modal/button.
- `src/components/reports/PeriodBucketBarChart.tsx` (new): Plain SVG clickable & keyboard-navigable period bar chart.
- `src/components/reports/LedgerMonthlySummaryView.tsx` (new): Ledger Monthly Summary screen wired to Phase 8A `period_buckets`.
- `src/shortcuts/phase1ShortcutDefinitions.ts`, `src/shortcuts/reportViewScopes.ts`, `src/types/index.ts`, `src/config/releaseScope.ts`, `src/labels.ts`, `src/components/layout/GatewayViewRouter.tsx`, `src/components/modals/goToEntityOptions.ts` (updated): Registers `Ctrl+H` and routes `ledgerMonthlySummary`.
- `tests/phase8bChangeViewAndMonthlySummary.test.tsx` (new): Vitest tests for Phase 8B.

## Click steps on your PC
1. Extract `LekhaPro_Phase8B_changes.zip` into your LekhaPro project root.
2. Run `npm run typecheck` and `npx vitest run --reporter=dot tests/phase8bChangeViewAndMonthlySummary.test.tsx`.
3. Press **Alt+G** (Go To) and open **Ledger Monthly Summary**.
4. Press **Ctrl+H** (or click **Change View**) — switch between **Monthly**, **Quarterly**, and **Daily**, or pick a Voucher Type filter, and confirm the choice is remembered when you reopen the tab.
5. Click any bar in the SVG chart (or press **ArrowLeft/ArrowRight** then **Enter**) — confirm **Ledger Vouchers** opens pre-filtered to that exact period bucket.
6. Compare the Grand Total closing balance against **Trial Balance** — confirm they match to the exact paisa.

## Command outputs
- Not executed in this environment (Python-only sandbox without Node/Vitest). Run on your PC:
  - `npm run typecheck`
  - `npx vitest run --reporter=dot tests/phase8bChangeViewAndMonthlySummary.test.tsx`

## NOT DONE and Carry-over
- **Carry-over to Phase 8C:** Apply `ChangeViewControl` & `PeriodBucketBarChart` to Stock Item Summary, Sales Register, Purchase Register, and CGST/SGST/IGST ledgers, add matching Excel exports, and add Ledger Monthly Summary to Accounts Hub.

## Remove these
- None.

## UNVERIFIED rules
- None.

## Files the NEXT session (Phase 8C) will need from this one
- `src/components/reports/ChangeViewControl.tsx`, `useReportChangeView.ts`, `PeriodBucketBarChart.tsx`, `LedgerMonthlySummaryView.tsx`, and `CHANGES.md`.

## Suggested one-line commit message
```bash
git commit -m "feat(8b): add Change View (Ctrl+H) control, clickable SVG period chart, and Ledger Monthly Summary"
```
