# LekhaPro — Universal Phased Upgrade Roadmap (Phases 1–7)

> **Purpose:** Complete, error-proof, application-wide engineering blueprint for upgrading LekhaPro. Whenever an issue is found on one screen (e.g., Sales Voucher, Balance Sheet, T-Format Export, or Invoice Print), **fix the shared engine, hook, and layout universally** so every report, register, master list, and voucher screen across the entire app inherits the fix automatically.

---

## How Hydrogen Must Execute Every Phase (Zero-Error Workflow)

Follow these exact steps on **every** phase so you never hit build, lint, modal, wording, or file-size errors:

1. **Read First:** Read `AGENTS.md`, read the target Phase in this file, and read every source file & existing test file named in that Phase BEFORE writing code.
2. **Check Line Counts First:** Run `(Get-Content <file>).Count` on any file you plan to edit. **Rule 10 (`AGENTS.md`): every code file must stay strictly `< 300` lines.** If a file is already `>= 275` lines, split helper functions into a new file *first* rather than pushing it over 300 lines.
3. **Windows PowerShell 5.1 Only:** Never use `&&` or `||` or bash commands (`head`, `tail`, `grep`, `rm -rf`). Use `;` and PowerShell cmdlets (`Get-ChildItem`, `Select-String`, `Get-Content`).
4. **Mandatory Quality Gates:**
   - **Money & Quantities:** All money = integer **paise** (never floats). All quantities = integer **thousandths (`qty_milli`)**. Display strings ONLY via `src/utils/formatters.ts`.
   - **Storage:** **SQLite only** — NEVER `localStorage` or `sessionStorage`.
   - **Semantic Theme Tokens Only:** NEVER use raw Tailwind colors (`bg-blue-600`, `text-gray-500`, `bg-white`, `#hex`). Always use semantic tokens (`bg-surface`, `bg-surface-subtle`, `bg-app`, `bg-accent`, `text-fg`, `text-fg-muted`, `border-line`, `text-success`, `text-warning`, `text-danger`) — enforced by `npm run check:colors`.
   - **No "Tally" in UI Copy:** Never put the word `"Tally"` in visible UI text — enforced by `npm run check:wording`.
   - **Modals:** Every modal must use `ModalShell` (`src/components/common/ModalShell.tsx`) — enforced by `npm run check:modals`.
   - **No Unapproved Libraries:** Zero `npm install`. Use Node's built-in `zlib` / `fs` / `crypto`.
5. **Verification Order After Edits:**
   1. Check line counts of all modified/created files (`< 300` lines each).
   2. Run targeted Vitest files first (`npx vitest run <test_files>`).
   3. Run `npm run typecheck`.
   4. Run `npm run check:colors`, `npm run check:wording`, `npm run check:modals`.
   5. Run full `npm run test` and `npm run build` (must both exit `0`).
6. **Final Report Format (`AGENTS.md`):**
   - Plain English summary (5 lines max — no technical jargon).
   - Exact steps the accountant should click to verify.
   - Exact `npm run test` and `npm run build` results.
   - Suggested 1-line Git commit message.

---

## Core Universal Architecture Rule

**NEVER patch a single screen in isolation.**
- **Vouchers:** Apply Universal Smart View across **all invoice-class vouchers** (`Sales`, `Purchase`, `Credit Note`, `Debit Note`, `Quotation`, `Proforma Invoice`) and hide dead type-switcher bars across **all voucher types**.
- **Expand/Collapse:** Use **one shared hook** (`src/hooks/useReportExpansion.ts`) across **all 6 expandable tree screens** so clicking Detailed/Summarized or pressing `F5`/`Alt+F1` or toggling inside `F12` resets manual expansions everywhere.
- **Excel / CSV Export:** Upgrade the central export pipeline (`electron/engine/xlsxWriter.ts`, `electron/db/exportHandlers.ts`, `src/services/exportService.ts`, `src/shared/reportExportBuilders.ts`, `src/shared/registerExportBuilders.ts`, `src/components/common/CustomExportModal.tsx`) and wire **all 13 exportable screens** to pass their live filtered/F12-configured/expanded dataset.
- **Printing & Defaults:** Upgrade the central print engine (`src/theme/printTokens.css`, `src/utils/printHelper.ts`, `electron/engine/printDefaultsEngine.ts`, `PrintConfigPanel.tsx`, `PrintPreviewToolbar.tsx`) so **all 15+ printable screens** and all invoice/voucher prints work cleanly and remember "Save as Default" in SQLite.

