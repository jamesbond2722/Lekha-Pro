# LekhaPro — Final Master Upgrade Bucket List (Groups A–D)

> **How to use in the next chat:** Say **"Read `MASTER_UPGRADE_BUCKET_LIST.md` and make all changes"** (and attach/confirm the 3 ZIPs: `LekhaPro_Complete_Master_Bundle_100Percent.zip`, `Release_Polish_Phase1_VoucherUX_Colors_Charts.zip`, `Release_Polish_Phase2_Exports_GST_FixedAssets_Settings.zip`).

---

## Group A — Apply the 3 Provided ZIPs in Order (Items 1–4)
1. **Voucher Grid & Keyboard Precision (`Phase 1`):** Aligned `HSN`/`Unit`/`GST` columns, `+` / Numpad `+` adds a row, `Tab` exits to Narration, `Enter` on empty row exits cleanly, inline math (`12*5`, `1000/1.18`), `PCS`/`Pcs` normalization, `Alt+R` repeat narration, duplicate Purchase bill warning, and `VoucherSectionCard` headings.
2. **Chronological Order, Day Book Colours & Monthly Charts (`Phase 1`):** `1st -> 31st` ascending default + `Oldest / Newest` toggle, Day Book auto-scroll to bottom, semantic voucher-type colour pills, `MonthlyTrendBarChart`, and 4-colour `Space` marking + `SelectionTray` + right-click menu.
3. **Excel & PDF Exports (`Phase 2`):** `DEFLATE` + Shared Strings `.xlsx`, `Date`/`Vch Type`/`Vch No` on every child row + `=SUBTOTAL(9, ...)` totals, clean PDF export (hiding open export modal & `ACTIONS` column), and `saveTextFileWithPicker` folder memory.
4. **GST Explainer, Statutory Packs, Fixed Assets & Settings (`Phase 2`):** `GstTieOutExplainerCard` + Breach drill-down, `.lekhapack` in `HSN & Statutory Packs`, Books vs Income-Tax Opening WDV prompt in Fixed Assets, and `(Recommended)` Settings hints.

---

## Group B — Pending Part 2 Implementation (Items 5–8)
5. **Smart Scan Purchase Bill (`ScanBillView` + `scan_item_aliases`):**
   - Preserve our **Line-Item-Wise Debit / Credit Preview** (`src/components/scan/ScanDraftAccountingTable.tsx`).
   - Fix `Party's Name` vs letterhead detection, GSTIN/Ref extraction, and exclude email/address lines from item rows.
   - Add **`Inventory Bill (With Stock)`** vs **`Expense / Service Bill (Without Stock)`** toggle.
   - Fuzzy supplier matching (GSTIN first, then name, with `"Is this [Name]? [Use Match] [Pick Another] [+ Create New Supplier]"`) and fuzzy item matching + `scan_item_aliases` memory + inline **`+ Add to Stock Inventory`**.
   - Add dedicated **`AI Chatbot Fallback`** tab with one-click copyable English/Hindi `LekhaPro Bill JSON` prompt + `parseAndValidateChatbotBill` feeding the exact same supplier/item cross-check and Purchase/Sales/Journal draft flow.
6. **Clean 4-Tab AI & User Plugins Studio (Migration `047`):**
   - Single header + 4 tabs: **`Built-in Features`**, **`My Add-ons`** (`▷ Run` shows output table immediately or plain-English error + `Copy Fix Prompt`), **`Add-on Library (10)`** (1-click install for all 7 capabilities via migration `047`), and **`Build / Advanced`**.
   - Format `qty_milli` (`÷ 1000`) cleanly in report results.
7. **Mic-Only Guided Voice (`VoiceAssistantView`):**
   - Remove `Play back` button; keep Mic (`Alt+M`, 2-min limit) + text box, and wire `processGuidedVoiceTurn` (`"pass a journal entry"`, `"pass a sales bill"`, balance/stock queries with fuzzy suggestions).
