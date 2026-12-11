# LekhaPro — Complete Software Progress & Updates Log

**Last Updated:** 07 December 2026  
**Version:** `1.0.0` (Offline Windows Desktop App — Electron 37 + React + TypeScript + SQLite)  
**Database Schema:** Version `33` (`92` SQLite tables, migrations `001` through `033`)  
**Installer Built:** `release/LekhaPro Setup 1.0.0.exe` (`103.6 MB`, rebuilt on `07-12-2026 21:36`)

---

## 1. Current Verified Health Status

Every check below was run and verified cleanly on the latest codebase:

| Verification Command | Latest Result |
| :--- | :--- |
| `npm run check` (`typecheck`, `lint`, `vitest`, `check:colors`, `check:wording`) | **PASSED** — `0` TypeScript errors, `0` ESLint errors, **200/200 test files (860/860 tests) passed**, colour budget `6/26`, wording check OK |
| `npm run build` (`tsc` + `vite build` + `build-electron.mjs`) | **PASSED** — `2,605` modules bundled cleanly |
| `npm run smoke` (Packaged SQLite & Migration self-check) | **PASSED** — `SMOKE OK` (schema version `33`, `92` tables) |
| `npm run test:e2e` (Live Electron Playwright desktop tests) | **PASSED** — **3/3 E2E specs passed** (`dailyFlow`, `keyboardParityAndFlows`, `tallyParityAndPrint`) |
| `npm run dist` (Windows NSIS `.exe` installer build) | **PASSED** — `release/LekhaPro Setup 1.0.0.exe` (`108,650,457` bytes) |

---

## 2. Core Accounting & Engineering Guarantees Built In

- **100% Offline SQLite Storage:** Zero cloud lock-in, zero browser `localStorage` business data, automatic `.lekhabak` backups with integrity checks.
- **Zero Floating-Point Money Errors:** All currency stored as integer **paise** and all stock quantities stored as integer **thousandths (`qty_milli`)**.
- **Strict Double-Entry Enforcement:** Every posted voucher checks `Total Debit == Total Credit` in code and inside a single atomic SQLite transaction.
- **Immutable Audit Trail:** Posted vouchers are never physically deleted (cancelled/voided + SHA-256 edit log chain + `audit_log`).
- **13 Indian Organisation Types Ready:** Proprietorship, Partnership, LLP, HUF, Individual Professional, Charitable Trust/NGO, Educational Trust, Section 8, Co-operative Society, Housing Society/RWA, Private Limited, AOP/BOI, and OPC — automatically configuring Chart of Accounts and ICAI / Schedule III / Trust / Society statement formats.
- **Keyboard-First Workflow:** Tally-style shortcuts centralized in `src/shortcuts/shortcutMap.ts`, tabbed workspace (pinned Home tab), universal `Alt+G` Go-To search, and `Ctrl+N` calculator.

---

## 3. Chronological Progress & Major Feature Updates

### Foundation, Core Engines & Desktop Shell (v1.0 Core + Phases A–U)
- **Database & Performance (Tasks 6.4–6.13):** Financial years & Year-End Closing Wizard, period lock dates, sequential voucher series numbering, basis-point tax/interest rates, composite indexes, FTS5 full-text search index, paginated voucher IPC, and worker-thread offloading.
- **Core Accounting & Voucher Engine:** Double-entry posting engine, voucher behaviour matrix, bill-by-bill tracking (`NewRef`, `AgstRef`, `Advance`, `OnAccount`), cost centres, recurring vouchers, and multi-currency forex vouchers.
- **Inventory & Costing:** Stock groups, godowns, compound units, batch/expiry tracking, serial number tracking, BOM manufacturing, landed cost, FIFO/Weighted Average valuation, and item profitability reports.
- **Banking & Cash Controls:** Bank Reconciliation Statement (BRS), statement CSV auto-match, cheque management, Post-Dated Cheques (PDC), and negative cash/stock & credit-limit controls.
- **Statutory Tax Engines:** Complete GST suite (GSTR-1 all tables + JSON export, GSTR-3B + tax set-off + JSON export, GSTR-2B import & reconciliation, E-Way Bill & E-Invoice JSON, GST Health Check), TDS/TCS calculation & Form 26Q/16A, Income Tax computation (including 1961 ↔ 2025 Act mapping), Fixed Assets block depreciation, and Compliance Calendar.
- **Institution & Trust Module:** School/college student DCB fee management, earmarked/grant fund accounting, and Section 80G / 133 donations with Form 10BD.
- **Shell, Themes & Security:** 5 accessible themes (`Ledger Light`, `Ledger Dark`, etc.) with semantic tokens and text-size scaling, bundled regional Indian fonts, plain-English wording glossary, RBAC login profiles with `scrypt` password hashing, and per-company authorization locks.

### Keyboard Parity, Reports, Tally Migration & Print Fidelity (Phases 1–25)
- **Gateway & Report Keyboard Parity:** Full arrow-key, `Enter`, `Space`, `Home`/`End`/`PgUp`/`PgDn`, `Esc`, and `Backspace` navigation across Gateway menu, Day Book, Trial Balance, Balance Sheet, Profit & Loss, Stock Summary, Bills Outstanding, and Ledger Statement with modal keyboard isolation.
- **Tally XML, Live Port 9000 & Excel/CSV Migration:** Multi-file XML merger, Running Books vs FY Split migration, Live Desktop Tally Sync (Port 9000) with automatic chunk fallback, Excel/CSV column mapper, and company profile mismatch protection.
- **Trial Balance & Statement Polish:** Multi-level expandable Trial Balance tree, ICAI vertical + Tally T-format views with identical totals, Period From–To movement folding into Opening Balances, and Trial Balance Difference Detective modal.
- **Display vs Alter Safety & Statutory A4 Print:** Existing vouchers open in safe Read-Only Display mode (`Ctrl+E` to Alter) without mutating imported GST/ledgers; A4 Tax Invoice print preview with Buyer/Consignee blocks, 2-tier HSN summary, round-off display, tax in words, multi-page preview, and thermal POS receipts.