---

## Overview of All 7 Phases

| Phase | Title | Scope | Status |
|---|---|---|---|
| **Phase 1** | Direct Live Sync (Port 9000) Accuracy & Pre-Import Fidelity | Live Sync engine, date-range verification, opening stock warning | **DONE** (210 test files / 918 tests passed, build passed) |
| **Phase 2** | Universal Smart Invoice Screen & Voucher Header Cleanup | All invoice-class & accounting voucher screens | **DONE** (211 test files / 921 tests passed, build passed) |
| **Phase 3** | Universal Expand/Collapse Reset, Trial Balance & Monthly Summary | All 6 expandable tree screens + TB opening diff + Monthly Summary | **DONE** (212 test files / 925 tests passed, build passed) |
| **Phase 4** | Universal WYSIWYG Styled `.xlsx` & Side-by-Side T-Format Export Engine | All 13 exportable screens + Export Studio (`Alt+E`) | **DONE** (213 test files / 930 tests passed, build passed) |
| **Phase 5** | Universal Clean Printing & SQLite "Save as Default" Print Settings | All 15+ printable reports, invoices, receipts & vouchers | **DONE** (214 test files / 934 tests passed, build passed) |
| **Phase 6** | Full Voucher & Dead-Button Audit (All 16 Voucher Types) | Every button/icon across Create & Display modes | **DONE** (215 test files / 936 tests passed, build passed) |
| **Phase 7** | Final Verification & Fresh Windows `.exe` Installer | `npm run check`, `npm run test`, `npm run build`, `npm run dist` | **DONE** (`release/LekhaPro Setup 1.0.0.exe` rebuilt, all 215 files / 936 tests passed) |

---

## Phase 1 — Direct Live Sync (Port 9000) Accuracy *(Completed)*

- Switched voucher batch fetching from single-day `Day Book` to `Voucher Register` + `inspectVoucherDatesInRange` + TDL date-filtered `LekhaVoucherCol` fallback (`electron/engine/liveTallyQueries.ts`, `electron/engine/liveTallyDateHelpers.ts`, `electron/engine/liveTallyTransport.ts`, `electron/engine/liveTallyConnector.ts`).
- Added `ACCOUNTINGALLOCATIONS.*`, `BILLALLOCATIONS.*`, `BATCHALLOCATIONS.*`, and `LASTVOUCHERDATE` fetches.
- Fixed Pre-Import opening stock warning (`src/services/tallyBundleMerger.ts`), parse logs (`electron/engine/tallyNodeXmlParser.ts`), and empty default dates (`src/components/utilities/LiveConnectorPanel.tsx`).

---

## Phase 2 — Universal Smart Invoice Screen & Voucher Header Cleanup

### Universal Scope
Applies to **all invoice-class vouchers** (`Sales`, `Purchase`, `Credit Note`, `Debit Note`, `Quotation`, `Proforma Invoice`) and **all voucher headers/footers** across the entire voucher system.

### Exact Requirements & Ripple Effects to Handle
1. **Remove `Item Invoice | Accounting Invoice | Dr/Cr` Toggle Completely:**
   - Remove the 3-button mode pill in `src/components/vouchers/VoucherHeader.tsx` (around lines 117–142).
   - Check `Ctrl+H` (`toggle_voucher_mode` / `voucherFlipHelper` / `useVoucherForm.ts` / `src/shortcuts/shortcutMap.ts`): on invoice-class vouchers (`Sales`, `Purchase`, `Credit Note`, `Debit Note`, `Quotation`, `Proforma Invoice`), `Ctrl+H` must **NOT** flip into hidden Accounting or raw Dr/Cr grid modes. Keep `Ctrl+H` working only for `Payment`, `Receipt`, `Contra`, and `Journal` (Simple vs Double-Entry Dr/Cr).