8. **Backup / CA Pack Wiring:** Ensure migrations `044`–`047` run sequentially and wire the 8-sheet `CA_Audit_Workbook_<Company>.xlsx` to the CA / Auditor Pack button in `BackupRestoreView`.

---

## Group C — Centralized HSN, Offline CBIC Dictionary & Vibrant AI Icons (Items 9–11)
9. **Centralized HSN & Tax Master Hub:**
   - Unify `Settings → GST & Tax Setup → HSN Slabs`, `GST Returns → HSN & Statutory Packs`, `Bulk HSN Updater`, and `Stock Item / Voucher HSN Auto-Suggest` into **one centralized HSN & Tax Master** (keeping `gst_rates` and `hsn_sac_master` in sync).
   - Replace the isolated HSN slab widget in `Settings → GST & Tax Setup` with a live summary + 1-click **"Open Centralized HSN & Bulk Mapper"** button.
   - Add a **`Find HSN / SAC`** lookup button directly inside Stock Item Create/Edit and Voucher item HSN cells, plus a 1-click **"Fill Missing HSN on Stock Items"** helper.
10. **Full Offline CBIC HSN & SAC Dictionary:**
    - Bundle the complete official CBIC HSN (goods) + SAC (services) dictionary (code, chapter, description, default GST %) as an offline compressed asset inside the installer (zero runtime internet).
    - Index into SQLite FTS5 (`hsn_sac_master`) for instant search (`"pvc pipe"`, `"3917"`), stamped with **"CBIC Dictionary as on [Date] — verify rate before filing"**, plus portal Excel/CSV/PDF drop/paste refresh.
11. **Vibrant AI Icons & Visual Highlighting:**
    - Upgrade **Scan Bill (AI)**, **Voice & Quick Entry (AI)**, and **AI Plugin Studio** in the **Left Sidebar**, **Home Quick Actions**, and **screen headers** with colorful AI-highlighted gradient icon badges + `Sparkles` / `AI` chips so AI tools stand out clearly.

---

## Group D — UX, Keyboard Flow, GST Smoothness & Dead-Button Fixes (Items 12–22)
12. **Auto-Detect State From GSTIN in Settings Branch Form:** Automatically select the state dropdown from the first 2 digits of any entered GSTIN.
13. **1-Click "Backup Now" From Status Bar:** Clicking `No backup yet` in the bottom status bar opens Backup / triggers an immediate safe backup.
14. **Clickable Drill-Downs in GST Tie-Out, Fixed Assets & AI Reports:** Clicking any voucher number or ledger name opens that voucher or ledger statement in a new tab.
15. **Actionable Empty States:** Replace blank tables (`My Add-ons`, `Blocked ITC`, `Fixed Assets`) with a 1-line explanation and a direct next-action button.
16. **Item-Grid Exit Shortcut Hint:** Show a subtle 1-line footer under Sales/Purchase line items (`Enter on empty row → Charges/Narration | + → New Row | Ctrl+A → Save`).
17. **Smart Cash/Bank Buyer Details Keyboard Flow in Sales (and Credit/Debit Note):**
    - When Customer/Buyer Party is **Cash** or **Bank**: `Enter`/`Tab` from **Sales Ledger** focuses **`Buyer / Customer Name`** → **`Phone`** → **`Buyer GSTIN`** (auto-deriving state & Intra/Inter-state) → **`Line Items` (Row 1)**.
    - When Customer/Buyer Party is a **regular Party ledger**: skips optional buyer fields straight to **`Line Items`**.
18. **Bottom Bar Overlap Fix:** Prevent `No backup yet` and `F2 Date` from overlapping in the bottom status/shortcut bar at medium window widths.
19. **Smoother, Plain-English GST Section:**
    - Compact the top GST Journey + Attention header so the screen feels calm and scannable.
    - Rename technical tabs/labels into plain shopkeeper English (e.g., `Sales Return (GSTR-1)`, `Monthly Summary (GSTR-3B)`, `Match Supplier Bills (2B)`, `ITC Adjustments`, `HSN & Tax Master`, `Fix Errors`, `Due Dates`) with 1-line "What is this?" hints.
