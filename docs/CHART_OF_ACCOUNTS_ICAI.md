# LekhaPro: Chart of Accounts and ICAI Financial-Statement Mapping

**Purpose:** when a user creates a new company and picks *Proprietorship* or *Partnership Firm*, LekhaPro should automatically create the right account groups and starter ledgers, and every group and ledger (including ones the user adds later) must link to a **specific line** of the ICAI financial-statement format. This file tells DeepSeek exactly how to build that.

**Date of research:** 20 November 2026.

**Where to save this file:** in your project as `docs/CHART_OF_ACCOUNTS_ICAI.md`, so the AI can read it.

---

## 0. Read this first: what I found (and what I could not find)

### 0.1 What exists

| Item | What it is | Source |
|---|---|---|
| **ICAI Guidance Note on Financial Statements of Non-Corporate Entities** (issued August 2023, upgraded from a 2022 Technical Guide) | A standard **vertical** Balance Sheet, Statement of Profit & Loss and Notes for sole proprietorships, partnership firms (registered or not), HUFs, AOPs/BOIs and similar non-corporate entities. It uses the term **"Owners' Fund"** instead of "Equity". | ICAI; summaries on taxguru.in, taxmann.com |
| **Separate ICAI Guidance Note for LLPs** | Same structure with LLP wording. LLPs are *not* covered by the non-corporate note. | ICAI |
| **Companies** | Companies Act, Schedule III. Not the ICAI non-corporate format. | Companies Act |
| **ICAI phased applicability announcement dated 31 March 2026** | **Phase I:** accounting periods beginning on or after **1 April 2025**, entities with turnover above **₹5 crore**. **Phase II:** periods beginning on or after **1 April 2026**, **all** entities regardless of turnover. | `icai.org/post/asb-announ-310326` (ICAI's own page) |

**What this means for you today (20 Nov 2026):** the financial year 2026-27 started on 1 April 2026, so **every new proprietorship and partnership firm created in LekhaPro now falls under Phase II**. The ICAI vertical format must be the **default** report, not an option. A Tally-style T-format view can stay as a second view.

### 0.2 What I could NOT find (be careful here)

1. **ICAI does not publish a list of "standard ledger names".** The Guidance Note prescribes *how financial statements are presented* (the lines on the Balance Sheet and P&L, and the notes), not which ledgers a business must create. So there is no official "ICAI chart of accounts" to copy. What this file does instead is: (a) define a **sensible default ledger list** from normal Indian practice, and (b) **link each group to the exact ICAI line** it feeds. That linking is what makes the statements come out in ICAI format.
2. **I could not open ICAI's own PDF of the 2023 Guidance Note** in this research. I confirmed the *2022 Technical Guide* line items from a full reproduction, and the *2023 changes* (Owners' Fund breakdown, partner capital/current accounts, partners' remuneration line, MSME split of trade payables, partner-wise capital note) from several secondary sources and an ICAI Exposure Draft excerpt.
3. **Sources disagree on one point:** where **interest on partners' capital** appears. Some sources show it as an *appropriation* below operating profit; one software vendor's help page shows it under *Finance Cost*. I have therefore made this a **setting** (Section 5.4), not hard-coded.
4. **Numbers and thresholds** (the ₹5 crore threshold, level criteria, Section 40(b) limits) are quoted from secondary summaries. Do not hard-code them. Store them as editable data.

### 0.3 Your first action (do this yourself, no AI)

1. Go to **icai.org** → *Accounting Standards Board* → *Guidance Notes* and download:
   - *Guidance Note on Financial Statements of Non-Corporate Entities* (PDF)
   - *Guidance Note on Financial Statements of Limited Liability Partnerships* (PDF)
   - the announcement page `icai.org/post/asb-announ-310326`
2. Save them into your project folder as `docs/icai/` (they are public documents).
3. Give them to your CA friend or yourself and **tick off the line items in Section 4 against the PDF**. Anything marked **⚠ CONFIRM** below must be checked against the PDF. If your DeepSeek harness can read PDFs, tell it to read these files before building; if not, paste the relevant pages as text.

---

## 1. Review of the plan DeepSeek proposed for Task 5.1

DeepSeek's plan (define the 28 groups, seed them, protect them with `is_system = 1`, add tests) is **correct as far as it goes** and you should keep it. But it is **incomplete for what you now want**. Change these things:

| # | DeepSeek's plan | Change it to | Why |
|---|---|---|---|
| 1 | Edit `001_init.sql` | Add a **new** migration file `002_chart_of_accounts.sql` | Never edit a migration that has already run on a database. Numbered migrations are the safety net. |
| 2 | Seed from SQL / a seeder file | Seed from **JSON template files** (`electron/templates/coa/*.json`) read by the seeder | You (or a CA) can correct a group or ledger by editing data, without touching code. |
| 3 | Seeds the same 28 groups for everyone | Seed the 28 groups **plus an entity-specific template** (proprietorship / partnership) chosen in the new-company wizard | This is your requirement. |
| 4 | No financial-statement linking | Add the **statement-mapping layer** (Section 2): every group points to an ICAI line code | This is what produces the ICAI format automatically. |
| 5 | Only `is_system` | Add `is_system`, `is_template`, `fs_line_code`, `maturity_class` on groups | System groups are locked; template groups are editable but protected from deletion when in use. |
| 6 | Tests on hierarchy and natures | Also test: every group has a mapping; no cycles; **ICAI Balance Sheet balances** for sample companies; unmapped balance is always zero | Prevents a wrongly mapped ledger from silently unbalancing the statements. |
| 7 | "Default Cash and P&L ledgers" | Keep, but mark **Profit & Loss A/c** as a *reserved system ledger* that cannot be edited, deleted or used in vouchers directly | It is a computed account, as in Tally. |
| 8 | Nature for **Suspense A/c** | **⚠ CONFIRM** in your own Tally which side Suspense A/c shows on | I am not certain of its default nature; do not let the AI guess. |

---

## 2. The architecture: three layers (this is the key idea)

```
LAYER 1: Books layer (Tally-compatible)
   28 standard groups + user groups + ledgers + vouchers
   -> used for day-to-day entry, Trial Balance, Tally XML import/export

LAYER 2: Entity template (chosen once when the company is created)
   Proprietorship / Partnership / (LLP, HUF-AOP, Company, Trust later)
   -> seeds extra sub-groups and starter ledgers, and partner records

LAYER 3: Statement mapping (data, not code)
   Format  ->  Lines  ->  Groups/Ledgers feeding each line
   -> ICAI Balance Sheet, ICAI Profit & Loss, capital-accounts note
   -> Tally-style T-format is just another mapping on the same books
```

### 2.1 Why this design

- **Tally compatibility is preserved.** The 28 groups stay exactly as in Tally, so Tally XML import and export keep working.
- **ICAI format comes from mapping, not from rewriting the books.** Changing a mapping never changes any voucher.
- **A user can add any group or ledger** and it still lands in the right ICAI line, because of the inheritance rule below.

### 2.2 The five mapping rules (give these to the AI verbatim)

1. **Every account group has exactly one `fs_line_code`** pointing to a line in the active format. System and template groups are seeded with it.
2. **A new group inherits its parent's `fs_line_code`.** The "Create group" form requires an "Under" parent (no top-level groups unless Admin, and then a line must be chosen). The user may override the line, but only from lines in the *same statement section* (for example an asset group can only choose asset lines).
3. **A ledger inherits its group's line.** A ledger may carry an override only for these purposes: (a) `maturity` = long-term or short-term, (b) `msme_status` for creditors, (c) a special line such as "Loans from partners".
4. **Opposite-balance rule (very important for accountants).** A ledger's balance goes to its normal line when it has its normal side (Dr for assets, Cr for liabilities). If it has the **opposite** side, it moves to the counterpart line:

   | Group | Normal side | If opposite side, show under |
   |---|---|---|
   | Sundry Debtors | Dr | Other current liabilities (advances from customers) |
   | Sundry Creditors | Cr | Other current assets / Short-term loans and advances (advances to suppliers) |
   | Bank Accounts | Dr | Short-term borrowings (bank overdraft) |
   | Duties & Taxes (GST input etc.) | Cr | Other current assets (input credit, balance with revenue authorities) |

   The test is applied **ledger by ledger, not group by group**, so a credit balance of one debtor is not netted against another debtor's debit balance.
5. **Nothing may be unmapped.** The ICAI statements have a hidden check: *Total of mapped lines = Trial Balance total*. If any ledger or group is unmapped, the report shows a red banner **"Unmapped accounts: N"**, lists them, and **blocks "Finalise financial year"** until they are mapped.

### 2.3 Data tables to add (design only; the AI writes the SQL)

| Table / column | Purpose |
|---|---|
| `entity_profile` | one row per company: `entity_type` (PROPRIETORSHIP, PARTNERSHIP, LLP, HUF_AOP, COMPANY, TRUST), `business_type` (TRADING, MANUFACTURING, SERVICE, RETAIL), `icai_level` (I to IV), `gst_scheme` (REGULAR, COMPOSITION, UNREGISTERED), `statement_format` (ICAI_NCE, ICAI_LLP, SCHEDULE_III, TALLY_TFORMAT) |
| `partners` | `id`, `name`, `pan`, `profit_share_bp` (basis points, 10000 = 100%, **integer**), `interest_rate_bp`, `agreed_capital_paise`, `remuneration_terms`, `is_active` |
| `fs_formats` | format code and name, version, `source_note` (for example "ICAI GN NCE 2023") |
| `fs_lines` | `format_code`, `line_code`, `label`, `parent_line_code`, `section` (BS_LIABILITY, BS_ASSET, PL_INCOME, PL_EXPENSE, PL_APPROPRIATION), `sort_order`, `note_no`, `formula` (for subtotals) |
| `account_groups` (extra columns) | `is_system`, `is_template`, `fs_line_code`, `maturity_class` (CURRENT / NON_CURRENT / NA) |
| `ledgers` (extra columns) | `fs_line_override`, `maturity`, `msme_status` (NONE, MICRO, SMALL, MEDIUM), `udyam_no`, `partner_id`, `partner_role` (CAPITAL, CURRENT, DRAWINGS, INTEREST, REMUNERATION, LOAN), `is_reserved` |

**Money rule still applies:** profit-sharing ratios are stored as **integer basis points**, and all allocations are integer paise. Any rounding remainder from splitting profit goes to a documented place (rule in `docs/DECISIONS.md`: for example, the partner with the largest share). **Decide this rule with your CA.**

---

## 3. The new-company wizard (what the user sees)

The wizard runs once, before the company file is seeded.

| Step | Question | What it controls |
|---|---|---|
| 1 | **Type of entity:** Proprietorship / Partnership Firm / LLP / HUF or AOP / Company / Trust or Society | Which template and which statement format |
| 2 | **Business type:** Trading / Manufacturing / Service / Retail | Whether stock and Cost of Goods Sold lines are used |
| 3 | **GST status:** Regular / Composition / Not registered; GSTIN; state | Which GST ledgers are created (composition: no input credit ledgers) |
| 4 | **Owner details.** *Proprietorship:* proprietor's name. *Partnership:* partners (name, PAN, profit share %, capital, interest rate, remuneration) | Creates the partner records and each partner's ledgers |
| 5 | **Financial year and books-beginning date**; turnover (for the ICAI "level") | FY, level, and the "ICAI format ON" flag |
| 6 | **Review and create** | Seeds groups, ledgers, mappings; shows a summary |

**Keyboard-first:** every step works with Enter/Esc/Tab; Ctrl+Enter creates the company.

**Entity types shipped in version 1:** Proprietorship and Partnership Firm only. LLP, HUF/AOP, Company and Trust get a "coming soon" note until their templates are built (Section 8).

---

## 3A. Automatic linking: entity type to chart of accounts and statement format

**Requirement (non-negotiable):** the moment the user chooses the type of entity in the new-company wizard, LekhaPro must **automatically** (1) load the matching chart of accounts, (2) attach the matching ICAI statement format, and (3) link every group and ledger to its lines. The user must never have to pick a format, import a template or map ledgers by hand to get a correct Balance Sheet.

### 3A.1 The registry (one data file drives everything)

Create `electron/templates/entity_registry.json`. Each entry says which template and which format belong to an entity type. The seeder reads only this file, so adding a new entity type later means adding data, not changing code.

| Entity type chosen | Chart-of-accounts template | Statement format attached automatically | Owner/partner records | Capital note | Status |
|---|---|---|---|---|---|
| **Proprietorship** | `coa/proprietorship.json` | `ICAI_NCE` (vertical Balance Sheet, Statement of Profit & Loss) | one proprietor | one-row version | **Build now** |
| **Partnership Firm** | `coa/partnership.json` | `ICAI_NCE` | partners with profit shares | partner-wise grid | **Build now** |
| **LLP** | `coa/llp.json` | `ICAI_LLP` (separate ICAI Guidance Note) | designated partners | partner-wise grid | Later (Section 8) |
| **HUF / AOP / BOI** | `coa/huf_aop.json` | `ICAI_NCE` with "Members' Funds" wording | karta / members | member-wise grid | Later |
| **Company (Pvt / Public)** | `coa/company.json` | `SCHEDULE_III` | directors, shareholders | not applicable | Later |
| **Trust / Society / NGO** | `coa/trust.json` | statute-specific (ask your CA first) | trustees | not applicable | Later |

Every entity type **also** gets the `TALLY_TFORMAT` view (the familiar horizontal Balance Sheet and Trading/P&L). Both views read the same books and must show the same totals; the user switches with a key.

Example registry entry (the AI writes the real file):

```json
{
  "PROPRIETORSHIP": {
    "label": "Proprietorship",
    "status": "available",
    "baseGroups": "coa/base_groups.json",
    "templateGroups": "coa/template_groups.json",
    "entityTemplate": "coa/proprietorship.json",
    "primaryFormat": "formats/icai_nce.json",
    "secondaryFormats": ["formats/tally_tformat.json"],
    "partnerRecords": false,
    "capitalNote": "single_owner"
  },
  "PARTNERSHIP": {
    "label": "Partnership Firm",
    "status": "available",
    "baseGroups": "coa/base_groups.json",
    "templateGroups": "coa/template_groups.json",
    "entityTemplate": "coa/partnership.json",
    "primaryFormat": "formats/icai_nce.json",
    "secondaryFormats": ["formats/tally_tformat.json"],
    "partnerRecords": true,
    "capitalNote": "partner_grid"
  }
}
```

### 3A.2 What happens, in order, when the user presses "Create company"

All steps run in **one database transaction**. If any step fails, **no company file is left behind** and the user sees a plain-English message.

1. Read the entity type from the registry. If its status is not `available`, the wizard shows "Coming soon" and does not create a company.
2. Create the company file and run all migrations.
3. Seed the **28 base groups** (locked).
4. Seed the **template groups** (Section 5.2).
5. Seed the **entity template**: owner/partner groups, starter ledgers, and (for firms) each partner's Capital, Current and Drawings ledgers.
6. Load the **primary format** and the **Tally T-format** into `fs_formats` and `fs_lines`.
7. Link every seeded group to its statement line (`fs_line_code`) from the template files, and every ledger inherits its group's line.
8. Run the **self-check** (3A.4). If it fails, roll back.
9. Save `entity_profile` (entity type, business type, ICAI level, selected formats).
10. Open the new company with the **ICAI-format Balance Sheet and P&L already available** in the Reports menu, labelled "ICAI format", with no extra setup.

### 3A.3 What stays linked afterwards

| Later action | Automatic behaviour |
|---|---|
| User creates a **new group** | Inherits the parent group's statement line; the form shows "This will appear in the Balance Sheet as: <line>" |
| User creates a **new ledger** | Inherits its group's line; shown live in the form |
| User **moves a ledger** to another group | Its line changes with the group; reports update; an audit-log row is written |
| User **adds a partner** (firm) | Capital, Current and Drawings ledgers are created and linked automatically, and the capital-accounts note gains a row |
| User **adds a bank account** | Created under Bank Accounts, so it feeds "Cash and bank balances" (and "Short-term borrowings" if it goes overdrawn) |
| User **imports from Tally** | Imported groups and ledgers are matched by name and parent, then linked; anything that cannot be matched is listed under **Unmapped accounts** and blocks year-end close |
| User **changes the entity type** after creating the company | **Not allowed once any voucher exists.** Before that, the wizard re-seeds in a fresh company file. After vouchers exist, tell the user to ask their CA; do not silently re-map |
| ICAI **updates the format** | Replace the JSON format file in a new app version; companies pick up the new format lines through a numbered migration with an automatic backup first |

### 3A.4 The self-check that guards the link (run at creation and in tests)

For each new company the app verifies, and fails the creation if any is false:

1. Exactly 28 system groups exist.
2. Every group (except Suspense A/c) has a `fs_line_code` that exists in the attached primary format.
3. Every seeded ledger resolves to a line.
4. Every line in the primary format that is mandatory on the face of the statement exists (zero-balance lines still print where the format requires).
5. On an empty company, the Balance Sheet totals to zero on both sides and the P&L shows zero profit.
6. Unmapped accounts = 0.

### 3A.5 Rules for the AI (paste into `AGENTS.md` under Accounting rules)

```markdown
- The chosen entity type automatically determines the chart of accounts template and the statement format. Read them from electron/templates/entity_registry.json. Never hard-code entity types, groups, ledgers or statement lines in code.
- Every group and ledger must resolve to a statement line. No account may be saved without one (except under Suspense A/c).
- Creating a company is ONE transaction. If any seeding or self-check step fails, remove the half-created file.
- The ICAI format is the default report for Proprietorship and Partnership. The Tally T-format is a second view with identical totals.
```

### 3A.6 What the user sees (acceptance example)

1. User picks **Partnership Firm**, enters two partners at 60:40, and presses Ctrl+Enter.
2. The company opens. In **Reports** they see **Balance Sheet (ICAI format)**, **Profit & Loss (ICAI format)**, **Partners' Capital Accounts**, and the Tally-style views.
3. In the group tree they find the 28 standard groups plus the firm's sub-groups; under **Partners' Capital Accounts** each partner already has a Capital A/c, Current A/c and Drawings A/c.
4. They pass one voucher. The ICAI Balance Sheet shows it on the correct line immediately, with no mapping step.
5. They create a new ledger under *Indirect Expenses*. The form says it will appear under **Other expenses**; after saving, it does.

---

## 4. The ICAI statement lines (what each group must feed)

Line codes below are **LekhaPro's own internal codes** (invented for this project so the AI can refer to lines). The **labels** follow the ICAI non-corporate format. Items marked **⚠ CONFIRM** must be checked against the ICAI Guidance Note PDF before you finalise the data file.

### 4.1 Balance Sheet (vertical, "Owners' Fund" layout)

| Code | Label on the statement | Notes |
|---|---|---|
| `BS.L.OF.CAP` | I (1)(a)(i) Owners'/Partners' Capital Account | Proprietor: one account. Firm: per partner (note grid) |
| `BS.L.OF.CUR` | I (1)(a)(ii) Owners'/Partners' Current Account | Includes drawings, interest, remuneration, profit share credited |
| `BS.L.OF.RES` | I (1)(b) Reserves and surplus | General reserve etc. **Undistributed surplus** (balance of P&L) also shown here; a debit balance shows as a negative figure |
| `BS.L.NC.BOR` | (2)(a) Long-term borrowings | Term loans, long-term unsecured loans |
| `BS.L.NC.PBOR` | (2) Loans from partners / proprietor | **⚠ CONFIRM** placement; secondary sources show a *separate line for loans from partners* |
| `BS.L.NC.DTL` | (2)(b) Deferred tax liabilities (net) | Mostly for firms that pay tax and follow AS 22 |
| `BS.L.NC.OTH` | (2)(c) Other long-term liabilities | |
| `BS.L.NC.PRV` | (2)(d) Long-term provisions | e.g. gratuity |
| `BS.L.C.BOR` | (3)(a) Short-term borrowings | Bank OD/CC, short-term loans |
| `BS.L.C.TP.MSME` | (3)(b)(A) Trade payables: dues of micro, small and medium enterprises | Creditor ledgers with `msme_status` ≠ NONE |
| `BS.L.C.TP.OTH` | (3)(b)(B) Trade payables: dues of others | |
| `BS.L.C.OTH` | (3)(c) Other current liabilities | Statutory dues (GST, TDS), outstanding expenses, advances from customers, current maturities of long-term debt |
| `BS.L.C.PRV` | (3)(d) Short-term provisions | Provision for tax, expenses |
| `BS.A.NC.PPE` | II (1)(a)(i) Property, plant and equipment | Shown **net** of accumulated depreciation |
| `BS.A.NC.INT` | (1)(a)(ii) Intangible assets | |
| `BS.A.NC.CWIP` | (1)(a)(iii) Capital work-in-progress | |
| `BS.A.NC.IAUD` | (1)(a)(iv) Intangible assets under development | |
| `BS.A.NC.INV` | (1)(b) Non-current investments | |
| `BS.A.NC.DTA` | (1)(c) Deferred tax assets (net) | |
| `BS.A.NC.LTLA` | (1)(d) Long-term loans and advances | Security deposits (default; **CA choice**) |
| `BS.A.NC.OTH` | (1)(e) Other non-current assets | Preliminary expenses not yet written off |
| `BS.A.C.CINV` | (2)(a) Current investments | |
| `BS.A.C.STK` | (2)(b) Inventories | Closing stock from the inventory module |
| `BS.A.C.TR` | (2)(c) Trade receivables | Sundry Debtors |
| `BS.A.C.CASH` | (2)(d) Cash and bank balances | Cash-in-Hand + Bank Accounts |
| `BS.A.C.STLA` | (2)(e) Short-term loans and advances | Staff advances, advances to suppliers |
| `BS.A.C.OTH` | (2)(f) Other current assets | Prepaid, accrued income, GST input credit, TDS/advance tax receivable (**CA choice** between this and short-term loans and advances) |

The 2022 Technical Guide format (which I could verify in full) and the 2023 revision use this same skeleton. The 2023 changes confirmed from secondary sources are: the *Owners' Fund* breakdown into capital account and current account, the *MSME / others* split of trade payables, and the *separate partner capital-accounts note*.

### 4.2 Statement of Profit and Loss

| Code | Label | Feeds from |
|---|---|---|
| `PL.I.REV` | I Revenue from operations | Sales Accounts; Direct Incomes (service revenue) **(CA choice)** |
| `PL.II.OI` | II Other income | Indirect Incomes |
| `PL.III.TOT` | III Total income (I + II) | formula |
| `PL.IV.COGS` | IV(a) Cost of goods sold | Opening stock + Purchase Accounts + Direct Expenses − Closing stock |
| `PL.IV.EMP` | IV(b) Employee benefits expense | sub-group Employee Benefit Expenses |
| `PL.IV.DEP` | IV(c) Depreciation and amortisation expense | sub-group Depreciation & Amortisation |
| `PL.IV.FIN` | IV(d) Finance cost | sub-group Finance Costs (loan interest, bank charges) |
| `PL.IV.OTH` | IV(e) Other expenses | **all other** Indirect Expenses (the catch-all) |
| `PL.IV.TOT` | Total expenses | formula |
| `PL.V` | V Profit before exceptional and extraordinary items, **partners' remuneration** and tax | formula |
| `PL.VI` | VI Exceptional items | |
| `PL.VIII` | VIII Extraordinary items | |
| `PL.X.PREM` | X Partners' remuneration | ledgers with `partner_role` = REMUNERATION **⚠ CONFIRM** exact position |
| `PL.XI` | XI Profit before tax | formula |
| `PL.XII.CUR` | XII Tax expense: current tax | **Firms only** |
| `PL.XII.DEF` | Tax expense: deferred tax | |
| `PL.XV` | Profit/(loss) for the period (transferred to owners'/partners' accounts) | formula |

**Proprietorship note:** a sole proprietor does not pay tax *as a business*. Income tax and advance tax paid by the proprietor are **drawings**, not an expense. LekhaPro must **not** create a "Tax expense" ledger for a proprietorship, and must warn if the user posts income tax to an expense head.

### 4.3 The capital-accounts note (partnership; one-row version for proprietorship)

Per owner or partner, for the year (this is stated in the ICAI exposure draft and in several summaries):

| Column | How LekhaPro computes it |
|---|---|
| Profit-sharing % | from `partners.profit_share_bp` |
| Opening balance | closing balance of previous year |
| Capital introduced | credits to the partner's capital account (not from profit) |
| Remuneration | postings tagged `REMUNERATION` |
| Interest | postings tagged `INTEREST` |
| Withdrawals | debits to the partner's drawings account |
| Share of profit or loss | postings from the **profit allocation** voucher |
| Closing balance | must **equal** capital + current account balance on the Balance Sheet; a failing tie shows a red banner |

---

## 5. Group-to-line mapping tables (what DeepSeek seeds)

### 5.1 The 28 standard Tally groups (all entity types)

`is_system = 1`: cannot be deleted or renamed. Natures are Tally's. **⚠ CONFIRM** all natures against your Tally once, especially Suspense A/c and Branch/Divisions.

**Primary groups (15)**

| # | Group | Nature | Affects gross profit | Default statement line |
|---|---|---|---|---|
| 1 | Branch / Divisions | Liability | No | `BS.L.C.OTH` (rarely used) |
| 2 | Capital Account | Liability | No | `BS.L.OF.CAP` |
| 3 | Current Assets | Asset | No | *(parent; children carry lines)* |
| 4 | Current Liabilities | Liability | No | *(parent)* |
| 5 | Direct Expenses | Expense | Yes | `PL.IV.COGS` |
| 6 | Direct Incomes | Income | Yes | `PL.I.REV` |
| 7 | Fixed Assets | Asset | No | `BS.A.NC.PPE` |
| 8 | Indirect Expenses | Expense | No | `PL.IV.OTH` |
| 9 | Indirect Incomes | Income | No | `PL.II.OI` |
| 10 | Investments | Asset | No | `BS.A.NC.INV` |
| 11 | Loans (Liability) | Liability | No | `BS.L.NC.BOR` |
| 12 | Misc. Expenses (Asset) | Asset | No | `BS.A.NC.OTH` |
| 13 | Purchase Accounts | Expense | Yes | `PL.IV.COGS` |
| 14 | Sales Accounts | Income | Yes | `PL.I.REV` |
| 15 | Suspense A/c | **⚠ confirm** | No | **unmapped by design: must be cleared before finalising** |

**Sub-groups (13)**

| # | Group | Parent | Default statement line |
|---|---|---|---|
| 16 | Bank Accounts | Current Assets | `BS.A.C.CASH` (credit balance → `BS.L.C.BOR`) |
| 17 | Bank OD A/c | Loans (Liability) | `BS.L.C.BOR` |
| 18 | Cash-in-Hand | Current Assets | `BS.A.C.CASH` |
| 19 | Deposits (Asset) | Current Assets | `BS.A.NC.LTLA` (CA choice) |
| 20 | Duties & Taxes | Current Liabilities | `BS.L.C.OTH` (debit balances → `BS.A.C.OTH`) |
| 21 | Loans & Advances (Asset) | Current Assets | `BS.A.C.STLA` |
| 22 | Provisions | Current Liabilities | `BS.L.C.PRV` |
| 23 | Reserves & Surplus | Capital Account | `BS.L.OF.RES` |
| 24 | Secured Loans | Loans (Liability) | `BS.L.NC.BOR` (ledger `maturity` can move it to short-term) |
| 25 | Stock-in-Hand | Current Assets | `BS.A.C.STK` |
| 26 | Sundry Creditors | Current Liabilities | `BS.L.C.TP.OTH` (MSME ledgers → `BS.L.C.TP.MSME`) |
| 27 | Sundry Debtors | Current Assets | `BS.A.C.TR` (credit balance → `BS.L.C.OTH`) |
| 28 | Unsecured Loans | Loans (Liability) | `BS.L.NC.BOR` |

### 5.2 Extra template sub-groups (all entity types; `is_template = 1`)

These exist so that the ICAI lines can be fed correctly. They are normal Tally-style sub-groups, so Tally import/export still works.

| New sub-group | Under | Statement line | Why it is needed |
|---|---|---|---|
| Intangible Assets | Fixed Assets | `BS.A.NC.INT` | ICAI separates PPE from intangibles |
| Capital Work-in-Progress | Fixed Assets | `BS.A.NC.CWIP` | |
| Accumulated Depreciation | Fixed Assets | `BS.A.NC.PPE` (netted) | Shows PPE net |
| Current Investments | Investments | `BS.A.C.CINV` | |
| Long-term Loans & Advances | Loans & Advances (Asset) | `BS.A.NC.LTLA` | |
| Short-term Loans & Advances | Loans & Advances (Asset) | `BS.A.C.STLA` | |
| Other Current Assets | Current Assets | `BS.A.C.OTH` | prepaid expenses, accrued income, TDS/advance tax |
| Outstanding Expenses | Current Liabilities | `BS.L.C.OTH` | |
| Advances from Customers | Current Liabilities | `BS.L.C.OTH` | |
| TDS Payable | Duties & Taxes | `BS.L.C.OTH` | |
| Long-term Provisions | Provisions | `BS.L.NC.PRV` | |
| Short-term Provisions | Provisions | `BS.L.C.PRV` | |
| Short-term Borrowings | Loans (Liability) | `BS.L.C.BOR` | |
| Employee Benefit Expenses | Indirect Expenses | `PL.IV.EMP` | salaries, wages, bonus, PF/ESI, staff welfare |
| Depreciation & Amortisation | Indirect Expenses | `PL.IV.DEP` | |
| Finance Costs | Indirect Expenses | `PL.IV.FIN` | loan interest, bank charges |
| Selling & Distribution Expenses | Indirect Expenses | `PL.IV.OTH` | |
| Administrative Expenses | Indirect Expenses | `PL.IV.OTH` | the default home for any new expense ledger |

**Rule for expenses:** any expense ledger a user creates under plain "Indirect Expenses" goes to **Other expenses** automatically (the catch-all), so the P&L can never lose an expense.

### 5.3 Proprietorship template

| Group | Under | Line | Notes |
|---|---|---|---|
| Proprietor's Capital Account | Capital Account | `BS.L.OF.CAP` | one ledger: *<Name> Capital A/c* |
| Proprietor's Drawings | Capital Account | `BS.L.OF.CUR` | one ledger: *Drawings A/c*. Personal expenses, personal income tax, LIC etc. go here |
| Loans from Proprietor | Unsecured Loans | `BS.L.NC.PBOR` | if the owner lends to the business (rare) |

No interest on capital, no remuneration, no tax expense. At year end, net profit transfers to the proprietor's capital (or current) account.

### 5.4 Partnership firm template

| Group | Under | Line | Notes |
|---|---|---|---|
| Partners' Capital Accounts | Capital Account | `BS.L.OF.CAP` | one ledger per partner: *<Partner> Capital A/c* (`partner_role` = CAPITAL) |
| Partners' Current Accounts | Capital Account | `BS.L.OF.CUR` | one ledger per partner: *<Partner> Current A/c* (CURRENT) |
| Partners' Drawings | Capital Account | `BS.L.OF.CUR` | per partner (DRAWINGS) |
| Loans from Partners | Unsecured Loans | `BS.L.NC.PBOR` | per partner (LOAN) |
| Partners' Remuneration | Indirect Expenses | `PL.X.PREM` | one ledger *Partners' Remuneration* (REMUNERATION) |
| Interest on Partners' Capital | see setting below | | one ledger (INTEREST) |

**Setting `PARTNER_INTEREST_PLACEMENT`** (stored in `entity_profile`, default **⚠ CONFIRM from the ICAI PDF**):
- `FINANCE_COST`: the interest ledger feeds `PL.IV.FIN` (one vendor shows it this way).
- `APPROPRIATION`: the interest ledger feeds an appropriation line below operating profit (other sources show it this way).

This is a data setting precisely because the sources conflict. Do not hard-code it.

**The Profit Allocation wizard (build this, it is what makes the capital grid tie):** at year end, one button posts balanced journal vouchers, tagged so the grid can read them:
1. *Interest on capital:* Dr Interest on Partners' Capital, Cr each partner's Current A/c (rate × balance, user can edit; shows a warning if the rate exceeds the limit your CA tells you for tax purposes **⚠ CONFIRM, keep it a setting**).
2. *Remuneration:* Dr Partners' Remuneration, Cr each partner's Current A/c (per deed, user enters).
3. *Share of profit:* Dr Profit & Loss Appropriation, Cr each partner's Current A/c in the profit-sharing ratio. **Rounding remainder** goes to the partner with the largest share (record in `docs/DECISIONS.md`).
4. Everything is created as **normal vouchers**, so the Trial Balance, ledgers and audit log all remain correct.

Section 40(b)-type tax limits are a **tax-computation report**, not part of the books. Keep them out of the posting engine.

---

## 6. Default starter ledgers

Seeded when the company is created. Every ledger sits under the named group, so it inherits the group's statement line. Users can rename or delete ledgers with no vouchers (except reserved ones).

### 6.1 Common to every entity type

| Under group | Starter ledgers |
|---|---|
| *(reserved)* | **Profit & Loss A/c** (reserved system ledger) |
| Cash-in-Hand | Cash |
| Bank Accounts | *(none; the user adds real banks in the wizard or later)* |
| Sales Accounts | Sales, Sales (Interstate), Sales (Exempt/Nil-rated), Sales Returns |
| Purchase Accounts | Purchases, Purchases (Interstate), Purchases (Exempt/Nil-rated), Purchase Returns |
| Duties & Taxes | Input CGST, Input SGST, Input IGST, Output CGST, Output SGST, Output IGST, Input Cess, Output Cess, RCM Input CGST/SGST/IGST, RCM Output CGST/SGST/IGST *(composition scheme: only "Composition Tax Payable")* |
| TDS Payable | TDS on Contractors (194C), TDS on Professional Fees (194J), TDS on Commission (194H), TDS on Rent (194I), TDS on Salary (192) **⚠ CONFIRM section list with CA** |
| Other Current Assets | TDS Receivable, Advance Tax, Prepaid Expenses, Accrued Income |
| Short-term Loans & Advances | Staff Advances, Advances to Suppliers |
| Long-term Loans & Advances | Security Deposits |
| Outstanding Expenses | Outstanding Salaries, Outstanding Expenses |
| Advances from Customers | Customer Advances |
| Direct Expenses | Freight Inward, Wages, Carriage Inward, Loading & Unloading |
| Employee Benefit Expenses | Salaries, Bonus, Staff Welfare, PF/ESI Employer Contribution |
| Finance Costs | Interest on Loans, Bank Charges |
| Depreciation & Amortisation | Depreciation |
| Selling & Distribution Expenses | Freight Outward, Advertisement, Commission Paid, Discount Allowed |
| Administrative Expenses | Rent, Electricity, Telephone & Internet, Repairs & Maintenance, Printing & Stationery, Travelling & Conveyance, Professional Fees, Audit Fees, Insurance, Office Expenses, Round Off, Bad Debts, Miscellaneous Expenses |
| Indirect Incomes | Interest Received, Discount Received, Commission Received, Rent Received, Other Income |
| Fixed Assets | Land & Building, Plant & Machinery, Furniture & Fixtures, Computers, Vehicles |
| Accumulated Depreciation | one per asset class the user creates (optional) |
| Intangible Assets | Software, Goodwill (user-created) |

If **Business type = Service**, do not seed Purchase Accounts ledgers or Stock-in-Hand.

### 6.2 Proprietorship additions

*<Proprietor name> Capital A/c*, *Drawings A/c*.

### 6.3 Partnership additions

For **each partner** the wizard creates: *Capital A/c*, *Current A/c*, *Drawings A/c* (with `partner_id`). Plus: *Partners' Remuneration*, *Interest on Partners' Capital*, *Profit & Loss Appropriation A/c*. Optional per partner: *Loan from <Partner>*.

---

## 7. Tests and golden scenarios (you verify these by hand)

### 7.1 Automated tests (ask the AI to write them)

1. Exactly **28** system groups exist in every new company; 15 primary and 13 sub-groups with the parents in Section 5.1.
2. Every group has a valid `fs_line_code`, except Suspense A/c.
3. No group parent cycles; deleting a system group is refused.
4. Every seeded ledger resolves to a statement line.
5. For any set of vouchers: **sum of Balance Sheet liabilities side = sum of assets side**, and **P&L result = change in Owners' Fund before drawings and capital introduced**.
6. The **unmapped-accounts count is zero** for both sample companies below.
7. Opposite-balance rule: a debtor with a credit balance appears under other current liabilities **and the Balance Sheet still balances**.

### 7.2 Golden scenario A: Proprietorship (enter in LekhaPro and check by hand)

| Step | Entry |
|---|---|
| 1 | Capital introduced in cash: ₹5,00,000 |
| 2 | Purchases on credit from Supplier A: ₹2,00,000 (ignore GST for this test) |
| 3 | Cash sales: ₹3,00,000 |
| 4 | Rent paid in cash: ₹20,000 |
| 5 | Drawings in cash: ₹10,000 |
| 6 | Closing stock (valuation): ₹50,000 |

**Expected:** Cash = **₹7,70,000**. Revenue ₹3,00,000. Cost of goods sold = 2,00,000 − 50,000 = **₹1,50,000**. Other expenses ₹20,000. **Profit ₹1,30,000.** Capital note: opening 5,00,000 (introduced) + profit 1,30,000 − drawings 10,000 = **₹6,20,000**. Balance Sheet: Owners' Fund 6,20,000 + Trade payables 2,00,000 = **₹8,20,000**; Inventories 50,000 + Cash 7,70,000 = **₹8,20,000**. ✓

### 7.3 Golden scenario B: Partnership (A 60%, B 40%)

Capital: A ₹6,00,000, B ₹4,00,000. Interest on capital 10%. Remuneration ₹60,000 each. Profit before partner items ₹3,00,000. Withdrawals: A ₹30,000, B ₹20,000.

| | A | B | Total |
|---|---|---|---|
| Opening | 6,00,000 | 4,00,000 | 10,00,000 |
| Interest (10%) | 60,000 | 40,000 | 1,00,000 |
| Remuneration | 60,000 | 60,000 | 1,20,000 |
| Share of profit (60:40 on 3,00,000 − 1,00,000 − 1,20,000 = 80,000) | 48,000 | 32,000 | 80,000 |
| Withdrawals | (30,000) | (20,000) | (50,000) |
| **Closing** | **7,38,000** | **5,12,000** | **12,50,000** |

The grid total must equal the Owners' Fund on the Balance Sheet.

### 7.4 Rounding scenario

Three partners at 3333 / 3333 / 3334 basis points sharing ₹100.01 (10,001 paise). Shares by formula: 3,333 + 3,333 + 3,334 = 10,000 paise; **1 paisa remains** and goes to the largest-share partner, giving **3,333 / 3,333 / 3,335**. The three shares must add to exactly 10,001 paise.

---

## 8. Other entity types (design now, build later)

Do not build these until proprietorship and partnership are finished and tested. The architecture already supports them; each one needs only **a template JSON plus a format definition**.

| Entity | Statement format | Key differences |
|---|---|---|
| **LLP** | ICAI Guidance Note on LLPs | Partners' *contribution* instead of capital; same vertical structure; MCA Form 8 (Statement of Account & Solvency) is a separate filing |
| **HUF / AOP / BOI** | ICAI non-corporate note | "Members' Funds" wording; Karta or members instead of partners |
| **Company (Pvt/Public)** | Schedule III (Companies Act) | Share capital, securities premium, directors' remuneration, different notes |
| **Trust / Society / NGO** | Statute-specific or ICAI guidance for such entities | Corpus fund; Receipts & Payments and Income & Expenditure accounts; the format depends on the State Trusts Act or society law, so **ask your CA before building** |

---

## 9. Tasks for DeepSeek (do in order; commit after each)

Use the prompt template from the main plan (plan first, "go", tests, verify). Mark each box when done.

### [ ] A1: Put the ICAI documents in the project (you, no AI)
Download the PDFs listed in Section 0.3 into `docs/icai/` and commit.

### [ ] A2: Add the database tables (design then migration)
- **Prompt:** "Read `docs/CHART_OF_ACCOUNTS_ICAI.md` Sections 2 and 5. Create a NEW migration `electron/migrations/002_chart_of_accounts.sql` (do not edit 001). Add the columns and tables in Section 2.3. Money and ratios are integers. Add tests that the migration runs on a fresh database and on one created by migration 001. Show me the plan first."
- **You check:** tests pass; the app still opens the existing company.

### [ ] A3: Template files for the 28 groups
- **Prompt:** "Create `electron/templates/coa/base_groups.json` containing the 28 standard groups exactly as in Section 5.1 (name, parent, nature, affects gross profit, `is_system`, default `fs_line_code`) and `electron/templates/coa/template_groups.json` for Section 5.2. Add a JSON schema and a test that validates the files."
- **You check:** open the JSON and compare the 28 names with your own Tally.

### [ ] A4: Format definitions for ICAI statements
- **Prompt:** "Create `electron/templates/formats/icai_nce.json` with the Balance Sheet and Profit & Loss lines from Section 4.1 and 4.2 (code, label, parent, section, order, formula for subtotals). Load them into `fs_formats` and `fs_lines` when a company is created. Keep the partner-interest placement as a setting."
- **You check:** compare every label with the ICAI PDF (the ⚠ CONFIRM items especially). Fix labels in the JSON, not in code.

### [ ] A5: Entity templates and the registry
- **Prompt:** "Create `electron/templates/coa/proprietorship.json` and `partnership.json` per Sections 5.3, 5.4 and 6, including the starter ledgers. Ledgers reference groups by name. Also create `electron/templates/entity_registry.json` as in Section 3A.1, pointing each entity type to its template and format. Add tests that every ledger's group exists and that every registry path points to a real file."
- **You check:** read both ledger lists as an accountant; add or remove ledgers you disagree with.

### [ ] A6: The seeder and the new-company wizard
- **Prompt:** "Build the seeder that, in one database transaction, creates the 28 groups, the template groups, the starter ledgers, the partner records and the format lines. Build the new-company wizard from Section 3 with keyboard navigation. Follow Section 3A.2 step by step: read the registry, seed, link every group and ledger to its statement line, run the self-check in 3A.4, and make the whole creation one transaction. Protect system groups (`is_system = 1`): they cannot be renamed or deleted. If anything fails, no company file remains."
- **You check:** create a proprietorship and a two-partner firm; in each, open Reports and confirm the ICAI Balance Sheet and P&L are already there with no setup; open the group tree and ledger list; try to delete a system group (it must refuse); force a failure (rename a template file) and confirm no half-made company remains.

### [ ] A7: The mapping engine
- **Prompt:** "Create `electron/engine/statementMapping.ts`: resolve the statement line for any ledger (override, then group, then nearest ancestor), apply the opposite-balance rule from Section 2.2 rule 4 ledger by ledger, and return a list of unmapped accounts. Pure functions with tests, including the debtor-with-credit-balance case."
- **You check:** tests pass.

### [ ] A8: ICAI Balance Sheet and Profit & Loss reports
- **Prompt:** "Add the vertical ICAI Balance Sheet and Statement of Profit & Loss reports that walk the format lines and sum the mapped ledgers, with current-year and previous-year columns, note numbers, drill-down (line → group → ledger → voucher), and a red 'Unmapped accounts: N' banner. Keep the existing Tally-style T-format as a second view, selectable with a key. Both views must show the same totals."
- **You check:** run golden scenario A; compare every number.

### [ ] A9: Enforce mapping when users add groups and ledgers
- **Prompt:** "In the Create Group and Create Ledger forms, require 'Under'. A new group inherits its parent's statement line; allow an override only within the same section. Show the user 'This will appear in the Balance Sheet as: <line>' live while they choose. Block saving a group with no line (except under Suspense)."
- **You check:** add a new expense ledger under Indirect Expenses; confirm it shows under Other expenses. Add a new group under Current Liabilities; confirm it lands in Other current liabilities.

### [ ] A10: Partners, the capital-accounts note and the profit allocation wizard
- **Prompt:** "Build the partners screen (name, PAN, profit share in basis points, interest rate, agreed capital, remuneration terms). Build the profit allocation wizard from Section 5.4 that posts tagged journal vouchers. Build the capital-accounts note grid from Section 4.3 with the tie-out check. Implement the rounding rule in Section 7.4."
- **You check:** run golden scenario B and the rounding scenario. The grid total must equal the Balance Sheet Owners' Fund.

### [ ] A11: CA review
Give the two ledger lists, the 28-group table, the mapping tables and the three golden scenarios to a practising CA. Record every correction in `docs/DECISIONS.md`, then fix the JSON files.

---

## 10. Verification checklist for you or your CA

- [ ] ICAI PDFs downloaded to `docs/icai/` and every ⚠ CONFIRM item in Section 4 checked
- [ ] Natures of all 28 groups compared with your own Tally (Suspense A/c and Branch/Divisions especially)
- [ ] Interest-on-capital placement decided and written in `docs/DECISIONS.md`
- [ ] Partners' remuneration position on the P&L checked against the PDF
- [ ] "Loans from partners" placement checked against the PDF
- [ ] Rounding rule for profit shares agreed
- [ ] CA choices recorded: Direct Incomes line, security deposits line, TDS/advance tax line
- [ ] Applicability dates re-checked on `icai.org/post/asb-announ-310326` before release
- [ ] Creating a Proprietorship and a Partnership each auto-attaches the ICAI format and links all groups and ledgers, with no manual step
- [ ] Self-check (Section 3A.4) passes at creation, and a deliberate failure leaves no half-created company
- [ ] Golden scenarios A and B and the rounding scenario pass exactly

---

## 11. Sources used

| Topic | Source |
|---|---|
| Phased applicability (Phase I from 1 Apr 2025 for turnover above ₹5 crore; Phase II from 1 Apr 2026 for all) | ICAI Accounting Standards Board announcement, 31 March 2026: `https://icai.org/post/asb-announ-310326`; also reported by Taxmann and TaxGuru |
| 2022 Technical Guide format of Balance Sheet and Profit & Loss (full line items); entity classes covered; Level I to IV criteria | TaxGuru reproduction: `https://taxguru.in/corporate-law/guidance-preparation-financial-statements-non-corporate-entities.html` |
| 2023 Guidance Note: Owners' Fund breakdown, capital/current accounts, partners' remuneration line, owner capital note items | TaxGuru summaries (`?p=959677`, `?p=963984`); ICAI Exposure Draft annexure excerpt; CalcGuru summary |
| LLPs covered by a separate Guidance Note; Schedule III is for companies | TaxGuru and CalcGuru summaries of the ICAI notes |
| Placement of "interest to partners" (conflicting) | CalcGuru (appropriation) versus a software vendor's help page (finance cost) |

*I relied on summaries for the 2023 revision because I could not open ICAI's own PDF. Treat the ICAI PDF as the final authority and correct this file wherever it differs.*
