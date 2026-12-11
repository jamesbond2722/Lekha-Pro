# Release Polish Phase 1 — Ultra-Smooth Voucher Flow, `+` Shortcut, Day Book Colours & Monthly Charts (`Release_Polish_Phase1_VoucherUX_Colors_Charts.zip`)

## Included Files
1. `PHASE_1_POLISH_INDEX.md` — Manifest and verification commands for Release Polish Phase 1.
2. `src/utils/inlineMathParser.ts` — Zero-`eval` safe inline arithmetic evaluator (`12*5`, `1000/1.18`, `500+125`) for Qty and Rate fields.
3. `src/components/common/SearchableSelect.tsx` — Adds `autoHighlightFirst` prop (default `true`; set to `false` on blank stock rows so pressing `Enter` on an empty row cleanly exits to Narration instead of duplicating item 1).
4. `src/components/vouchers/voucherNavHelpers.ts` — Fixes infinite `Tab`/`Enter` loop: `Enter` on last cell adds next row; `Tab` on last cell exits cleanly to `FOCUS_NARRATION`.
5. `src/components/vouchers/VoucherStockGrid.tsx` — Fixes column alignment shift (restores `HSN` and `Unit` headers, aligns `CGST`/`SGST` vs `IGST` 1:1 with `VoucherStockRow`), adds `+` hint and `Done Items -> Narration (Tab)` button.
6. `src/components/vouchers/VoucherStockRow.tsx` — Wires `+` / Numpad `+` from any populated cell to immediately add & focus the next line item, wires safe inline math on Qty/Rate, passes `autoHighlightFirst={false}` on empty rows (`idx > 0`), and highlights populated `₹0.00` rate cells in soft amber.
7. `src/components/vouchers/SimpleEntryLineRow.tsx` — Adds `+` / Numpad `+` in Amount to append the next ledger row in Payment, Receipt, and Contra.
8. `src/components/vouchers/InvoiceStickySummaryBar.tsx` — Case-insensitive unit normalization (`PCS` = `Pcs`) and excludes zero-qty blank rows from `Total Qty`.
9. `src/components/vouchers/VoucherSectionCard.tsx` — Distinct shaded collapsible card component with left accent stripe for lower voucher sections (Extra Charges, Accounting Preview, E-Way, TCS, GST Effect).
10. `src/components/vouchers/VoucherFooter.tsx` — Suppresses false-positive Rule 46 intrastate warning when invoice is already intrastate with CGST+SGST.
11. `src/shared/voucherTypeBadgeStyles.ts` — Semantic 5-theme-safe colour pills for every voucher type (`Sales`, `Purchase`, `Receipt`, `Payment`, `Journal`, `Contra`, `Credit Note`, `Debit Note`).
12. `src/components/reports/DayBookView.tsx` — Restores semantic voucher-type colour pills on the `TYPE` column.
13. `src/components/reports/MonthlyTrendBarChart.tsx` & `src/components/reports/LedgerMonthlySummaryView.tsx` — Restores interactive, collapsible Monthly Trend Bar Chart above the classic `Dr / Cr` Monthly Summary table.
14. `src/shared/reportF12Config.ts` — Adds `sortDefaultVersion: 2` upgrade so existing companies switch cleanly to Option A (`date_asc`, `1st -> 31st`).
15. `tests/releasePolishPhase1.test.ts` — Automated Vitest suite verifying all Phase 1 polish fixes.

## Verification Commands
- `npx vitest run tests/releasePolishPhase1.test.ts`
- `npm run typecheck`
