# LekhaPro: Architectural & Domain Decisions Log

This document records all agreed domain rules, technical decisions, and statutory configurations.

---

## 1. Monetary Storage
- **Decision:** All monetary amounts are stored strictly as 64-bit integer numbers of **Paise** (`paise: number`).
- **Example:** ₹100.50 is stored as `10050`. ₹1,42,485.00 is stored as `14248500`.
- **Reason:** Completely prevents IEEE 754 floating-point rounding errors and drift.

## 2. Quantity Storage
- **Decision:** All stock quantities are stored as integer thousandths (`qty_milli: number`).
- **Example:** 2.500 kg is stored as `2500`. 1 piece is stored as `1000`.
- **Reason:** Eliminates fractional stock quantity drift while allowing up to 3 decimal places.

## 3. GST Calculation & Rounding Rule
- **Decision:**
  - Intra-State: Taxable amount * (GST Rate / 2) rounded to nearest paisa for CGST, and same for SGST.
  - Inter-State: Taxable amount * GST Rate rounded to nearest paisa for IGST.
  - Slabs: 0%, 5%, 12%, 18%, 28% (configurable with effective dates).

## 4. Double-Entry Integrity Rule
- **Decision:** Every voucher posting requires strict equation `SUM(Debit Paise) === SUM(Credit Paise)`.
- If difference !== 0, voucher saving is strictly rejected at the engine level.

## 5. Storage & Isolation
- **Decision:** SQLite database file per company (`Documents/LekhaPro/companies/<name>.lekha`).
- Central app settings and user logins in `app.db`.

## 6. Partnership Profit Allocation & Rounding Rule
- **Decision:** Distributable profit is allocated to partners strictly using integer basis points (`profit_share_bp`, where 10000 = 100.00%).
- Each partner's share in paise = `Math.floor((distributableProfitPaise * profit_share_bp) / 10000)`.
- If the sum of allocated shares leaves a remainder (`distributableProfitPaise - sum(shares)`), the remainder paisa (positive or negative) is allocated to the partner with the largest profit share (`profit_share_bp`). If multiple partners tie for largest, it is given to the first partner.
- **Tax Limits:** Section 40(b) tax limits on remuneration and interest are statutory tax computation items, not book entries. The posting engine records actual deed terms and agreed interest/remuneration.

## Phase 1: F8 means Sales everywhere
- F8 (no modifier) opens Sales on every screen. It no longer means Columnar (Day Book, Ledger Statement) or costing column (Stock Summary).
- Alt+C was already "Create Master", so Columnar moved to **Alt+F8**. Day Book voucher-type list is **Alt+V**. Stock Summary costing column is **Alt+F9**. Movement Matrix is **Alt+M** (was shown but never worked). Stock Journal is **Alt+F7** (was shown but never worked).
- The hidden F4 "next voucher type" key in Day Book is removed because F4 is Contra. Use Alt+V to pick a voucher type.
- F10 opens the full voucher type list. All 26 types are listed. Types whose feature switch is off are greyed with "Turn on in Features".
- New feature switches `sales_orders` and `purchase_orders` added to features.json (they were referenced by the voucher rules but did not exist).

## Phase 1 (finish): report view keys and the feature-switch rule
- F4, F5, F6, F7 and Alt+F5 open Contra, Payment, Receipt, Journal and Debit Note everywhere. Inside a report that supports the matching view (Group, Ledger/Item, Monthly, Average rate, Detailed) the same key changes the view. These are now registered report keys (`REPORT_MODE_SHORTCUTS`) that each name the global key they replace (`overrides`). The old hidden switch inside KeyboardManager is gone.
- The clash test treats a replacement as legal only when it is declared and points at the right global key. Any other reuse of a key, or two report keys on one combination, fails the test.
- A report that does not support a mode now leaves the key to the voucher shortcut (before, the key did nothing in such reports).
- Saving a NEW voucher of a type whose feature switch is off is refused with "Turn on <feature> in Features (F11) to save a <type>." The rule is applied on the screen save path (engine:postVoucher). Existing vouchers stay editable, printable and cancellable. Tally import, recurring vouchers and other internal posting do not use this check.
- Hindi and Kannada wording for the new labels is in `hi_phase1.ts` and `kn_phase1.ts`. It is machine-assisted and should be reviewed by a native speaker.

## Phase 2: Hub framework and Stock Hub
- A hub is a list of entries (`src/components/hub/stockHubConfig.ts` is the example). Adding a screen to a hub is one line. Every entry reuses a screen that already exists; nothing was rewritten.
- The Stock Hub is ONE tab (`stockHub`). Opening a section does not open another tab. The last section is remembered in the app settings table under `hub.lastSection.<hubId>` (never in the browser). A deep link is `openTab('stockHub', 'Stock Hub', { section: 'bom' })`.
- A section whose screen is switched off in `releaseScope.ts` is hidden. A section whose company feature is off stays visible but grey, with "Turn on in Features" (audit-logged), the same rule as the voucher type list.
- Stock Journal, Delivery Note, Receipt Note and Rejections In/Out show a plain list of their vouchers (newest first, 1000 rows at most) with New buttons. Full filters stay in the Day Book.
- The Gateway key **S** now opens the Stock Hub (it opened Stock Summary). Stock Summary is the first section of the hub and still has its own Go To entry.
- Hub keys: Alt+Shift+L (list) and Alt+Shift+C (content). Up, Down, Enter, Tab and Esc inside the hub work like a native list box.

