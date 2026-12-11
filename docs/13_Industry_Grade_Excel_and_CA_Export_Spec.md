# 13. Industry-Grade Excel, Filtered Registers & CA Audit Pack Export Specification

> **Purpose:** Guarantees that every Excel export across LekhaPro — including **Day Book Detailed Journal entries**, **Ledger Vouchers**, **Financial Statements**, **GST/TDS Registers**, and the **CA / Auditor Download Pack** — matches top-tier Indian accounting software standards.

---

## 1. Detailed Journal & Day Book Dr/Cr Export (`src/shared/registerExportBuilders.ts`)
When the user opens **Day Book** (or filters to **Journal**, **Payment**, **Receipt**, **Contra**, **Sales**, or **Purchase**) in **Detailed** mode and clicks **Export -> Excel (.xlsx)**:
1. **Stacked Debit & Credit Lines:** Each voucher renders as a softly shaded **Voucher Header Row** (`#EEF2F8`, bold Navy text) followed immediately by indented **`Dr` and `Cr` child rows** (`#F8FAFC`) with separate, pure numeric **`Debit (₹)`** and **`Credit (₹)`** columns so a Chartered Accountant can run `=SUM()` formulas directly in Excel.
2. **Wrapped Date, Particulars & Narration:** The `Date` column formats cleanly as `DD-MMM-YYYY` with `wrapText="1"`, `Particulars` and `Narration` rows wrap automatically, and row heights scale dynamically (`estimateRowHeight`) so zero text is ever clipped.
3. **Plain-Text Voucher Numbers & Blank Zeros:** Voucher numbers (e.g., `1543`) write as `inlineStr` (never `1,543.`), and empty Debit/Credit cells stay blank (never cluttered with `₹0.00`).
4. **Filter Fidelity:** Every active UI filter (Voucher Type, Date Range, Search Query, Audit Pill, Multi-Filter criteria, or `Space`-marked rows) restricts the exported dataset strictly to the visible/marked rows, recomputes Grand Totals on those exact rows, and prints an **"Applied Filters:"** metadata banner at the top of the sheet.

---

## 2. Colourful Corporate Accounting Styling (`src/utils/xlsxStylesAndZip.ts` & `xlsxWriter.ts`)
- **Deep Navy Headers (`#1E3A5F`):** White bold wrapped text with medium bottom rule and frozen pane (`ySplit`) + `<autoFilter>`.
- **Subtle Zebra Striping (`#F8FAFC`) & Thin Gridlines (`#E2E8F0`):** Clean scannability on both desktop screens and black-and-white laser printers.
- **Indian Currency & Dr/Cr Custom Number Formats:**
  - Currency: `"₹"#,##,##0.00` (`numFmtId="164"`)
  - Running Balance: `"₹"#,##,##0.00" Dr";"₹"#,##,##0.00" Cr";"-"` (`numFmtId="166"`)
- **Double-Ruled Grand Totals (`#E2E8F0`):** Bold text with top thin border and classic accounting double bottom border.
- **Print-Ready Page Setup:** Automatic Landscape A4 for wide registers (`>= 6` columns), Portrait A4 for statements, `fitToWidth="1"`.

---

## 3. Chartered Accountant (CA) Multi-Sheet Audit Workbook (`electron/engine/backup/auditorWorkbookBuilder.ts`)
When the user clicks **Download CA / Auditor Pack** inside the CA module (`BackupRestoreView` / `Tools -> Send to CA`):
- Bundles a **colourful 8-sheet Excel Workbook** (`LekhaPro_CA_Audit_Workbook_<Company>_<FY>.xlsx`) with colour-coded worksheet tabs (`Cover_Summary`, `Trial_Balance`, `Balance_Sheet`, `Profit_and_Loss`, `DayBook_Detailed`, `GST_Summary`, `Bills_Outstanding`, `Audit_Edit_Log`), plus the machine-readable JSON/CSV portal files, saved via the universal `PathPickerModal` folder picker.

---

## 4. Chronological Ordering Standard (Option A — Applied Everywhere)
- **Default Order (`date_asc` — `1st -> 31st`):** Ledger Vouchers, Trial Balance / Monthly Summary drill-downs, Day Book (`dayBookReport.ts` & `DayBookView.tsx`), and all Excel/CSV exports default to **chronological ascending** (`date -> voucherNumber -> id`) so Opening-to-Closing balances and running balances flow forward naturally.
- **Day Book Auto-Scroll to Latest Entry:** When Day Book opens in `date_asc` mode, the list automatically focuses and scrolls to the bottom row (today's latest transaction) for instant daily checking.
- **One-Click Toolbar Toggle (`Oldest ↑` / `Newest ↓`):** `ReportToolbar.tsx`, `DayBookView.tsx`, and `LedgerStatementView.tsx` expose a one-click **Oldest / Newest** sort toggle directly in the toolbar (persisted via `ReportConfigContext` in SQLite).