### Declutter, Simple Vouchers & Custom Output Studio (Phases 26–31)
- **Phase 26–27 (Industry Polish & Universal Settings Keyboard):** Full keyboard navigation across unified Settings (`F11`/`F12`) and industry-specific polishing.
- **Phase 28 (Simple Vouchers):** Streamlined Item Invoice grid (6-column simple default vs optional detailed tax/HSN columns), cleaner sticky summary bar, and faster entry flow.
- **Phase 29 (Invoice Output Customization):** Configurable A4/thermal invoice print layout options (column toggles, bank details, declarations, headers, and preview controls).
- **Phase 30 (Custom Export Studio):** Unified report export customization for CSV/Excel/print output.
- **Phase 31 (Whole-App Keyboard Polish):** Final keyboard focus, tab-memory restoration, and shortcut consistency across all screens.

### Deep Internal & Live-Screen Audit Fixes (Phases 32–35 — Latest Release)
Triggered by live testing of the installed `.exe` on real company books (`M.S.AGENCIES`) plus a full internal engine audit:

- **Phase 32 — Voucher Integrity, Read-Only Safety & Round-Off Clarity:**
  - Locked all header inputs, voucher type bar, mode switches (`Item Invoice` / `Accounting Invoice` / `Dr/Cr`), and `Options` button while in **Voucher Display (Read-Only)**; eliminated ghost dirty dots (`•`).
  - Resolved the 10-paise contradiction between `Net Total` and `Dr = Cr`: footer now displays `Bill Net: ₹... · Balanced: Dr ₹... = Cr ₹...` and computes Amount in Words from the customer net bill.
  - Replaced misleading `Simple 6-Col` active label with `Detailed Tax Cols (Click for 6-Col)` and compacted party card height for 720p screens.
  - Preserved detected GST slab when altering imported vouchers whose line items carried `0%`, allowed updating manual `voucherNumber` on edit, and cleaned old `voucher_entry_costcentres` rows before re-saving.

- **Phase 33 — GST Returns (`GSTR-1` / `GSTR-3B` / `GST Summary`), Health Check & Credit/Debit Notes:**
  - Fixed silent Nil-rated tax loss: invoices with `0%` item lines and voucher-level CGST/SGST/IGST (e.g. `#1601`) now attribute exact proportional tax and GST slab (`18%`) into `voucher_gst_lines`, **GSTR-1**, **GSTR-3B**, and **GST Summary** (including automatic recovery for already-imported databases).
  - Added `GST_LINES_TAX_MISMATCH` and placeholder `9999` HSN checks to GST Health Check, wired `gst:healthCheck` for System Diagnostics, and added a 1-click **`Fix Tax Classification Mismatches`** repair button inside GST Returns.
  - Unified Credit Note, Sales Return, Purchase Return, and Supplier Debit Note signs across GSTR-1, GSTR-3B, Books-vs-GST Reconciliation, GST Summary, revenue-ledger detection, and outward stock warnings.

- **Phase 34 — Trial Balance `Stock-in-Hand`, Opening Bills & Tally Sync Diagnostics:**
  - Fixed the broken Tally TDL alphabetical ledger chunk formula (`$$StringFind` → `$$Upper:($$StringPart:$Name:0:1)`).
  - Added `<BATCHALLOCATIONS.LIST>` fallback for stock item opening quantities/values and imported `<LEDGER>` `<BILLALLOCATIONS.LIST>` opening bills into `ledger_opening_bills` (migration `033`) so FY receipts knock off opening dues accurately.
  - Relaxed the strict `₹1.00` cutoff on `Stock-in-Hand (Opening)` sync when Credits exceed Debits, and added a 1-click **`Repair Stock-in-Hand Opening`** button inside Trial Balance Difference Detective.
  - Added `external_guid` tracking on vouchers so re-importing altered Tally vouchers updates them in place without duplicates, plus a 12-month **Monthly Coverage Audit** grid after import that flags empty months immediately.

- **Phase 35 — Monthly Summary Chart, Missing-Month Alerts, Live Report Refresh & `.exe` Rebuild:**
  - Fixed the blank Monthly Activity bar chart caused by zero-height CSS flexbox percentages by switching to explicit pixel bar heights (`54px` stage) with compact Rupee labels (`₹1.66L`) above active bars.
  - Compacted Monthly Summary rows for 720p screens, auto-highlighted the latest active month (`Mar 2026`), and added a **Partial-Year Data** missing-months banner with a **`Hide 0 Months`** toggle.
  - Replaced `vouchers.length` hooks with a stable content fingerprint (`buildVoucherVersionKey`) across all 7 financial report views so altering or cancelling a voucher updates every open report immediately.
  - Rebuilt and verified [LekhaPro Setup 1.0.0.exe](file:///c:/Users/shohi/Downloads/lekha/release/LekhaPro%20Setup%201.0.0.exe).
