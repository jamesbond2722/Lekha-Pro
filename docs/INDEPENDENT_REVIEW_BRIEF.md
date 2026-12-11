# LekhaPro — Detailed Software Brief, User-Reported Bug History & Audit Document
*(Prepared for Independent AI Review & Improvement Recommendations — 07 December 2026)*

---

## 1. What We Are Building & Who It Is For

- **Product:** **LekhaPro (`v1.0.0`)** — Offline-first Windows Desktop Accounting, Inventory, GST, TDS & Income Tax Software for Indian small/medium businesses, CAs, and tax practitioners.
- **Primary User:** An Indian accountant or business owner who knows **Tally-style accounting workflows**, wants **zero cloud subscription/lock-in**, and has **no coding knowledge** (needs plain-English errors, 1-click repair buttons, and intuitive screens).
- **Tech Stack:**
  - Desktop Container: **Electron 37.10.3** (`win32 x64`, NSIS installer `LekhaPro Setup 1.0.0.exe`, `103.6 MB`).
  - Frontend: **React 18 + TypeScript + Tailwind CSS** (multi-tab workspace with pinned Home tab + centralized shortcut map `src/shortcuts/shortcutMap.ts`).
  - Database: **SQLite (`better-sqlite3`)**, one isolated `.lekha` file per company (`92` tables, schema version `33`), plus `app.db` for login profiles and UI preferences.
- **Non-Negotiable Engineering & Accounting Rules:**
  1. **Zero Floating-Point Money or Stock:** All money is integer **paise** (`₹15,511.10 = 1551110`); all quantities are integer **thousandths (`qty_milli`)**.
  2. **Strict Double-Entry Transaction:** Every posted voucher enforces `Total Debit == Total Credit` in both TypeScript and inside a single atomic SQLite transaction (`electron/engine/postVoucher.ts`).
  3. **No Physical Deletion of Posted Vouchers:** Uses cancel/void + `audit_log` + SHA-256 hash-chained `edit_log`.
  4. **Zero Business Data in `localStorage`:** Every ledger, stock item, voucher, setting, and report reads/writes SQLite via IPC (`electron/engine/*`).
  5. **Modular Code Discipline:** Every source file is kept strictly under `300` lines; automated gates (`npm run check`) run TypeScript, ESLint, `200` Vitest files (`860` tests), colour-token checks, wording checks, packaged `SMOKE OK`, and `3` live Electron Playwright E2E specs.

---

## 2. How We Make It User-Friendly (UX Pillars)

1. **Keyboard-First Like Tally, Yet Visual Like Modern Software:**
   - Dedicated bottom function strip (`F2` Date, `F3` Company, `Ctrl+F2` Period, `F11` Features, `F12` Configure, `Alt+G` Go-To Universal Search, `Alt+T` Tools, `Ctrl+N` Calculator, `Esc` Back/Unwind).
   - Both **mouse clicks** and **100% keyboard-only flows** work across all tables (`Arrows`, `Enter` drill-down, `Space` mark row, `Home`/`End`/`PgUp`/`PgDn`, typeahead search).
2. **Plain-English Wording & Guided Defaults:**
   - Replaced developer jargon with plain accounting terms enforced by `scripts/check-wording.mjs`.
   - New companies start with a lean, clean Chart of Accounts (`entity_registry.json` supports 13 Indian entity types: Proprietorship, Partnership, LLP, HUF, Individual Professional, Charitable Trust, Educational Trust, Section 8, Co-op Society, Housing Society, Pvt Ltd, AOP/BOI, OPC).
   - Both **ICAI Vertical Statement Format** (default for Proprietorship/Partnership/Schedule III) and **Tally Horizontal T-Format** run on the same SQLite data with identical totals.
3. **Dual Voucher Entry Modes + Safe Read-Only View:**
   - Supports **Item Invoice**, **Accounting Invoice**, and **Double-Entry (`Dr/Cr`)** modes, plus Simple 6-Column vs Detailed HSN/CGST/SGST grid toggle.
   - Opening an existing voucher from Day Book/Reports opens in **Read-Only Display mode** so accidental clicks never corrupt GST or totals until the user presses **`Alter Voucher (Ctrl+E)`**.
4. **Themes, Accessibility & Regional Fonts:**
   - 5 contrast-tested themes (`Ledger Light`, `Ledger Dark`, etc.), 4 adjustable font sizes (`15px`–`20px`), and bundled offline Indian language scripts (Devanagari, Kannada, Tamil, Telugu, Malayalam, Gujarati, Bengali).

---

## 3. Complete Screen & Engine Inventory (`v1.0.0`)