20. **GSTR-1 & GSTR-3B Portal-Format Excel Export:**
    - Add **`Export Portal Excel (.xlsx)`** alongside `Export JSON` in GSTR-1 (`b2b`, `b2cl`, `b2cs`, `cdnr`, `exp`, `hsn`, `docs` sheets) and GSTR-3B (`Table 3.1`, `3.2`, `4`, `5`, `Tax Payment`) so accountants can cross-check and filter in Excel.
21. **Edited Portal Excel → Portal JSON Converter:**
    - Add **`Convert Edited Excel → Portal JSON`** right inside GSTR-1 / GSTR-3B so if a user edits/filters the exported Excel before filing, LekhaPro validates GSTINs/totals and generates the portal-ready `.json` file directly.
22. **Fix Blank `[Portal]` Button in GSTR-2B + Full Dead-Button Audit:**
    - Wire the **`[↓ Portal]`** button in GSTR-2B Step 1 to open a clear **GST Portal Download Guide Modal (`ModalShell`)** with exact portal steps + a safe **"Open GST Portal (`services.gst.gov.in`)"** link.
    - Audit every screen for any other blank, dead, or no-op buttons/icons and wire or remove them.

---

## Group E — Industry-Grade GST Invoice Printing, Offline QR Codes & Universal PDF/Print (Items 23–27)
23. **Offline QR Codes on Tax Invoices (`UPI Payment QR` + `E-Invoice IRN QR`):**
    - **UPI Payment QR (Offline SVG):** Add `Company UPI ID` in Company Bank Settings and render a scannable offline UPI QR code (`upi://pay?...`) on invoices with the exact invoice net amount so customers can scan & pay via GPay/PhonePe/Paytm.
    - **E-Invoice Signed QR (Rule 48(4)):** When an invoice has an `IRN` / `SignedQRCode`, automatically render the E-Invoice QR code + `IRN`, `Ack No.`, and `Ack Date` in the top-right header.
24. **Complete GST Rule 46 / 48 / 49 / 53 Statutory Invoice Compliance:**
    - **Automatic Statutory Title:** `TAX INVOICE` (regular), `BILL OF SUPPLY` (composition / exempt — Rule 49), `CREDIT NOTE` / `DEBIT NOTE` with **Original Invoice No. & Date** (Rule 53), and LUT declaration for Exports/SEZ.
    - **Copy Stamps (Rule 48(1)):** One-click selector for **`ORIGINAL FOR RECIPIENT`**, **`DUPLICATE FOR TRANSPORTER`**, **`TRIPLICATE FOR SUPPLIER`** (plus "Print All 3 Copies").
    - **Full Statutory Blocks:** Separate **Bill To** & **Ship To (Consignee)** blocks, Place of Supply (State + 2-digit code), `Reverse Charge: Yes/No`, E-Way Bill / Vehicle / LR / PO No., HSN-wise Tax Summary table, Indian Rupees in Words, Bank Details (A/c, IFSC, Branch), Terms & Conditions, and Authorised Signatory box.
25. **Universal `Print (Alt+P)` & `Save PDF` Across Every Voucher & Report:**
    - Ensure every voucher type (Sales, Purchase, Receipt, Payment, Contra, Journal, Credit/Debit Note) and every report has both **`Print`** and **`Save PDF`** using clean A4/A5/Thermal pagination (`thead { display: table-header-group }`, `break-inside: avoid`, zero clipped modals, zero `ACTIONS` column).
26. **3 Industry Print Templates + Offline Logo & Signature:**
    - Offer **`Modern GST A4`**, **`Compact Classic A4`**, and **`A5 Half-Page / 80mm Thermal POS`**, plus optional offline **Company Logo** and **Authorised Signature** image support stored locally.
27. **Post-Save Quick Actions on Sales Invoice:**
    - After saving a Sales invoice, offer instant 1-click **`Print`**, **`Save PDF`**, and **`Copy WhatsApp Bill Summary`** (offline text summary with invoice number, amount, and UPI details).