2. **One Universal Smart View (Items + Services/Ledgers + Charges Together):**
   - In `VoucherView.tsx`, always render the single Universal Smart Invoice layout for all invoice-class vouchers:
     - Stock item rows (`VoucherStockGrid.tsx`) — optional if the invoice is pure service!
     - Direct service / revenue / expense ledger lines & additional invoice charges (`InvoiceChargesSection.tsx` — Freight, Packing, Discount, Round-Off, Service Ledgers) in the same view, with automatic `Dr == Cr` entry generation on save.
   - **Critical Edge Case (Do Not Break Imported Accounting-Only Invoices):**
     - Many imported or service Sales/Purchase vouchers have `items: []` (0 stock items) and only ledger entries (e.g., `Dr Cash 2,602` / `Cr GST State Sales 2,205` / `Cr CGST 198.45` / `Cr SGST 198.45` / `Cr Round Off 0.10`).
     - Ensure `VoucherView.tsx` + `useVoucherForm.ts` + `voucherSubmitHelper.ts` display those ledger lines clearly inside the Universal Smart View (never blank, never forcing a stock item row to save, and preserving exact stored totals/taxes on Display/Alter).
3. **Hide `<VoucherTypeBar>` (`Contra | Payment | Receipt | Journal | Sales | ...`) When Opened:**
   - In `VoucherHeader.tsx`, do **NOT** render `<VoucherTypeBar>` inside a disabled `<fieldset>`, and **hide `<VoucherTypeBar>` completely** when:
     - `isDisplayMode` is `true` (viewing an existing voucher from Day Book / Ledger Vouchers), OR
     - `editingVoucherId` is set (altering an existing voucher), OR
     - The voucher tab was opened directly for a specific voucher type (e.g., from Gateway -> Sales Voucher, or `F8`).
   - Only show `<VoucherTypeBar>` if the user opened a generic "Vouchers" entry screen to pick a type (and even then, never disabled!). `F4`–`F9` keyboard shortcuts still work when creating a new voucher.
4. **Remove Duplicate `Alter Voucher (Ctrl+E)` Button:**
   - Currently `VoucherView.tsx` shows `Alter Voucher (Ctrl+E)` in the top Read-Only banner AND `VoucherFooter.tsx` shows another `Alter Voucher (Ctrl+E)` at the bottom right. Keep **one** clean `Alter Voucher (Ctrl+E)` button (in the top Read-Only banner) and remove the duplicate from `VoucherFooter.tsx`.

### Files to Inspect & Edit
- `src/components/vouchers/VoucherHeader.tsx` (check line count: ~273 lines — split or trim if needed to stay `< 300`)
- `src/components/vouchers/VoucherTypeBar.tsx`
- `src/components/vouchers/VoucherView.tsx` (~270 lines — split helper if adding logic)
- `src/components/vouchers/VoucherFooter.tsx`
- `src/components/vouchers/useVoucherForm.ts`
- `src/components/vouchers/voucherSubmitHelper.ts`
- `src/components/vouchers/InvoiceChargesSection.tsx`
- Check existing tests: `tests/phase28SimpleVouchers.test.tsx`, `tests/phase32VoucherReadOnlyAndRoundOff.test.tsx`, `tests/voucherDebitFirstRedesign.test.tsx` (update assertions that previously clicked `Accounting Invoice` or `Dr/Cr` on Sales, and add new tests for the Universal Smart View + hidden type bar).

### Verification
- Open existing Sales/Purchase vouchers (both item-based and accounting-only): zero `Item Invoice | Accounting Invoice | Dr/Cr` buttons, zero `Contra | Payment | ...` bar, only one `Alter Voucher (Ctrl+E)` button, all items/taxes/totals intact.
- Create & save (a) Sales with items + charges, (b) Sales with service ledger only (0 items): both balance `Dr == Cr` in SQLite.
- Run `npm run typecheck`, `npm run check:colors`, `npm run check:wording`, `npm run check:modals`, `npm run test`, `npm run build`.

---

## Phase 3 — Universal Expand/Collapse Reset, Trial Balance & Monthly Summary