### Enabled User Screens (`src/config/releaseScope.ts` — 27 active views)
| Category | Active Screens |
| :--- | :--- |
| **Core Workspace** | `Home` (Dashboard), `Voucher entry` (`Contra`, `Payment`, `Receipt`, `Journal`, `Sales`, `Purchase`, `Credit/Debit Note`, `Orders`, `Delivery/Receipt Note`, `Stock Journal`, `Physical Stock`) |
| **Financial Statements** | `Trial Balance` (+ Difference Detective), `Profit & Loss` (ICAI + T-Format), `Balance Sheet` (ICAI + T-Format), `Partners' Capital Note`, `Ratio Analysis & Cash Flow` |
| **Registers & Ledgers** | `Day Book`, `Ledger Vouchers & Monthly Summary`, `Stock Summary`, `Bills Outstanding & Ageing`, `Report viewer` (Cash/Bank books, custom exports) |
| **Masters & Setup** | `Masters` (Groups, Ledgers, Stock Items/Groups, Units, Godowns), `Partners`, `Company Features (F11)`, `Configure (F12)` |
| **Tax, Banking & Audit** | `GST Returns` (GSTR-1, GSTR-3B, GSTR-2B Recon, E-Way/E-Invoice, Health Check), `TDS & Tax Center` (26Q/16A, IT Computation, Fixed Assets Depreciation), `Due Dates Calendar`, `Banking & BRS`, `Edit Log` |
| **Operations & Trust** | `Warehouse & Batches` (Godowns, Batch/Expiry, Serials, BOM), `School / Trust DCB` (Student Fees, Funds, Sec 80G / Form 10BD), `Legacy XML / Excel / Port 9000 Sync`, `Backup & Restore` (`.lekhabak`), `System Check` |

*(Legacy `gstSummary` is hidden because `GST Returns` replaces it; `plugins` is deferred to `v1.1`.)*

---

## 4. Every Error Reported by the User & Hidden Internal Bugs Fixed (Through Phase 35)

Below is the full log of real bugs uncovered from user screenshots, `.exe` testing on real Tally data (`M.S.AGENCIES`), and internal code audits:

### A. Packaged App, Company Switching & Security Errors (Earlier Phases → Phase 25)
1. **Installer Crash / Native SQLite Module Failure:** Packaged `.exe` failed to load `better-sqlite3` because Electron version mismatch occurred during `electron-builder` packaging.
   - *Fix:* Pinned `electronVersion: "37.10.3"` in `package.json` and added automated `npm run smoke` verifying SQLite load & migrations inside the built app.
2. **Company Selection & Missing File Confusion:** Double-click was required on company rows, duplicate entries appeared between Recent & All companies, and backend switch errors showed a fake "file missing" message.
   - *Fix:* Single-click opens/selects company rows cleanly, deduplicates lists, shows real backend/auth errors, and isolates per-company RBAC credentials.
3. **Inverted Financial Year Split Dates & Fake Home Placeholders:** Company split wrote inverted FY header dates, and blank Home dashboards invented fake GSTIN/year figures.
   - *Fix:* Enforced chronological FY boundaries on split and removed all placeholder numbers on Home.

### B. Voucher Entry, Round-Off & Read-Only Safety Errors (User Screenshot 3 → Phase 32)
4. **Read-Only Display Header Still Editable + Ghost Dirty Dot (`•`):** While viewing Voucher `#1601` in `Voucher Display (Read-Only)`, header inputs (`Voucher No.`, `Date`, `Ref No.`), mode toggles (`Item Invoice` / `Accounting Invoice` / `Dr/Cr`), type bar, and `Options` remained clickable, and focusing set `Vouchers Entry •`.
   - *Fix:* Locked `VoucherHeader`, `VoucherTypeBar`, and `VoucherHeaderMetaRow` during Read-Only Display; blocked `updateDraft` from mutating read-only state; eliminated false dirty dots.
5. **10-Paise Footer Contradiction (`Net Total ₹15,511.00` vs `Balanced: Dr ₹15,511.10`):** With `-₹0.10` Round-Off, the footer displayed raw `Dr = Cr ₹15,511.10` and put `₹15,511.10` in Amount in Words instead of customer bill `₹15,511.00`.
   - *Fix:* Footer now displays `Bill Net: ₹15,511.00 · Balanced: Dr ₹15,511.10 = Cr ₹15,511.10` and derives Amount in Words from the customer net bill.
6. **Misleading `Simple 6-Col` Button & 720p Item Clipping:** Button read `Simple 6-Col` even while displaying 11 tax columns (`showGstBreakup: true`), and excessive padding pushed line items below scroll on `1280×720`.
   - *Fix:* Renamed active toggle label to `Detailed Tax Cols (Click for 6-Col)` (when expanded) vs `HSN & Tax Cols`, and tightened `VoucherPartyCard` vertical spacing.
7. **Alter Voucher Wiped GST, Ignored Manual Voucher No. & Orphaned Cost Centres:** Editing an imported `0%`-item invoice with header CGST/SGST wiped out ₹2,366.10 of tax; updating manual `voucherNumber` kept the old number; re-saving orphaned rows in `voucher_entry_costcentres`.
   - *Fix:* Auto-applies detected tax slab before recalculation on Alter, validates & persists edited `voucherNumber`, and deletes stale `voucher_entry_costcentres` before re-insert.