## Phase 3A: Sales Hub and Purchase Hub
- Two hubs built on the Phase 2 Hub screen: `salesHub` and `purchaseHub`. Every entry reuses an existing screen; no new engine code, so no migration, backup or audit change.
- There was no standalone Sales Register or Purchase Register screen. The two registers open the existing Day Book already filtered to Sales or Purchase (the Day Book keeps its own date range, search and type filter, so the user can change the type).
- Customers Outstanding and Suppliers Outstanding open Bills Outstanding on the Receivables or Payables tab. The user can still switch tabs there.
- Day Book and Bills Outstanding got two optional props (`initialVoucherType` / `initialTab`, and `embedded`). Without them they behave exactly as before. Inside a hub, Back returns focus to the hub list instead of closing the whole hub tab. Both files were already over 300 lines; only a few lines were added and the files were not split (out of scope).
- Gateway keys: I opens the Sales Hub, R opens the Purchase Hub (the free letters; no clash).

## Phase 3B: Accounts Hub, Tax and Compliance Hub, Data and Settings Hub
- Three hubs on the same Hub screen: `accountsHub`, `taxHub`, `dataHub`. Gateway keys F (Accounts), N (Tax and Compliance), Y (Data and Settings); free letters, no clash. Go To has one entry for each.
- Two ways to show a section. Safe screens are embedded in the right-hand pane: Day Book, Partners, Partners' Capital Note, Statutory Updates, Blocked ITC, Backup and Restore, Import and Migration, Voice and Quick Entry. Screens that keep their own keys, tab memory or a Back button that closes or replaces the tab (Ledger Vouchers, Trial Balance, Profit and Loss, Balance Sheet, Fixed Assets, Reconciliation, Drafts, Year-End CA Pack, GST Returns, TDS and Tax, Banking and BRS, AI Plugin Studio, Settings) open as their own tab when the section is chosen (new target kind `openTab`). The pane then shows an "Open ..." button to open it again. Nothing opens by itself when a hub loads.
- Why: embedding those screens unchanged would make Back close the whole hub tab, or switch the hub tab to Home, and would share filter memory between sections. Making each of them embeddable means editing about 12 large screens; not done here.
- "Reconciliation and Drafts" is two sections (Reconciliation Workbench, Proposed Entries) because they are two screens and Drafts must stay reachable.
- Partners and Capital Note: two partner sections, shown only when the company keeps partner records (same rule as the old sidebar: entity registry `partnerRecords`, else Partnership or LLP).
- E-Invoice Center and E-Way Bill Center do not exist yet; they are not in the Tax and Compliance Hub (Phase 3E adds them).
- Hub titles use the word "Hub", like Stock, Sales and Purchase.

## Phase 3C: the new sidebar (Home + six hubs)
- The sidebar has only Home and six hub entries. Every other screen is a section of a hub. `docs/REACHABILITY.md` lists the 38 screens reachable before and how each is reached now; `tests/sidebarReachability.test.ts` fails if any becomes unreachable in more than two steps.
- Screens that no hub covered were added as hub sections (Masters, Ratio Analysis and Cash Flow, five reports of the Report viewer, School / Trust DCB, Due Dates Calendar, Edit Log, Year-End Closing, System Check). All open as their own tab, as agreed in 3B.
- The Report viewer needs to know which report to open, so an "own tab" section may carry `metadata` (for example `{ reportId: 'cash_book' }`).
- The sidebar entry for a screen lights up only when exactly one hub owns that screen. Shared screens (vouchers, Day Book, Bills Outstanding) light up none. Rule lives in `hubReach.ts`.
- The sidebar label "Data and Settings" is the short form of "Data and Settings Hub".


## V3 Phases 4A–10B Key Decisions (2026-12-11)
- **Zero Silent Placeholders:** Neither e-Invoice nor E-Way Bill builders ever fabricate HSN `9999`, `"Buyer Premises"`, or `50 km` default distance. Missing required fields block export with plain-English fix-it links.
- **Single-Entry Transport Link (`EwbDtls`):** Transport details saved on a voucher automatically populate both NIC EWB-01 Part-A JSON and Form GST INV-01 `EwbDtls`.
- **Indian Standard Time (`UTC+05:30`) for E-Way Dates & Validity:** All E-Way Bill `DD/MM/YYYY` dates and Rule 138(10) validity expiry calculations (`200 km/day` normal, `20 km/day` ODC) are anchored to IST to prevent off-by-one errors across UTC midnight.
- **Unconfirmed Portal Schemas Excluded:** E-Way Bill Extension Request JSON and Consolidated E-Way Bill JSON were deliberately not built in Phase 7B-2 because their exact NIC offline JSON schemas were not confirmed with live portal samples.
- **Report View Persistence in SQLite:** All `Change View` (`Ctrl+H`) selections (period granularity + voucher-type filter) are saved per report in SQLite `app_settings`, never `localStorage`.
- **New Registered Global/Report Shortcuts:** `Alt+N` (e-Invoice Center), `Alt+W` (E-Way Bill Center), `Ctrl+H` in report scope (Change View, explicitly overriding `ctrl_h_mode`), `Alt+Y` (Party-Item Analysis), and `Alt+Shift+M` (Stock Movement Analysis).