### Universal Scope — All 6 Expandable Tree Screens
Create **one shared hook**: `src/hooks/useReportExpansion.ts` (`< 80` lines):
- Manages `expandedKeys: Set<string>` backed by `getTabMemory` / `setTabMemory` (tab memory, never `localStorage`).
- Accepts `isDetailed: boolean`. Uses a `useRef` to skip initial mount (so switching tabs preserves state), and whenever `isDetailed` **changes** (whether via toolbar Detailed/Summarized button, `F5`, `Alt+F1`, `FunctionStrip`, or `ReportF12Modal`), automatically clears `expandedKeys` to `new Set()` and resets `setTabMemory(tabId, memoryKey, [])`.
- Expose `{ expandedKeys, toggleKey, resetExpansion, setExpandedKeys }`.

Wire `useReportExpansion` into **ALL 6 expandable screens**:
1. `src/components/reports/BalanceSheetView.tsx` (+ `IcaiVerticalBalanceSheet.tsx`, `TFormatBalanceSheet.tsx`)
2. `src/components/reports/ProfitAndLossView.tsx` (+ `IcaiVerticalProfitAndLoss.tsx`, `TFormatProfitAndLoss.tsx`)
3. `src/components/reports/TrialBalanceView.tsx` (+ `TrialBalanceTable.tsx`)
4. `src/components/reports/StockSummaryView.tsx` (+ `StockSummaryTable.tsx`)
5. `src/components/masters/GroupSummaryView.tsx`
6. `src/components/masters/StockGroupTreeView.tsx`

*(Important check: inspect `TFormatBalanceSheet.tsx`, `TFormatProfitAndLoss.tsx`, `StockSummaryTable.tsx`, `GroupSummaryView.tsx`, and `StockGroupTreeView.tsx` — if any of them hold separate local `useState` for expanded rows, lift or sync it to `useReportExpansion` so NOTHING stays stuck open when toggling Detailed/Summarized!)*

### Trial Balance `Difference in opening balances` Row
- In `TrialBalanceTable.tsx` & `TrialBalanceStatusBar.tsx` (and `electron/engine/reports/trialBalanceReport.ts` if needed):
  - Distinguish **Opening Balance Difference** (`totOpDr !== totOpCr` while every voucher has `Dr == Cr`) from **Voucher Corruption** (`totalClosingDr - totalClosingCr !== openingDiff`).
  - When there is a net opening balance difference (`diffOp = totOpDr - totOpCr !== 0`) and vouchers themselves are balanced:
    - Render a clean italic row: `Difference in opening balances` placing `Math.abs(diffOp)` on the smaller side (Dr if `totOpCr > totOpDr`, Cr if `totOpDr > totOpCr`) so the Trial Balance Grand Totals match cleanly!
    - Replace the scary red "Trial Balance is Unbalanced" banner with an informative neutral/warning status bar showing `Difference in opening balances: ₹X.XX Dr/Cr` + the existing `Diagnose Difference` button.
    - Keep the red error banner ONLY if actual posted vouchers are unbalanced!

### Ledger Monthly Summary UI Fixes
- In `src/components/reports/LedgerMonthlySummaryView.tsx`:
  1. Fix sticky `Opening Balance` header z-index/positioning or padding so the **April** row is never half-clipped underneath it.
  2. Fix table scroll container height/flex (`min-h-0`, proper overflow) so **all 12 months (`Apr` through `Mar`)** display cleanly above `GRAND TOTAL` without cutting off `Mar 2026`.
  3. Fix bottom-right `Monthly Activity Chart` header spacing/height so `Apr 2025: Dr ... · Cr ... · Bal ...` never collides with bar value labels (`₹1.64L`).

### Verification
- Manually expand rows on all 6 screens -> click Summarized / Detailed (and press `F5`/`Alt+F1`) -> confirm **every** manually expanded row resets cleanly.
- Verify Trial Balance shows `Difference in opening balances` cleanly and Ledger Monthly Summary displays Apr–Mar + chart cleanly.
- Add Vitest tests for `useReportExpansion`, Trial Balance opening diff row, and Ledger Monthly Summary; run `npm run typecheck`, checks, `npm run test`, `npm run build`.

