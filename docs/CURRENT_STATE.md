# LekhaPro: Current State Inventory (Phase 0 Baseline)

Date: November 19, 2026
Version: 1.0.0-prototype

## How to Run the Prototype on Windows

1. **Install Dependencies:**
   ```powershell
   npm install
   ```

2. **Run in Browser Development Mode:**
   ```powershell
   npm run dev
   # Opens at http://localhost:3000
   ```

3. **Run as Native Windows Desktop Software (Electron):**
   ```powershell
   npm run desktop
   # Or double-click LekhaPro.vbs (silent) or LekhaPro-Windows.bat
   ```

4. **Build Production Assets:**
   ```powershell
   npm run build
   ```

---

## Screen & Feature Inventory

| Screen / Component | File Location | Status | What It Does |
|---|---|---|---|
| **Top Navigation Bar** | `src/components/layout/TopBar.tsx` | Working | Company profile selector, FY badge, Go To (Alt+G), Visual/Classic toggle, 1-Click Backup & Restore. |
| **Gateway Menu (25%)** | `src/components/layout/GatewayMenu.tsx` | Working | Classic Tally vertical menu with hotkeys (C, A, V, D, B, P, T, S, G, U, F). |
| **Function Ribbon (10%)** | `src/components/layout/FunctionRibbon.tsx` | Working | Always-visible function keys (F2, F4, F5, F6, F7, F8, F9, F11, Alt+G, Esc). |
| **Simplified Dashboard** | `src/components/dashboard/DashboardView.tsx` | Working | Clean visual desk, interactive 4-step business journey flow, large quick action cards, peace-of-mind cards, optional figures toggle. |
| **Voucher Modal (F4-F9)** | `src/components/vouchers/VoucherModal.tsx` | Working (Large: 870 lines) | Dual-mode voucher entry (Guided visual & Classic Dr/Cr), party selector, stock line items, auto CGST/SGST/IGST tax calculation, strict double-entry check. |
| **Inline Master Creator** | `src/components/masters/InlineMasterModal.tsx` | Working | Alt+C modal to create Ledger or Stock Item on the fly without leaving voucher. |
| **Go To Search Modal** | `src/components/modals/GoToModal.tsx` | Working | Alt+G centered launcher for searching reports, vouchers, ledgers, items. |
| **Date Modal** | `src/components/modals/DateModal.tsx` | Working | F2 modal to change current accounting voucher date. |
| **Shortcuts Modal** | `src/components/modals/ShortcutsModal.tsx` | Working | Keyboard shortcuts cheatsheet (F2-F11, Alt+G, Alt+C, letters). |
| **Company Manager** | `src/components/modals/CompanyModal.tsx` | Working | Create/edit companies, GSTIN, State code, Bank details. |
| **Trial Balance** | `src/components/reports/TrialBalanceView.tsx` | Working | Opening, Debit/Credit movement, Closing Dr/Cr, CSV export. |
| **Profit & Loss A/c** | `src/components/reports/ProfitAndLossView.tsx` | Working | Trading Account (Sales, Purchases, Gross Profit) & Net Profit. |
| **Balance Sheet** | `src/components/reports/BalanceSheetView.tsx` | Working | T-format Liabilities & Capital vs Assets, balanced check. |
| **Day Book** | `src/components/reports/DayBookView.tsx` | Working | Chronological voucher register, date/type filter, search, print/alter/delete. |
| **Stock Summary** | `src/components/reports/StockSummaryView.tsx` | Working | Item-wise opening, inward, outward, closing qty & paise valuation. |
| **GST Summary** | `src/components/reports/GstSummaryView.tsx` | Working | GSTR-1, GSTR-3B ITC summary, Table 12 HSN outward supplies table. |
| **Masters Management** | `src/components/masters/MastersView.tsx` | Working | Tabbed view of all Ledgers, Stock Items, Account Groups, Units. |
| **Tally XML Migration** | `src/components/utilities/TallyMigrationView.tsx` | Working | 1-click download of TallyPrime `<ENVELOPE>` XML and XML file parser/import. |
| **F11 Modular Plugins** | `src/components/plugins/PluginsView.tsx` | Working | Toggles for Thermal POS, WhatsApp Share, Weight/Dimensions, E-Way Bill, MCA Audit Trail. |
| **A4 GST Tax Invoice** | `src/components/print/TaxInvoicePrint.tsx` | Working | Printable A4 GST invoice with HSN summary, words conversion, bank details, WhatsApp share. |
| **Thermal POS Receipt** | `src/components/print/ThermalReceiptPrint.tsx` | Working | 58mm / 80mm compact receipt for POS billing. |

---

## Known Gaps to Address in Upcoming Phases

1. Single-screen layout instead of workspace tabs (Phase 2).
2. Data stored in `localStorage` instead of SQLite per-company files (Phase 3).
3. Float quantities (`parseFloat`) instead of integer thousandths (Phase 3).
4. `VoucherModal.tsx` is large and needs splitting (Phase 1).
5. 18 account groups seeded instead of full 28 Tally standard groups (Phase 5).
6. Missing Stock Groups tree, Categories, Godowns (Phase 5).
7. Missing Credit Notes, Debit Notes, and Stock Journals (Phase 6).
8. No automated test harness (Vitest) yet (Phase 0, Task 0.4).


---

## Current State Update (2026-12-11 — Post V3 Phases 1 through 10A)
- **Schema Version:** `PRAGMA user_version = 57` (`050`–`057` add e-Invoice rules/PIN/center/IRN cancellation, E-Way state thresholds/Part-A transport/center/Part-B history).
- **Implemented Modules (Code Built; Awaiting Local PC Test Run):**
  - Six Workspace Hubs (`Sales`, `Purchase`, `Stock`, `Accounts`, `Tax and Compliance`, `Data and Settings`) with SQLite remembered sections.
  - Full offline **e-Invoice (Form GST INV-01 v1.1)** lifecycle: editable rules, PIN validation, readiness checker, JSON builder/validator, bulk export with portal splitting, result import, IRN locks, 24-hour cancellation, A4 layout, signed QR SVG, and PDF embedding.
  - Full offline **E-Way Bill (NIC EWB-01)** lifecycle: per-state intra-state thresholds, explicit non-default distance & vehicle/transporter validation, Part-A JSON + `EwbDtls` link, E-Way Center (`Alt+W`), portal result import, Part-B vehicle updates, IST expiry tracker & Dashboard widget.
  - **Period Buckets & Change View (`Ctrl+H`):** Daily-to-Yearly buckets, clickable SVG chart, Ledger Monthly Summary, Stock Item Period Summary, Sales/Purchase Registers, CGST/SGST/IGST ledgers, and matching `.xlsx` exports.
  - **Analyses:** Party-Item Margin Analysis (`Alt+Y`) and Stock Movement & Godown/Branch Transfer Analysis (`Alt+Shift+M`, unlocked in Stock Hub).
  - **Onboarding & i18n:** Updated Guided Tour, EN/HI/KN Help Topics, and 19-term multilingual GST/Accounting Glossary.
- **Verification Status:** All Phase 4A–10A changes were authored in a Python-only sandbox without Node/Vitest; run `npm run typecheck`, `npm run test`, `npm run build`, `npm run lint`, and `npm run check` on PC before the final Integration session.
