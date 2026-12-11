# LekhaPro Upgrade — Plain-English Owner Summary

## 1. What We Are Building (In Plain Words)
We are upgrading **LekhaPro** into a fast, rock-solid, premium offline Windows accounting application that feels modern with both keyboard and mouse while keeping full accounting accuracy. Every change is planned across the **whole software**—so when a rule, format, or button changes on one screen, every connected report, print layout, export, GST return, and help guide updates with it.

---

## 2. Assumptions Register (Easy to Reverse)
Because three screenshot file names were cut off (`z3`, `z6`, `z8`) and several business defaults require your confirmation, we are proceeding using the clear assumptions below. Tell us if you want any item changed:

| ID | Topic | Assumption Used in This Plan | How to Reverse |
| :--- | :--- | :--- | :--- |
| **ASM-01** | Cut-off complaint `z3` (`"still..."`) | Refers to the unresolved item-level and bill-level discount complaint (`DC1`, paired with `z4`). | Confirm if `z3` meant a different screen. |
| **ASM-02** | Cut-off complaint `z6` (`"EXPO..."`) | Refers to the Excel ledger export issues (`E2`: `1,543.` number formatting, `₹0.00` on blank cells, text running balance, long narration, same-date order, 98 vs 96 row count). | Confirm if any other export file was shown. |
| **ASM-03** | Cut-off complaint `z8` (`"WHEN..."`) | Refers to the Scan Bill extraction errors (`S1`: wrong supplier header vs Party's Name, address parsed as line item, tax shown on zero lines, raw `Line 1 qtyMilli` labels, premature Confirm buttons, false FY date warning). | Confirm if another scan screen was shown. |
| **ASM-04** | Monthly Summary layout (`V1`) | Restore the classic two-sided or Dr/Cr ledger column register layout (Opening, Debit, Credit, Closing Dr/Cr) instead of a card-inside-card table. | Share a reference screenshot if a specific column order is preferred. |
| **ASM-05** | "Ledger Summary" menu (`V3`) | Keep **Ledger Vouchers** and **Ledger Monthly Summary** clearly named under Reports and remove duplicate or unused menu labels. | Confirm exact preferred menu wording. |
| **ASM-06** | Space-key row marking (`K1`) | Pressing **Space** marks the current row with a clean coloured left bar + subtle tint (up to 4 meaningful mark colours with optional legend) and moves down; a bottom **Selection Tray** shows live Dr/Cr/Net totals of marked rows with Export/Print/Copy buttons. | Switch to single-colour marking if 4 colours feel unnecessary. |
| **ASM-07** | Discount entry & GST (`DC1`) | Show per-item Trade Discount (`%` and `₹`) directly in the voucher grid (reducing taxable value before GST), pro-rata bill-level Trade Discount across items, and a separate post-supply Cash/Settlement Discount below tax (leaving GST unchanged, subject to CA confirmation under Section 15(3) CGST Act). | Restrict item discount to `%` only or `₹` only if preferred. |
| **ASM-08** | Voice recording limit (`VO1`) | Increase maximum recording length from `20 seconds` to `120 seconds` (2 minutes) with a countdown timer shown only in the last 15 seconds. | Adjust to 60s or 180s in settings. |
| **ASM-09** | Row density default (`V6`) | Default to **Compact** accounting density (32px rows, high data visibility) with a one-click toggle to **Comfortable** (40px rows). | Change default to Comfortable in Appearance settings. |
| **ASM-10** | Statutory Update Pack signing (`N1`) | Signed offline using Ed25519/RSA public key bundled in LekhaPro; you hold the private signing key offline to generate `.lekhapack` files for your website. | Delegate signing key storage to your designated release officer. |
| **ASM-11** | AI Chatbot prompt privacy (`N2`) | By default, the copy-ready prompt sends **zero** company balances, ledgers, or party names; an optional unchecked box lets the user include party names for better matching. | Keep default strictly off. |
| **ASM-12** | Backup safety light thresholds (`F4`) | Status bar light turns **Amber** after `1 day` without a backup and **Red** after `7 days` (or if last backup failed). | Adjust day thresholds in Configure -> Backup. |
| **ASM-13** | Recovery draft on Discard (`F4`) | Clicking **Discard** deletes the auto-saved recovery draft permanently; closing/crashing without discarding offers **Restore** on next launch. | Keep discarded drafts in a 24-hour trash if preferred. |
| **ASM-14** | Blocked ITC & Capital Goods defaults (`N9`, `N10`) | Blocked ITC defaults to **Expense the GST (no ITC)** with an option to claim under a statutory exception + reason; eligible Capital Goods default to **Take ITC** while displaying the Section 16(3) depreciation comparison side-by-side. | Change default choice in Company GST Settings. |
| **ASM-15** | Fixed Asset Schedule & Year-End (`N11`–`N13`) | Separate read-only module auto-fetching all fixed-asset ledgers from the Balance Sheet; year-end closing suggests depreciation (using **Books schedule** if configured, else **Income-Tax schedule**), credits **Accumulated Depreciation** for companies and asset ledgers directly for non-companies (one line per asset class), dated on the **last day of the financial year**, reminding from **1 March** with a **₹1** tolerance. | Toggle basis, credit ledger style, or reminder date in Fixed Asset Settings. |
| **ASM-16** | Depreciation rounding rule (`RC-30`) | Compute annual/pro-rata depreciation in integer paise and round once per asset or block to the **nearest paisa (half-up)**—never rounded per day. | Confirm with your Chartered Accountant. |
| **ASM-17** | First-run Tour, Daily Tip & Help (`N4`–`N6`) | 11-step skippable tour offering the **Practice Company** at launch; **one** Daily Feature Spotlight card per day starting on Day 2 (can be turned off forever in Configure); **F1** opens context-sensitive Help for the active screen while **Ctrl+/** opens the Keyboard Shortcuts cheat-sheet; full translations in **English, Hindi, and Kannada** (marked `"draft, owner to review"`). | Edit any Hindi/Kannada phrase in the translation review sheet. |

---

## 3. What Will Change & In What Order (7 Phases / 14 Sub-Phases)

1. **Phase 1 (Safety Net & Foundation — Sub-Phases 1A & 1B):**
   - Fixes the plugin error (`require is not defined`) immediately so plugins never crash.
   - Adds crash protection (if one tab hits an error, the rest of the app stays open and your data stays safe), automatic voucher draft recovery after a power cut or crash, a Backup Safety Light at the bottom of the screen, and removes browser-style pop-ups.
2. **Phase 2 (Modern Look, Keyboard Flow & Space-Key Marking — Sub-Phases 2A & 2B):**
   - Upgrades fonts, spacing, alignment, and contrast across all 5 themes and Indian languages so the app looks like top-tier financial software.
   - Makes arrow keys work smoothly across the entire Home screen, fixes mouse-wheel scroll lag in Day Book and all lists, and gives the **Space** key one smart row-marking action with a live Dr/Cr/Net Selection Tray at the bottom.
3. **Phase 3 (Reports, Read-Only Voucher View, Audit Trail & Tally-Style Extras — Sub-Phases 3A & 3B):**
   - Standardizes every report toolbar, restores the classic Dr/Cr layout for Monthly Summary, fixes Day Book totals, opens every voucher in clean Summary mode first, adds a Before/After voucher view in the Audit Trail, cleans up the Reports menu, and adds Party/Item Movement Analysis, Saved Views, Safe Custom Columns, and Exception Reports.
4. **Phase 4 (Discount & GST Logic, Typed Exports & Path Picker — Sub-Phases 4A & 4B):**
   - Fixes item-level and bill-level trade discounts so GST is calculated accurately on the discounted value, while keeping post-supply cash discounts separate.
   - Adds a folder/path picker everywhere you export or import, and fixes Excel exports so voucher numbers, dates, zero cells, and Dr/Cr balances format cleanly.
5. **Phase 5 (One-File Statutory Update System — Sub-Phases 5A & 5B):**
   - Lets you publish a single signed `.lekhapack` file on your website; when users upload it, every GST/TDS/Income-Tax rate, threshold, due date, and rule refreshes at once with automatic backup, preview, and one-click undo.
   - Delivers the complete **Statutory Master Register** file for your website team.
6. **Phase 6 (Purchase ITC Check, Capital Goods, Fixed Asset Schedule & Year-End Depreciation — Sub-Phases 6A & 6B):**
   - Checks ITC automatically on purchase entries—regular purchases pass silently; blocked-credit purchases ask whether to expense the GST.
   - Gives a clear choice on capital goods (**Take ITC** vs. **Capitalise GST and claim depreciation**).
   - Adds the separate, read-only **Fixed Asset & Depreciation Schedule** that pulls assets automatically from your Balance Sheet ledgers, calculates both Books and Income-Tax depreciation (in ITR filing layout), and suggests the year-end depreciation entry inside Year-End Closing for **one-click posting**.
7. **Phase 7 (AI Chatbot Bill Import, Voice/Scan Polish, Guided Tour, Help Center & Coding Agent Prompts — Sub-Phases 7A & 7B):**
   - Adds the **"Scan with any AI chatbot"** fallback with copy-ready English/Hindi prompts and automatic draft voucher creation.
   - Extends voice recording to 2 minutes with step-by-step guided entry and fixes Scan Bill extraction issues.
   - Adds the skippable First-Run Tour, Once-a-Day Feature Spotlight, context-sensitive **F1 Help Center**, Practice Company, and final verification checks.

---

## 4. Click-by-Click Owner Acceptance Test Script (Run After Implementation)

Use this checklist to verify the completed software without reading any code:

1. **Crash Protection & Voucher Recovery:**
   - Open **Gateway -> Vouchers -> Sales (F8)**, select a customer, add 2 items, and close the app unexpectedly without saving.
   - Re-open LekhaPro -> click **Restore** on the recovery banner -> verify all typed lines reappear untouched.
2. **Backup Safety Light:**
   - Look at the bottom status bar -> click the **Backup Light** -> take a backup using the folder picker -> verify the light turns **Green** with today's timestamp.
3. **Plugin Stability:**
   - Open **Gateway -> Plugins / Add-ons** -> run **GST Rate-wise Sales Summary** -> verify the report opens cleanly with zero error pop-ups.
4. **Home Keyboard & Day Book Scroll / Space Marking:**
   - On **Home**, press **Up/Down/Left/Right Arrow** keys -> verify focus moves smoothly across the sidebar, summary cards, and quick actions.
   - Open **Gateway -> Day Book** -> scroll with the mouse wheel -> verify the highlighted row moves smoothly with the scroll.
   - Press **Space** on 3 rows -> verify each row shows a clean coloured mark bar and the bottom **Selection Tray** shows the exact Dr/Cr/Net total.
5. **Discount & GST Accuracy:**
   - Open **Sales (F8)** -> enter an item for `₹1,000.00` at `18% GST` with `10% Trade Discount` -> verify Taxable Value shows `₹900.00`, GST shows `₹162.00`, and Net Total shows `₹1,062.00`.
6. **Excel Export & Save Folder Picker:**
   - Open **Ledger Vouchers** -> click **Export -> Excel (.xlsx)** -> verify a folder picker opens -> save the file -> open in Excel and confirm voucher numbers show as plain text (no `.` at the end), empty cells are blank (no `₹0.00`), and balances are numeric with `Dr`/`Cr`.
7. **One-File Statutory Update:**
   - Open **Gateway -> Statutory Updates** -> upload a `.lekhapack` file -> review the Before/After preview -> click **Apply Update** -> verify the new version appears in the status bar and **Rollback** restores the previous version if clicked.
8. **AI Chatbot Bill Fallback:**
   - Open **Gateway -> Scan Bill** -> click **Scan not working? Use an AI chatbot** -> click **Copy Prompt** -> paste the sample chatbot JSON reply -> verify a balanced draft Purchase voucher opens for review.
9. **Purchase ITC Check & Capital Goods Choice:**
   - Pass a **Purchase (F9)** entry to a **Food & Beverages** ledger (`₹10,000 + 5% GST`) -> verify a single check dialog appears -> click **Treat GST as expense** -> verify `₹10,500` debits the expense ledger and `₹0` goes to Input GST.
   - Pass a **Purchase (F9)** entry to **Machinery** (`₹1,00,000 + 18% GST`) -> verify the Capital Goods dialog compares **Take ITC** (`₹1,00,000` asset cost) vs. **Capitalise GST** (`₹1,18,000` asset cost).
10. **Fixed Asset Schedule & Year-End One-Click Depreciation:**
    - Open **Gateway -> Accounts -> Fixed Assets & Depreciation** -> verify Machinery appears automatically from the Balance Sheet with `Difference: ₹0.00`.
    - Open **Year-End Closing** -> see the **Depreciation** suggestion with full Dr/Cr lines -> click **Post this entry** -> verify Profit & Loss and Balance Sheet update immediately and clicking a second time is blocked.
11. **Guided Tour, Daily Spotlight & F1 Help:**
    - Click **Help -> Take the tour** -> step through with **Next** and press **Esc** -> verify the tour closes cleanly.
    - Open any screen and press **F1** -> verify the Help Center opens directly to the guide for that exact screen in your selected language.