---

## Phase 4 — Universal WYSIWYG Styled `.xlsx` & Side-by-Side T-Format Export Engine

### Universal Scope — Central `.xlsx` Engine + All 13 Exportable Screens

#### 1. Shared Rich Export Data Model (`src/shared/exportWorkbookTypes.ts`, `< 80` lines)
Define a clean structured model that both CSV and styled `.xlsx` consume:
```ts
export interface StyledExportColumn {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  type?: 'text' | 'money' | 'qty' | 'number' | 'date' | 'rate';
  widthHint?: number;
}
export interface StyledExportRow {
  cells: Array<string | number | null>;
  rowKind?: 'section' | 'group' | 'ledger' | 'subtotal' | 'total' | 'note';
  indent?: number;
}
export interface StyledExportWorkbook {
  reportId: string;
  sheetName: string;
  title: string;
  companyName?: string;
  periodLabel?: string;
  filterSummary?: string; // e.g. "Format: T-Format | Scale: Actual | Hide Zero: Yes | Search: cash"
  columns: StyledExportColumn[];
  rows: StyledExportRow[];
}
```

#### 2. Dependency-Free Styled `.xlsx` Writer (`electron/engine/xlsxWriter.ts`, `< 290` lines)
- Use Node's built-in `zlib.deflateRawSync` + pure-TS CRC32/ZIP local-file + central-directory builder (matching how `electron/engine/xlsxReader.ts` avoids external libs).
- Include `[Content_Types].xml`, `_rels/.rels`, `xl/_rels/workbook.xml.rels`, `xl/workbook.xml`, `xl/styles.xml`, `xl/worksheets/sheet1.xml`.
- **Styling (`xl/styles.xml`)** — define clear cellXf indices:
  - `0`: Normal text (left-aligned, Calibri/Aptos 10pt)
  - `1`: Company Title (14pt bold, dark navy `#1E293B`)
  - `2`: Report Subtitle / Period / Applied Filters (10pt italic, muted slate `#475569`)
  - `3`: Table Header (10pt bold white `#FFFFFF` on dark slate/navy fill `#1E3A5F`, thin border, wrapped)
  - `4`: Section / Group Row text (10pt bold, soft tint `#EEF2F6`)
  - `5`: Section / Group Row money (`#,##,##0.00` right-aligned, bold, soft tint `#EEF2F6`)
  - `6`: Normal money (`#,##,##0.00` right-aligned — use Indian format `[>=10000000]##\,##\,##\,##0.00;[>=100000]##\,##\,##0.00;##,##0.00` or standard `#,##0.00` tested in Excel without error; test in XML so Excel never shows "repair workbook"!)
  - `7`: Normal number/qty (`0.00` or `#,##0.###` right-aligned)
  - `8`: Total Row label (10pt bold, soft accent fill `#E2E8F0`, top thin + bottom double border)
  - `9`: Total Row money (10pt bold, Indian/numeric format, `#E2E8F0`, top thin + bottom double border)
  - `10`: Indented Ledger Row text (left-aligned with `indent` in alignment `<alignment indent="..."/>` or leading spaces).
