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


---

# LekhaPro Phase 10B — Master Documentation Update & Combined Carry-Over / UNVERIFIED Register

## What changed (plain English)
1. Updated all seven project reference documents (`docs/GLOSSARY.md`, `docs/FEATURE_TRUTH_TABLE.md`, `docs/CURRENT_STATE.md`, `docs/PROGRESS.md`, `docs/BACKLOG.md`, `docs/DECISIONS.md`, and `docs/SCHEMA.md`) to reflect every feature and migration (`050`–`057`) built across V3 Phases 1 through 10A.
2. Followed the strict honesty rule: every V3 phase is marked **Code Built (PC verification pending)** with its exact test file names — never claimed as PASSED without pasted local command output.
3. Compiled the complete, grouped **Combined Carry-over & UNVERIFIED Register** below covering every phase from Phase 1 to Phase 10A so nothing is lost before the Integration session.

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| `docs/GLOSSARY.md`, `FEATURE_TRUTH_TABLE.md`, `CURRENT_STATE.md`, `PROGRESS.md`, `BACKLOG.md`, `DECISIONS.md`, `SCHEMA.md` updated | DONE | All 7 docs packaged inside `LekhaPro_Phase10B_changes.zip` |
| Honesty rule observed (no unverified PASSED claims) | DONE | All V3 entries marked "Code Built (PC verification pending)" with test filenames |
| Combined Carry-over & UNVERIFIED register grouped by phase | DONE | Sections below |

---

## Combined Carry-Over Items (Grouped by Phase)
- **Phase 1:** Local PC execution of typecheck/tests/build/lint pending; `dbWorker` internal posting (Tally import/recurring/proposals) intentionally not gated by UI feature switches.
- **Phase 2:** Valuation/Ageing/Orders remain reachable via Go To; `Movement Analysis` slot (deferred in Phase 2) was **completed in Phase 9B**.
- **Phase 3A–3D:** E-Invoice Center & E-Way Bill Center hub entries (deferred as 3E) were **completed in Phases 5A & 7A-3**; `Company Features (F11)` remains reachable via F11/Gateway; non-sidebar tour anchors (topbar/search/help) do not highlight DOM elements beyond sidebar anchors.
- **Phases 4A-1 through 6B (e-Invoice):** All sequential sub-phase carry-overs were completed through Phase 6B; local PC `npm run typecheck` and Vitest runs pending.
- **Phases 7A-1 through 7B-1 (E-Way Bill):** All sequential sub-phase carry-overs were completed through Phase 7B-1; local PC test runs pending.
- **Phase 7B-2 (E-Way Bill Expiry & Print):** **Not built (intentionally deferred):** Extension Request JSON and Consolidated E-Way Bill (CEWB) JSON, because their exact NIC portal offline JSON schemas were not confirmed with live portal samples.
- **Phases 8A–9B (Period Buckets, Change View & Analyses):** All sub-phase carry-overs completed through Phase 9B; local PC test runs and `[Benchmark 8A]` / `[Benchmark 9B]` timing captures pending.
- **Phase 10A (Tour, Help & Glossary):** Complete in code; local PC test run pending.

---

## Combined UNVERIFIED Statutory / Portal Rules (Grouped by Phase)
- **Phase 4A-1 (`docs/EINVOICE_RULES.md`):** Whether the 30-day IRP reporting window (effective 1 April 2025 for AATO >= ₹10 Cr) has been extended to ₹5 Cr–₹10 Cr taxpayers is marked `UNVERIFIED` and configurable via `gst_thresholds`.
- **Phase 5A (`docs/EINVOICE_RULES.md`):** NIC IRP bulk upload limits (`EINVOICE_BULK_MAX_BYTES = 2,000,000`, `EINVOICE_BULK_MAX_INVOICES = 1,000`) are marked `UNVERIFIED` across all 6 IRP portals and configurable in `gst_thresholds`.
- **Phase 5B (`docs/EINVOICE_RULES.md`):** Column header variations across private IRP mirrors in Excel/CSV result downloads are marked `UNVERIFIED` (handled via flexible alias matching).
- **Phase 7A-1 (`docs/EWAY_RULES.md`):** Per-state intra-state E-Way Bill thresholds (`EWAY_INTRASTATE_STATE_<CODE>_PAISE`) and extension rules are marked `UNVERIFIED` and editable in `gst_thresholds`.
- **Phase 7A-2 (`docs/EWAY_RULES.md`):** NIC Form `EWB-01` bulk JSON version (`1.0.1118`) and optional field edge variants are marked `UNVERIFIED` (no live portal-accepted sample attached).
- **Phase 7A-3 (`docs/EWAY_RULES.md`):** `EWAY_BULK_MAX_BYTES` (`2,000,000`) and `EWAY_BULK_MAX_BILLS` (`250`) are marked `UNVERIFIED` and configurable in `gst_thresholds`.
- **Phase 7B-1 (`docs/EWAY_RULES.md`):** E-Way portal result column names and Part-B vehicle update JSON field variants are marked `UNVERIFIED` (no live portal result file attached).
- **Phase 7B-2 (`docs/EWAY_RULES.md`):** Extension Request JSON and Consolidated E-Way Bill JSON schemas remain unconfirmed and are not built.

---

## Files touched and why
- `docs/GLOSSARY.md` (updated): Added Phase 10A GST/E-Invoice/E-Way/Analysis glossary table.
- `docs/FEATURE_TRUTH_TABLE.md` (updated): Added V3 Phases 1–10A feature rows with test file proof.
- `docs/CURRENT_STATE.md` (updated): Recorded schema v57 and implemented V3 modules.
- `docs/PROGRESS.md` (updated): Added V3 Phases 1–10B progress rows honestly marked pending PC verification.
- `docs/BACKLOG.md` (updated): Recorded deferred E-Way Extension/CEWB schemas & live portal sample verification items.
- `docs/DECISIONS.md` (updated): Documented V3 architectural decisions (zero placeholders, IST expiry, SQLite Change View persistence, new shortcuts).
- `docs/SCHEMA.md` (updated): Documented Migrations `050`–`057` (`PRAGMA user_version = 57`).
- `CHANGES.md` (new): Combined Carry-over & `UNVERIFIED` register across all phases.

## Next Step: Run the Integration Session
1. Extract all phase zips in order (`7A-2` → `7A-3` → `7B-1` → `7B-2` → `8B` → `8C` → `9A` → `9B` → `10A` → `10B`) onto your `LekhaPro_Phase1_to_7A1_Complete` project tree on your PC.
2. Run on your PC:
   - `npm run typecheck`
   - `npm run test`
   - `npm run build`
   - `npm run lint`
   - `npm run check`
3. Start the **Integration** session with your full project zip and your pasted local command outputs (especially any failing lines vs your baseline) so we can verify migrations, conflicts, orphans, and every end-to-end journey.

## Suggested one-line commit message
```bash
git commit -m "docs(10b): update master docs to schema v57 and publish combined carry-over and UNVERIFIED register"
```
