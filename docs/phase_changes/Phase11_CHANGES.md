# LekhaPro Phase 11 Changes — Fundamental Accounting, Inventory, GST & UX Audit Fixes

## What changed (plain English)
1. **Prevented Stock Double-Counting & Added "Link Note / Order" Picker (`Receipt Note → Purchase` & `Delivery Note → Sales`):**
   - Added **Link Note / Order** on Sales and Purchase vouchers (`LinkPendingNoteModal.tsx` + `VoucherHeader.tsx`) to pull pending `Receipt Note`, `Delivery Note`, `Purchase Order`, `Sales Order`, `Quotation`, or `Proforma Invoice` items.
   - When a Purchase or Sales invoice is linked to a stock-posting note (`Receipt Note` / `Delivery Note`), `postVoucher.ts` skips duplicate `stock_movements` while recording `voucher_links` and accounting entries.
2. **Kept Orders & Non-Accounting Vouchers Out of `stock_movements` (Migration `058`):**
   - Added `voucher_order_lines` (`058_voucher_order_lines_and_features.sql`, `PRAGMA user_version = 58`) so `Sales Order`, `Purchase Order`, `Quotation`, and `Proforma Invoice` store lines separately and never insert rows into `stock_movements`.
3. **Excluded Non-Accounting & Order Vouchers from Default DayBook:**
   - Default DayBook (`dayBookReport.ts` + `DayBookFilterBar.tsx` + `dayBookFilterHelpers.ts`) now hides `Memorandum`, `Reversing Journal`, `Optional`, `Sales Order`, `Purchase Order`, `Quotation`, and `Proforma Invoice`, with an **Include Orders / Memos** checkbox when you want to view them.
4. **Gated Orders, Challans & Rejections Behind `F11 Features` (`orders_and_challans`):**
   - Added **Orders, Challans & Rejections** (`orders_and_challans`) to `features.json`, `releaseScope.ts`, `voucherMatrix.ts`, and `voucherTypeFeatures.ts` so everyday traders only see Core Accounting + `Stock Journal` + `Physical Stock` unless enabled.
5. **Guaranteed Non-Taxable Vouchers Never Enter GSTR-1 / GSTR-3B & Enabled Value-Only (`Qty = 0`) Manual Stock Lines:**
   - Explicitly blocked `Proforma Invoice`, `Quotation`, `Delivery Challan`, Orders, Memorandums, and Reversing Journals from writing `voucher_gst_lines`.
   - Enabled direct `Amount` entry when `Qty = 0` (e.g., `Accessories`) in `VoucherStockRowAmounts.tsx` + `voucherStockItemHelper.ts` without resetting amount to `0.00`.
   - Wired `toggle_floating_voice` (`Ctrl+Shift+V`) in `KeyboardManager.tsx` so `tests/shortcutTruthSync.test.tsx` passes with zero missing handlers.

## Self-audit table
| Audit Item | Status | Evidence |
|---|---|---|
| 1. `Receipt Note -> Purchase` & `Delivery Note -> Sales` double-count fix + UI picker | DONE (code) | `documentFlowEngine.ts`, `postVoucher.ts`, `LinkPendingNoteModal.tsx`, `VoucherHeader.tsx` |
| 2. Orders, Quotations, Proforma, Memos & Reversing Journals excluded from `stock_movements` | DONE (code) | `058_voucher_order_lines_and_features.sql`, `postVoucher.ts`, `voucherInserters.ts` |
| 3. Default DayBook excludes non-accounting/order types + toggle in `DayBookFilterBar` | DONE (code) | `dayBookReport.ts`, `dayBookFilterHelpers.ts`, `DayBookFilterBar.tsx`, `DayBookView.tsx`, `DayBookModalsAndMenus.tsx` |
| 4. Orders, Challans & Rejections gated behind `orders_and_challans` in `F11 Features` | DONE (code) | `features.json`, `releaseScope.ts`, `voucherMatrix.ts`, `voucherTypeFeatures.ts` |
| 5. Non-taxable vouchers blocked from `voucher_gst_lines` & GSTR-1 / GSTR-3B | DONE (code) | `postVoucherGstHelper.ts`, `tests/phase11FundamentalAuditFixes.test.tsx` |
| 6. Value-only stock entries (`Qty = 0`) preserve direct `Amount` in manual entry | DONE (code) | `VoucherStockRowAmounts.tsx`, `VoucherStockRow.tsx`, `VoucherStockRowCells.tsx`, `voucherStockItemHelper.ts` |
| 7 & 8. Unified `F4` + `toggle_floating_voice` handler wired (0 missing handlers) | DONE (code) | `KeyboardManager.tsx` |
| All created/modified files <= 300 lines, semantic tokens only, zero `localStorage` | DONE | Verified by automated script before zipping |

## Click steps on your PC
1. Extract `LekhaPro_Phase1_to_11_Complete.zip` (or apply `LekhaPro_Phase11_FundamentalFixes_changes.zip` onto your Phase 1–10B folder).
2. Run `npm run typecheck` and `npx vitest run --reporter=dot tests/phase11FundamentalAuditFixes.test.tsx tests/voucherTypeTruthTable.test.ts tests/shortcutTruthSync.test.tsx`.
3. Open **F11 Features** → confirm **Orders, Challans & Rejections** appears and gates Orders/Challans/Notes in `F10` until turned on.
4. Create a **Receipt Note** for 10 PCS, then open **Purchase**, click **Link Note / Order**, select the Receipt Note, and save — confirm **Stock Summary** shows **10 PCS** (not 20 PCS).
5. Create a **Sales Order** or **Memorandum** — confirm it does NOT add stock or clutter default **Day Book** until **Include Orders / Memos** is ticked.
6. In a Sales or Purchase invoice, add an item with **Qty = 0** and type **1500** in **Amount** — confirm `1,500.00` stays and GST calculates cleanly.

## Suggested one-line commit message
```bash
git commit -m "fix(phase11): prevent note-to-bill stock double-count, isolate order lines, clean default DayBook, and gate orders/challans"
```
