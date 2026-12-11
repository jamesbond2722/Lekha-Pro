# Phase 4A Index — Discount & GST Model, Universal Path Picker & Typed Exports (`Phase_4A_Discount_GST_and_Typed_Exports.zip`)

## Included Files (All Code Files Strictly < 300 Lines)
1. `PHASE_4A_INDEX.md` — Manifest, accounting proofs, and coding-agent verification commands for Phase 4A.
2. `src/components/vouchers/tradeDiscountEngine.ts` — Unified integer-paise Discount & GST engine (`DC1`): per-item trade discount (`%` or `₹` reducing taxable value before GST), pro-rata bill-level trade discount (largest-remainder paise), separate post-supply cash discount (GST unchanged, Section 15(3) CA note), and fixed totals strip computation.
3. `src/components/vouchers/TotalsStrip.tsx` — Fixed-order totals bar (`Gross -> Trade Discount -> Taxable Value -> CGST/SGST/IGST -> Charges -> Round-off -> Cash Discount -> Net Payable`) (`DC1`).
4. `src/components/vouchers/VoucherStockGridHeader.tsx` — Extracted line-item grid toolbar (`F8.1`) keeping `VoucherStockGrid.tsx` strictly < 300 lines.
5. `src/components/vouchers/VoucherStockGrid.tsx` — Updated stock line-item grid (`218` lines) with `Disc %` and `Disc ₹` **always visible** (no hidden `"Show Discount"` toggle) (`DC1` / `RC-10`).
6. `src/shared/exportColumnTypes.ts` — Shared typed export column definitions (`text | date | money | balanceDrCr | qty | id`) used across Excel, CSV, PDF, Print, and JSON (`E2`).
7. `src/utils/xlsxStylesAndZip.ts` — OOXML stylesheet (`numFmtId` 164/165/166) and CRC-32 ZIP container helper extracted so `xlsxWriter.ts` stays strictly < 300 lines (`F8.1`).
8. `src/utils/xlsxWriter.ts` — Upgraded OOXML `.xlsx` generator (`198` lines) fixing all `E2` defects: text voucher numbers (no `1,543.`), blank zero money cells (no `₹0.00`), numeric `Dr`/`Cr` running balances, auto-filter, frozen header, and print page setup (`E2` / `RC-5`).
9. `src/shared/registerExportBuilders.ts` — Typed Ledger Statement & Day Book export builders with split `Narration` & `Breakup` columns, optional Detailed GST columns (`Taxable`, `CGST`, `SGST`, `IGST`), deterministic ordering, and exact row-count parity (`E2`).
10. `src/components/ui/PathPickerModal.tsx` — Universal Save/Open path picker dialog (`Save to: [folder] [Browse…] · File name · Open folder after saving`) (`E1`).
11. `src/utils/fileSaveHelper.ts` — Unified file save helper remembering last folder per file category in SQLite `app_settings` (`Documents/LekhaPro/Exports/<Company>/<FY>/`), handling read-only errors calmly, and showing Open/Folder/Copy toasts (`E1` / `RC-6`).
12. `electron/db/exportHandlers.ts` — Main-process IPC handlers (`report:exportXlsx`, `file:saveFile`, `file:chooseFolder`) supporting direct save to chosen folder + native Browse dialog (`E1`).
13. `tests/phase4aDiscountAndTypedExports.test.ts` — Vitest suite verifying all 5 integer-paise Discount/GST test cases (`Section 5.1`), typed `.xlsx` XML cells (blank zeros, text voucher numbers, numeric Dr/Cr balances, auto-filter), and path-picker folder memory.

## Verification Commands for Coding Agent
- `npx vitest run tests/phase4aDiscountAndTypedExports.test.ts`
- `npm run check:colors`
- `npm run check:wording`
- `npm run typecheck`