### C. Hidden GST Returns & Credit/Debit Note Errors (Internal Audit → Phase 33)
8. **Silent Nil-Tax Trap in GSTR-1, GSTR-3B & GST Summary:** Invoices like `#1601` (`0%` item rows + `CGST/SGST` ledger entries) stored `rate_bp = 0, supply_type = 'NIL'` in `voucher_gst_lines`, causing GSTR-1 and GSTR-3B to report `₹0.00` GST liability.
   - *Fix:* Built shared proportional tax attribution (`voucherGstAttribution.ts`) used on both post and read (automatically recovering existing DBs), added `GST_LINES_TAX_MISMATCH` & `FALLBACK_HSN_9999` diagnostics, and added 1-click **`Fix Tax Classification Mismatches`** inside GST Returns.
9. **Credit Note / Debit Note / Return Sign Mismatches:** Supplier Debit Notes leaked into outward dispatch/books reconciliation, `detectRevenueLedgerId` swapped Sales vs Purchase group detection on notes, and `Debit Note` lacked outward stock checks.
   - *Fix:* Unified Credit/Debit Note and Sales/Purchase Return rules across GSTR-1, GSTR-3B, GST Audit Comparison, GST Summary, revenue-ledger detection, and `VoucherStockGrid`.

### D. Trial Balance `₹52.17L` Gap & Tally Sync Errors (User Screenshot 2 → Phase 34)
10. **Missing `Stock-in-Hand (Opening)`, Broken TDL Formula & Missing Opening Bills:**
    - `liveTallyMastersSync.ts` used `$$StringFind:$Name:0:1` (returns integer index, breaking large alphabetical ledger syncs).
    - `tallyNodeXmlParser.ts` ignored `<BATCHALLOCATIONS.LIST>` godown opening values when top-level `<OPENINGVALUE>` was `0`, and ignored `<LEDGER>` `<BILLALLOCATIONS.LIST>` opening bills.
    - `tallyOpeningSyncHelper.ts` silently skipped `Stock-in-Hand (Opening)` whenever `Cr - Dr` differed from stock value by even `₹1.01`.
    - *Fix:* Fixed TDL to `$$Upper:($$StringPart:$Name:0:1)`, added batch opening fallback + `ledger_opening_bills` (migration `033`) wired into `Bills Outstanding` & `AgstRef`, synced `Stock-in-Hand (Opening)` whenever `Cr > Dr`, added 1-click **`Repair Stock-in-Hand Opening`** in Trial Balance Difference Detective, added Tally `external_guid` upserts, and added a 12-month **Monthly Coverage Audit** strip after import.

### E. Monthly Summary Chart, Missing Months & Live Refresh Errors (User Screenshot 1 → Phase 35)
11. **Completely Blank Bar Chart, Clipped `Apr`/`Mar` Rows & Stale Reports on Alter:**
    - Flex percentage bar heights resolved to `0px` in Chromium (`0` bars rendered); `Mar 2026` (`₹1,65,549.50`) was clipped under `Grand Total` on 720p; 11 empty months showed no warning; altering an existing voucher didn't refresh open reports because `useEffect` watched `vouchers.length` instead of content.
    - *Fix:* Replaced flex `%` bars with explicit `54px` pixel height bars + compact Rupee badges (`₹1.66L`), compacted 12-month rows, auto-highlighted the latest active month (`Mar 2026`), added a **Partial-Year Data** missing-months banner + **`Hide 0 Months`** toggle, and added `buildVoucherVersionKey(vouchers)` across all 7 financial report views.

---

## 5. Questions & Areas for Independent AI Review

Please critique our current software and propose concrete, prioritized improvements across these areas:
1. **High-Volume Scale (50,000+ Vouchers / 5,000+ Ledgers):** Which remaining places (e.g., initial `company:loadAllData`, full-array React state in `AppContext`, Day Book client-side filtering) should move to paginated/indexed SQLite queries next?
2. **Real-World Tally Migration Edge Cases:** How should we handle multi-GSTIN branches in one Tally file, discount ledgers vs item discounts, price-difference Credit/Debit Notes without inventory, and partially exported single-day Tally syncs?
3. **Windows 125% DPI / `1366×768` Ergonomics:** What additional UI simplifications, keyboard shortcuts, or visual hierarchy tweaks would make a daily Indian accountant faster?
4. **GSTN Offline Tool v3.x Compliance:** Are there subtle GSTR-1 JSON schema rules (e.g. B2B vs B2CS consolidation, HSN B2B vs B2C split Table 12, UQC codes, CDNUR thresholds) or GSTR-3B ITC rules we should harden further?
5. **Production Desktop Reliability:** Code signing / SmartScreen trust, automatic exit `.lekhabak` backups, schema migration backup-before-upgrade safeguards, and multi-user LAN / read-only auditor workflows.