- **Auto-Column Widths:** Compute `maxLen` across header + every cell in that column (formatted string length + 4 padding, clamped between `10` and `52`) and emit `<cols><col min="1" max="1" width="..." customWidth="1"/>...</cols>`.
- **Real Numeric Cells:** When a cell value is a `number` (rupees = `paise / 100`), emit `<c r="B5" s="6" t="n"><v>12345.67</v></c>` so Excel `=SUM()` works! Only omit `<v>` / use string `<c t="inlineStr">` for blank/text cells.
- **Safety Pitfall:** Escape `& < > " '` in all XML strings and sanitize sheet name (`<= 31` chars, strip `[]:*?/\`). Keep `<row>` and `<c>` coordinates strictly ordered (`A1, B1, C1...`) so Excel opens with zero corruption warnings.

#### 3. 4-Layer IPC Bridge for `.xlsx` Save
1. `electron/engine/xlsxWriter.ts` — `buildStyledXlsxBuffer(workbook: StyledExportWorkbook): Buffer`
2. `electron/db/exportHandlers.ts` (register in `electron/db/ipcHandlers.ts`) — `ipcMain.handle('report:exportXlsx', async (_e, workbook) => ...)` opens `dialog.showSaveDialog` defaulting to `<Title>_<YYYY-MM-DD>.xlsx`, writes `Buffer` via `fs.writeFileSync`, logs audit/export, returns `{ success, filePath, canceled }`.
3. `electron/preload.cjs` — expose `exportStyledXlsx: (wb) => ipcRenderer.invoke('report:exportXlsx', wb)`.
4. `src/services/dbBridge.ts` & `src/services/exportService.ts` — `exportToXlsxXml` calls `bridge.exportStyledXlsx(...)` when in Electron, and falls back to `Blob` download of the `.xlsx` bytes (or `consumeStudioCapture` in tests) when in browser/test! **NEVER call `exportToCsv` inside `exportToXlsxXml`.**

#### 4. True Side-by-Side T-Format & WYSIWYG Builders (`src/shared/reportExportBuilders.ts`, `src/shared/registerExportBuilders.ts`)
- **Balance Sheet T-Format (`cfg.format === 'tformat'`):**
  - Columns: `['Liabilities', 'Amount (₹)', '', 'Assets', 'Amount (₹)']` (with optional spacer column width `3` in the middle).
  - Left side rows: Capital, Reserves/Surplus, Loans, Current Liabilities, Duties & Taxes, Net Profit (if profit), plus expanded sub-groups/ledgers when Detailed or manually expanded!
  - Right side rows: Fixed Assets, Investments, Current Assets, Closing Stock, Net Loss (if loss), plus expanded sub-groups/ledgers!
  - Zip left & right arrays to `max(left.length, right.length)` and put **TOTAL LIABILITIES** and **TOTAL ASSETS** aligned on the exact same final `total` row!
- **Profit & Loss T-Format (`cfg.format === 'tformat'`):**
  - Columns: `['Particulars (Dr / Expenses)', 'Amount (₹)', '', 'Particulars (Cr / Income)', 'Amount (₹)']`
  - Trading Account (Opening Stock + Purchases + Direct Expenses vs Sales + Direct Incomes + Closing Stock, Gross Profit/Loss balanced) followed by P&L Account (Indirect Expenses + Net Profit vs Gross Profit + Indirect Incomes) side-by-side with aligned Totals!
- **ICAI Vertical Format:**
  - Emit indented hierarchy (`section` -> `group` -> `ledger`), respecting `isDetailed`, `expandedLines`, `hideZero`, `scale`, and `filterCriteria` / `multiFilter`.

#### 5. Complete 13-Screen WYSIWYG Export Checklist
Verify **all 13** callers pass their **filtered, F12-configured, and expanded** rows + `filterSummary`:
1. `src/components/reports/BalanceSheetView.tsx`
2. `src/components/reports/ProfitAndLossView.tsx`
3. `src/components/reports/TrialBalanceView.tsx`
4. `src/components/reports/DayBookView.tsx`
5. `src/components/reports/LedgerStatementView.tsx`
6. `src/components/reports/StockSummaryView.tsx`
7. `src/components/reports/BillsOutstandingView.tsx`
8. `src/components/reports/GstSummaryView.tsx`
9. `src/components/reports/RatioAndCashFlowView.tsx`
10. `src/components/reports/UniversalReportView.tsx`
11. `src/components/audit/EditLogView.tsx`
12. `src/components/masters/BudgetsPanel.tsx`
13. `src/components/common/CustomExportModal.tsx` (`Alt+E` Export Studio — update Excel export button to use `xlsxWriter` / `exportToXlsxXml` with selected columns + filters).

### Verification
- Unit tests for `xlsxWriter.ts`: verify valid PKZIP magic bytes (`PK\x03\x04`), decompress `xl/worksheets/sheet1.xml` & `xl/styles.xml` with `zlib.inflateRawSync`, assert `<cols>` widths > 0, numeric `<c t="n">` cells, side-by-side T-Format columns, and header banner with active filter summary.
- Unit tests for WYSIWYG export builders confirming F12 options + search filters + manual expansions match exported rows.
- Run `npm run typecheck`, checks, `npm run test`, `npm run build`.

---

## Phase 5 — Universal Clean Printing & SQLite "Save as Default" Print Settings

### Universal Scope — All 15+ Printable Screens & Print Defaults in SQLite

#### 1. SQLite Migration & Engine for Print Defaults
- **Migration:** `electron/migrations/035_print_defaults.sql` (check latest migration first — currently `034_perf_tb_index.sql`):
  - `ALTER TABLE settings ADD COLUMN print_defaults_json TEXT;` (or safe migration helper).
- **Engine:** `electron/engine/printDefaultsEngine.ts` (`< 180` lines):
  - Profiles: `'invoice' | 'thermal' | 'voucher' | 'report'`.
  - Fields: `paperSize` (`A4` | `A5` | `Thermal80` | `Thermal58`), `orientation` (`portrait` | `landscape`), `copies`, `showLogo`, `showGstinAddress`, `showBankDetails`, `showHsnSummary`, `showTerms`, `showSignature`, `headerNote`, `footerNote`, `compactMode`.
  - `getPrintDefaults(db)` and `savePrintDefaults(db, profile, config, performedBy)` — writes inside a transaction AND inserts an `audit_log` row (`Rule 9` of `AGENTS.md`). **NEVER `localStorage`.**
- **IPC + Bridge:**
  - `electron/db/printHandlers.ts` (registered in `electron/db/ipcHandlers.ts`): `print:getDefaults`, `print:saveDefaults`.
  - Expose in `electron/preload.cjs` and `src/services/dbBridge.ts`.

#### 2. "Save as Default" UI Across Print Panels
- Wire into `PrintConfigPanel.tsx`, `PrintPreviewToolbar.tsx`, `TaxInvoicePrint.tsx`, `ThermalReceiptPrint.tsx`, and `ConfigurePrintingSection.tsx`:
  - Load saved defaults automatically from SQLite when opening any print preview.
  - Add **"Save as Default"** button (shows confirmation "Saved as default for future prints") and **"Reset to Standard"**.
  - Any future Sales Invoice, Receipt, Voucher, or Report print immediately uses the saved defaults.

#### 3. Clean Universal `@media print` Styles (`src/theme/printTokens.css`, `src/utils/printHelper.ts`, `ReportHeadingBar.tsx`)
Ensure **all 15+ printable screens** (`BalanceSheetView`, `ProfitAndLossView`, `TrialBalanceView`, `DayBookView`, `LedgerStatementView`, `StockSummaryView`, `BillsOutstandingView`, `RatioAndCashFlowView`, `UniversalReportView`, `TaxInvoicePrint`, `ThermalReceiptPrint`, `VoucherView`, `ChequeBookAndPrintModals`, `ChequeBounceAndAdviceModals`, `OutstandingReminderModal`, `Form16ACertificateCard`):
- Hide all screen-only chrome (`.no-print`, sidebars, tab bars, filter inputs, action buttons, scrollbars).
- Force clean light paper colors (white background, crisp black text, subtle gray borders) even when the app is in Dark Mode.
- Print Company Name, GSTIN, Report Title, Period, and active Filter summary cleanly at the top of page 1.
- Preserve **true side-by-side 2-column grid** for T-Format Balance Sheet & T-Format P&L on paper (`grid-template-columns: 1fr 1fr`, never stacking top-to-bottom in `@media print`).
- Use `thead { display: table-header-group; }` and `tr { break-inside: avoid; }`.

### Verification
- Vitest tests for `printDefaultsEngine.ts` (SQLite persistence + `audit_log` row) and `PrintConfigPanel` ("Save as Default" reloads automatically on next print).
- Inspect print CSS for T-Format 2-column preservation and dark-mode reset.
- Run `npm run typecheck`, checks, `npm run test`, `npm run build`.

---

## Phase 6 — Full Voucher & Dead-Button Audit (All 16 Voucher Types)

### Universal Scope
Audit every button, icon, dropdown, and shortcut across **all 16 voucher types** (`Sales`, `Purchase`, `Payment`, `Receipt`, `Contra`, `Journal`, `Credit Note`, `Debit Note`, `Stock Journal`, `Physical Stock`, `Delivery Note`, `Receipt Note`, `Rejections In`, `Rejections Out`, `Sales Order`, `Purchase Order`, `Quotation`, `Proforma Invoice`) in both **Create** and **Display (Read-Only)** modes:
- Zero dead or silently non-responsive buttons/icons.
- Edit-only buttons (`+ Alt+C`, delete line, mode toggles, recurring/barcode if disabled) are cleanly hidden in Read-Only Display mode instead of looking clickable while doing nothing.
- Every visible control works on both mouse click and keyboard (`Enter`, `Backspace`, `Esc`, `Ctrl+A`, `Ctrl+E`, `F4`–`F9`).
- Run `npm run typecheck`, checks, `npm run test`, `npm run build`.

---

## Phase 7 — Final Verification & Fresh Windows `.exe` Installer

1. Verify every modified/created code file across all phases is `< 300` lines and zero `localStorage` usage exists.
2. Run the full gate suite:
   - `npm run check` (`typecheck` + `lint` + `test` + `check:colors` + `check:wording` + `check:modals`)
   - `npm run build`
   - `npm run dist` (rebuilds `release/LekhaPro Setup 1.0.0.exe` and `release/win-unpacked/LekhaPro.exe`)
3. Report the exact file path and updated timestamp of `release/LekhaPro Setup 1.0.0.exe` so the user can close LekhaPro and install the update.

---

## Copy-Paste Prompts for the Hydrogen Model (Run One Phase at a Time)

### For Phase 2:
> Read `AGENTS.md` and `docs/UPGRADE_PHASES_ROADMAP.md`. Execute **Phase 2** only across all invoice-class and accounting voucher screens. Check file line counts first (`< 300` lines each), do not add libraries, and run `npm run typecheck`, `npm run check:colors`, `npm run check:wording`, `npm run check:modals`, `npm run test`, and `npm run build` before finishing.

### For Phase 3:
> Read `AGENTS.md` and `docs/UPGRADE_PHASES_ROADMAP.md`. Execute **Phase 3** only: create `useReportExpansion.ts` and wire it into all 6 expandable screens, add the Trial Balance `Difference in opening balances` row, and fix `LedgerMonthlySummaryView.tsx`. Check line counts (`< 300` lines each) and run all checks, `npm run test`, and `npm run build`.

### For Phase 4:
> Read `AGENTS.md` and `docs/UPGRADE_PHASES_ROADMAP.md`. Execute **Phase 4** only: build the dependency-free `electron/engine/xlsxWriter.ts`, wire the 4-layer IPC + `exportService.ts` + `CustomExportModal.tsx`, implement side-by-side T-Format export, and ensure all 13 exportable screens export 100% WYSIWYG filtered/F12 data. Keep all files `< 300` lines and run all checks, `npm run test`, and `npm run build`.

### For Phase 5:
> Read `AGENTS.md` and `docs/UPGRADE_PHASES_ROADMAP.md`. Execute **Phase 5** only: add SQLite print-defaults migration + `printDefaultsEngine.ts` + IPC + "Save as Default" across print panels (never `localStorage`), and upgrade `printTokens.css` across all 15+ printable screens (including side-by-side T-Format printing). Keep all files `< 300` lines and run all checks, `npm run test`, and `npm run build`.

### For Phase 6:
> Read `AGENTS.md` and `docs/UPGRADE_PHASES_ROADMAP.md`. Execute **Phase 6** only: audit all voucher types in Create and Read-Only Display modes so zero dead buttons remain and keyboard/mouse parity holds. Keep all files `< 300` lines and run all checks, `npm run test`, and `npm run build`.

### For Phase 7:
> Read `AGENTS.md` and `docs/UPGRADE_PHASES_ROADMAP.md`. Execute **Phase 7**: run `npm run check`, `npm run build`, and `npm run dist` to produce a fresh `release/LekhaPro Setup 1.0.0.exe`, and report the exact file path and timestamp.
