# LekhaPro: Complete Build Plan

**For:** a non-coder building an offline Tally-style accounting app, one small step at a time, using an AI coding harness (DeepSeek).
**Based on:** the `LekhaPro-Source.zip` you uploaded (46 files, Electron + React + TypeScript).
**Golden rule of this whole plan:** *one small task, one test, one Git commit. Never skip the commit.*

---

## Table of contents

1. Read this first (how to use this file)
2. What I found in your current code (honest audit)
3. Decisions already made for you (tech choices)
4. The rules file to give your AI (`AGENTS.md`)
5. How to work with DeepSeek, step by step
6. The build phases (Phase 0 to Phase 15), each with copy-paste prompts
7. Keyboard-only specification
8. Voucher export matrix
9. GST and statutory specification
10. Switching from Tally: the smooth-transition plan
11. Accountant's golden tests (you are the domain expert)
12. Release checklist
13. Git survival cheat-sheet
14. When you are stuck

---

# 1. Read this first

- You do **not** need to understand the code. You need to (a) give one clear task at a time, (b) click through the result, and (c) save a Git commit only if it works.
- Every phase below has **tasks**. Each task has a **Prompt** (copy it into DeepSeek), a **You check** list (what you click/see to verify), and a **Commit message**.
- Do the phases **in order**. Later phases depend on earlier ones. The most tempting mistake is to jump to GST or Tally import before the foundation (Phases 0 to 3) is solid.
- Anything in this plan marked **[VERIFY]** is a rule or number I could not confirm for today's date (for example GST rates or portal formats). Do not let the AI guess these. Check them with your CA or the official source.
- Use **dummy data only** while building. DeepSeek's servers are outside India. Never paste real customer names, GSTINs, bank details, or real books into it.
- **Companion file:** `LekhaPro_Chart_of_Accounts_and_ICAI_Formats.md` is the detailed specification for default account groups, ledgers per entity type (proprietorship, partnership) and the ICAI financial-statement format. It is used in Phase 5 and again in Phase 8 and Phase 12.
- Do not copy Tally's name, logo, or exact screen artwork. Matching keyboard shortcuts, report names, and the Tally XML interchange format is fine. Taking Tally's software apart to copy it is not what this plan does, and it is not needed.

---

# 2. What I found in your current code (honest audit)

You have made real progress. A working prototype with a gateway menu, function-key ribbon, vouchers, reports, GST print, Tally XML export, and plugin toggles is a good start.

## 2.1 What is good (keep it)

| Good thing | Where |
|---|---|
| Money is stored as whole **paise** (integers) | `types/index.ts`, `services/accounting.ts` |
| A real **Debit = Credit check** exists | `validateDoubleEntry()` in `accounting.ts` |
| **CGST/SGST vs IGST** decision exists | `calculateGst()` |
| Tally-style **function key ribbon**, gateway menu, Alt+G search | `layout/`, `KeyboardManager.tsx` |
| Tax invoice and thermal receipt **print** screens | `components/print/` |
| **Tally XML export** and a migration screen | `services/tallyXml.ts`, `TallyMigrationView.tsx` |
| Plugin **on/off settings** | `PluginsView.tsx`, `PluginSettings` |
| Audit log type exists | `AuditLog` |

## 2.2 What is risky or missing (this is why the plan starts with the foundation)

| # | Finding | Why it matters | Fixed in |
|---|---|---|---|
| 1 | **All data is stored as one big JSON in browser `localStorage`/IndexedDB** (`storage.ts`). Every save rewrites the *entire* database. | localStorage has a small size limit (about 5 MB in most browsers). A growing business will hit it and **silently lose data**. A crash mid-write can corrupt everything. Real accounting software needs a real database. | Phase 3 |
| 2 | **No per-company isolation.** All companies sit in one blob. "Switch company" just re-orders the array (`switchCompany`), and the active company is always `companies[0]`. | Your PRD asks for isolated company files. Today a bug can mix one company's data into another's. | Phase 3 |
| 3 | **No login and no roles.** I found no login, password, or role code at all. | Operator vs Admin restrictions in your PRD do not exist yet. | Phase 9 |
| 4 | **Opening a report replaces the dashboard.** There is a single `activeView`, so only one screen exists at a time. | This is exactly the problem you described. You need a tab system. | Phase 2 |
| 5 | **Voucher numbers use `Math.random()`** (`VoucherModal.tsx`). | Random numbers can **duplicate** and are not sequential. GST requires unique, sequential-style invoice numbers per financial year. This is a serious bug for compliance. | Phase 6 |
| 6 | **Deleting a voucher erases it for good** (`deleteVoucher` filters it out). | Accounting software must not let the past disappear. It should cancel with an audit trail, and respect period locks. | Phase 3, 9 |
| 7 | **No Stock Groups, Categories, Godowns, or sub-groups for stock.** The only grouping is for accounts. | You said stock grouping and sub-grouping are missing. Confirmed. | Phase 5 |
| 8 | **Only 6 voucher types** (Contra, Payment, Receipt, Journal, Sales, Purchase). No Credit Note, Debit Note, or Stock Journal. | Credit/Debit Notes are essential for GST. | Phase 6 |
| 9 | **Only 18 account groups** are seeded. Tally has **28** standard groups. | Missing groups (for example Suspense, Provisions, Reserves & Surplus, Secured/Unsecured Loans, Deposits). Tally import will not map cleanly. | Phase 5 |
| 10 | **No GST JSON export at all.** There is only an on-screen "GST Summary". | No GSTR-1, GSTR-3B, e-invoice, or e-way bill JSON. | Phase 11 |
| 11 | **Keyboard coverage is thin.** Shortcuts found: Alt+G, Alt+C, F2, F4 to F9, F11, Esc. Missing from the PRD: F3, F12, Ctrl+H. There is no grid navigation or list navigation. | You want the software to be fully usable with only the keyboard. | Phase 4 |
| 12 | **Quantity uses floating-point** (`parseFloat`). | Stock quantities like 0.1 + 0.2 produce rounding drift. Store quantity as integer thousandths. | Phase 3 |
| 13 | **No automated tests.** There is no `tests` folder or test tool. | Without tests, every AI change can silently break your accounting. | Phase 0 |
| 14 | **Giant files.** `VoucherModal.tsx` is 1,048 lines, `AppContext.tsx` and `DashboardView.tsx` are also large. | AI coding tools get confused and make mistakes in files this big. | Phase 1 |
| 15 | **Not yet an installable app.** The launcher is `LekhaPro-Windows.bat`, which needs Node.js installed and runs `npx electron`. There is no installer (`electron-builder`). | Your PRD says installable `.exe`. | Phase 14 (a test install is done early, in Phase 0) |
| 16 | **Leftover web-app files** (`public/sw.js`, `manifest.json`). | A service worker can cache old code inside an Electron app and cause confusing behavior. | Phase 1 |
| 17 | **Backup is a browser-style file download** of the whole JSON. | There is no integrity check, no automatic backup, and no restore safety. | Phase 14 |
| 18 | **Fixed GST rates 0/5/12/18/28 are hard-coded** in the UI. | GST rates change. India's GST Council rationalised the slabs in September 2025 (mainly 5% and 18%, plus a higher rate for certain goods). **[VERIFY]** the current rates and effective dates with your CA. The app must treat rates as editable data with effective dates, not fixed code. | Phase 11 |
| 19 | **Per-half GST rounding.** `calculateGst()` rounds CGST and SGST separately. | In rare odd-paise cases CGST + SGST may differ by 1 paisa from the total tax. Decide the rule with your CA and test it. | Phase 11 |

## 2.3 The big decision

**Keep the screens. Replace the foundation.** The look-and-feel work you did (gateway menu, ribbon, print layouts, report screens) is reusable. The storage layer and posting logic must be rebuilt on a real database *before* you add more features. If you keep stacking features on `localStorage`, you will eventually lose someone's accounting data.

---

# 3. Decisions already made for you

You do not need to debate these. They are chosen for reliability and for how well AI tools handle them.

| Topic | Decision | Plain-English reason |
|---|---|---|
| App shell | **Electron** (already in your project) | Gives a real Windows installer. Mac later. |
| UI | **React + TypeScript + Tailwind** (already in your project) | Keep it. |
| Database | **SQLite via `better-sqlite3`**, running in Electron's main process | One file per company. A crash cannot half-write a transaction. Backup = safe copy of one file. |
| Company files | `Documents/LekhaPro/companies/<name>.lekha` (this is a SQLite file) | Isolated companies, as in your PRD. |
| App-level data | A small `app.db`: users, company list, settings | Login works before any company opens. |
| Money | **Integer paise** everywhere | No decimals, ever. |
| Quantity | **Integer thousandths** (`qty_milli`; 2.5 kg is stored as 2500) | No decimal drift. |
| Dates | Text `YYYY-MM-DD` | Simple and sortable. |
| Tests | **Vitest** | Runs the accountant's scenarios automatically. |
| Excel export | **exceljs** | Multi-sheet `.xlsx`. |
| PDF export | Electron's built-in `printToPDF` | No extra library. |
| Charts (dashboard) | **recharts** | Simple and well known. |
| Installer | **electron-builder** (NSIS for Windows) | Produces a real `Setup.exe`. |
| Password hashing | Node `crypto.scrypt` | Built in. No plain-text passwords. |
| Backup file | `.lekhabak` = a zipped, integrity-checked copy of the company file | Pen-drive friendly. |

**If `better-sqlite3` gives you installation errors** (this is the most common snag, because it is a native module), tell the AI: *"Use `electron-builder install-app-deps` / `@electron/rebuild` to rebuild better-sqlite3 for Electron."* If that still fails, the fallback is `sql.js` (pure WebAssembly SQLite), which has no native build step but needs careful save logic. Ask the AI to explain the trade-off before switching.

---

# 4. The rules file to give your AI (`AGENTS.md`)

Create a file called `AGENTS.md` in the project's root folder and paste the text below. If your DeepSeek harness reads a different rules filename (such as `CLAUDE.md`, `.cursorrules`, or similar), copy the same text there as well. If your harness reads no rules file, paste this at the start of every session.

```markdown
# LekhaPro: rules for the AI (read before every task)

## What this is
Offline Windows desktop accounting software for Indian small businesses.
Tally-style keyboard-first workflow. Stack: Electron + React + TypeScript + Tailwind + SQLite (better-sqlite3) + Vitest.
The owner is an accountant with NO coding knowledge. Explain everything in plain English. Never assume I know a technical term.

## Money and numbers (never break these)
1. All money is an INTEGER number of paise. Never use floating point for money.
2. All quantities are INTEGER thousandths (qty_milli). 2.5 kg = 2500.
3. Rupee display strings are made ONLY by the formatter in src/utils/formatters.ts.
4. Rounding rule is written in docs/DECISIONS.md. Do not invent your own.

## Accounting rules
5. Every voucher must satisfy Total Debit == Total Credit, checked in code AND inside one database transaction.
6. Posted vouchers are never physically deleted. Use cancel/void + audit log.
7. All database writes go through the engine in electron/engine/*. The React screens must NEVER write data directly.
8. No data in localStorage. SQLite only.
9. Changing a posted voucher, ledger, or stock item writes an audit_log row.

## Code habits
10. Keep every file under 300 lines. If bigger, split it.
11. One task at a time. Do not touch files outside the task. Do not "improve" other things.
12. Do not add any new library without asking me first and explaining why.
13. Every function in electron/engine/* must have a Vitest test.
14. Before saying "done": run `npm run test` and `npm run build`, and report both results honestly. If something fails, say so. Never claim success you did not verify.

## UI rules
15. Keyboard-first: every screen must be fully usable without a mouse. Mouse must also work.
16. Every report, list, voucher form, and master opens in its own TAB. The Home (dashboard) tab is pinned and never closes.
17. Shortcuts are defined in ONE file: src/shortcuts/shortcutMap.ts. Never hard-code a key elsewhere.
18. Follow Tally's field order and shortcut meanings unless docs/DECISIONS.md says otherwise.
19. Do not use the Tally name or logo in the app.

## At the end of every task, tell me
- What you changed (plain English, 5 lines max)
- Exactly what I should click to verify
- Test results
- A suggested one-line Git commit message
```

Also create two empty notes files now:
- `docs/DECISIONS.md`: every rule we agree on (rounding, numbering, GST rates).
- `docs/BACKLOG.md`: every new idea goes here, **not** into the current task.

---

# 5. How to work with DeepSeek, step by step

## 5.1 The task prompt template (use this for everything)

```text
Read AGENTS.md first.

TASK: <one single thing, in one sentence>

CONTEXT: <why, in plain words, from an accountant's view>

FILES YOU MAY CHANGE: <list, or "you decide, but tell me first">
DO NOT TOUCH: everything else.

ACCEPTANCE TEST (what must be true when done):
- <example with real numbers and expected result>

First give me a plan in at most 10 lines and WAIT for me to say "go".
After I say go, build it, run npm run test and npm run build, and tell me
(1) what changed, (2) what I should click to verify, (3) test results.
```

## 5.2 Habits that keep a non-coder safe

1. **Plan first, then "go".** Never let the AI start writing before you have seen the plan.
2. **One task per session.** Weaker or cheaper models lose the thread in long chats. Start a fresh chat for each task and let `AGENTS.md` carry the memory.
3. **Keep files small.** If the AI says a file is getting long, ask it to split it before continuing.
4. **You run the app.** After each task, open it (`npm run desktop`) and click through the "You check" list. A passing test is not a substitute for seeing it work.
5. **Commit only when it works.** If it does not work, undo with `git restore .` (see Section 13) and re-try with a smaller task.
6. **Never accept "I fixed everything".** Ask: *"Show me the test output."*
7. **Ask "why" in plain words** whenever you do not understand: *"Explain this like I am an accountant, not a programmer."*
8. **A weekly review prompt** (every Friday): *"Review the whole project for: floating-point money, missing database transactions, direct database writes from screens, permission holes, and files over 300 lines. Do not change anything, only report."*
9. **Update `docs/DECISIONS.md`** whenever you and the AI agree on a rule.

## 5.3 Daily routine (2 to 3 hours)

1. Open the project in your editor and open a **fresh AI chat**.
2. Pick the **next unchecked task** from Section 6.
3. Paste the template with the task's prompt. Read the plan. Say "go".
4. Run the app. Do the **You check** list.
5. Works? `git add .` then `git commit -m "<message>"`. Tick the box in this file.
6. Doesn't work after two tries? `git restore .`, then split the task into a smaller one.
7. Write one line in `docs/BACKLOG.md` for any new idea. Do not act on it today.

## 5.4 Realistic timeline (2 to 3 focused hours per day)

| Phase | What | Rough time |
|---|---|---|
| 0 | Safety net, tests, first installer | 1 week |
| 1 | Tidy the code | 1 to 2 weeks |
| 2 | Tabs and new dashboard | 1 to 2 weeks |
| 3 | Real database | 3 to 4 weeks |
| 4 | Keyboard-first | 2 to 3 weeks |
| 5 | Masters and stock grouping | 3 weeks |
| 6 | Complete vouchers | 4 weeks |
| 7 | Inventory engine | 3 weeks |
| 8 | Reports | 3 weeks |
| 9 | Login, roles, audit, locks | 2 weeks |
| 10 | Exports | 3 weeks |
| 11 | GST and statutory | 6 to 8 weeks |
| 12 | Tally import | 4 weeks |
| 13 | Plugins (F11) | 2 weeks |
| 14 | Backup and installer | 2 to 3 weeks |
| 15 | Beta with real books | 6+ weeks |

**Total: about 10 to 14 months at this pace.** Phases 0 to 8 give you a genuinely usable Tally-style core. If something promises this in a few weeks, it is a demo, not accounting software.

---

# 6. The build phases

Legend: `[ ]` = not done, `[x]` = done. Tick them as you go.
Each task's **Prompt** goes into the "TASK" line of the template in Section 5.1.

---

## PHASE 0: Safety net (do this before anything else)

**Goal:** be able to undo any mistake, prove the app runs, and prove an installer can be built.

### [ ] Task 0.1: Backup and Git
- **Do it yourself (no AI):** copy the whole project folder somewhere safe and name it `LekhaPro_prototype_backup`. Then in the project folder run `git init`, `git add .`, `git commit -m "prototype v0.1 baseline"`. Create a free GitHub account and a **private** repository, and push to it so a copy lives online.
- **Prompt (for the AI):** "Create a proper `.gitignore` for a Node/Electron project (ignore `node_modules`, `dist`, `release`, `*.lekha`, `*.lekhabak`, `.env`). Do not change anything else."
- **You check:** `git status` shows a clean folder after you commit.
- **Commit:** `Add gitignore`

### [ ] Task 0.2: Prove the prototype runs
- **Prompt:** "Explain, step by step for a beginner, how to run this project on Windows (`npm install`, then `npm run start`). Do not change any code. Then list every screen you can find in the app and what each one does, in a table."
- **You check:** the app opens. Make a written list in `docs/CURRENT_STATE.md` of what works and what is broken. This is your baseline.
- **Commit:** `Document current state`

### [ ] Task 0.3: Add the rules and notes files
- **Prompt:** "Create `AGENTS.md` with exactly the text I will paste, plus empty `docs/DECISIONS.md` and `docs/BACKLOG.md`." (Paste Section 4.)
- **You check:** the three files exist.
- **Commit:** `Add AI rules and notes files`

### [ ] Task 0.4: Add the test tool
- **Prompt:** "Add Vitest. Add `npm run test`. Write the first tests for `validateDoubleEntry()` and `calculateGst()` in `src/services/accounting.ts`: balanced entry passes, unbalanced entry fails by 1 paisa, intra-state 18% on 10,000 rupees gives CGST 900 and SGST 900, inter-state gives IGST 1,800. Do not change the accounting code."
- **You check:** `npm run test` shows all green.
- **Commit:** `Add Vitest and first accounting tests`

### [ ] Task 0.5: Prove an installer can be built (early, to remove the biggest surprise)
- **Prompt:** "Add `electron-builder` configured to make a Windows NSIS installer named LekhaPro-Setup. Add `npm run dist`. App id `com.lekhapro.app`. The installed app must load the built `dist/index.html` and must not need Node.js installed. Explain every step in plain English."
- **You check:** a `release/LekhaPro-Setup-x.y.z.exe` appears. Install it on your own PC, open it from the Start menu, and uninstall it. (Windows may show a "SmartScreen" warning because the installer is unsigned. This is normal for now. See Phase 14.)
- **Commit:** `Add Windows installer build`

---

## PHASE 1: Tidy the code (no new features)

**Goal:** make the code small enough for the AI to handle safely. **The app must behave exactly the same afterwards.** This is the "clean the kitchen before cooking" phase.

### [ ] Task 1.1: Split `VoucherModal.tsx` (1,048 lines)
- **Prompt:** "Split `src/components/vouchers/VoucherModal.tsx` into smaller files under `src/components/vouchers/`: a header (date, number, party), a ledger-lines grid, a stock-lines grid, the guided-mode buckets, a totals panel, and a hook `useVoucherForm.ts` holding the state and calculations. Every file must be under 300 lines. Behavior must be identical. Do not add features."
- **You check:** create one Sales voucher with stock, one Receipt, and one Journal. Compare totals with before.
- **Commit:** `Refactor: split VoucherModal`

### [ ] Task 1.2: Split `AppContext.tsx`
- **Prompt:** "Split `AppContext.tsx` into separate pieces: data (companies, ledgers, stock, vouchers), UI state (which modal is open), and settings. Keep the same behavior. Files under 300 lines."
- **You check:** all screens still open; a voucher still saves.
- **Commit:** `Refactor: split AppContext`

### [ ] Task 1.3: Split `DashboardView.tsx` and any other file over 300 lines
- **Prompt:** "List every file in `src/` over 300 lines. Split each into logical smaller files without changing behavior."
- **You check:** the dashboard looks identical.
- **Commit:** `Refactor: split large files`

### [ ] Task 1.4: Remove web-app leftovers
- **Prompt:** "Remove the service worker (`public/sw.js`) and PWA manifest and any code registering them. This is a desktop app, not a website. Explain why this is safe."
- **You check:** app still opens; no errors in the developer console (Ctrl+Shift+I).
- **Commit:** `Remove PWA leftovers`

---

## PHASE 2: Tabs and a better dashboard (your most-wanted visible win)

**Goal:** opening anything creates a **new tab**; the dashboard stays alive in a pinned **Home** tab.

### [ ] Task 2.1: Build the tab system
- **Prompt:** "Replace the single `activeView` with a tab manager. Rules: (1) a pinned 'Home' tab shows the dashboard and can never be closed; (2) opening any report, list, master or voucher creates a new tab, or focuses the existing tab if that same screen is already open; (3) tabs show a title and a close (x) button; (4) closing a tab returns to the previous tab. The existing right-side gateway menu and function-key ribbon stay. Add a tab bar under the top bar."
- **You check:** open Day Book, then Trial Balance. Both are tabs. Click Home: the dashboard is still there with its data. Close a tab: you go back to the one before.
- **Commit:** `Add workspace tabs`

### [ ] Task 2.2: Tab keyboard shortcuts
- **Prompt:** "Add: Ctrl+Tab next tab, Ctrl+Shift+Tab previous tab, Ctrl+W close tab, Alt+1 to Alt+9 jump to tab number, Alt+0 jump to Home. Put them in `src/shortcuts/shortcutMap.ts`, a single file that defines all shortcuts. Add them to the shortcuts help window."
- **You check:** all work with keyboard only.
- **Commit:** `Add tab shortcuts`

### [ ] Task 2.3: Voucher entry as a tab, with draft protection
- **Prompt:** "Voucher entry opens in its own tab (not a pop-up covering everything). Each voucher tab keeps its own half-typed draft. Closing a tab with unsaved changes asks 'Discard changes?' (Yes/No, answerable by keyboard). After saving, offer 'New voucher of same type' (press Enter) or 'Close' (press Esc)."
- **You check:** start a Sales voucher, switch to Day Book to look something up, come back. Your draft is still there.
- **Commit:** `Vouchers open in tabs with drafts`

### [ ] Task 2.4: Dashboard v2
- **Prompt:** "Redesign the Home dashboard. Use only data that already exists. Widgets: (a) Cash and Bank balances, (b) Receivables and Payables totals with 'oldest overdue' hint, (c) This month's Sales and Purchases with a small bar chart (recharts), (d) Top 5 debtors and Top 5 creditors, (e) Low-stock items list, (f) GST payable this month (output minus input), (g) Quick-action cards: + Cash Sale, + Credit Invoice, + Purchase, + Receive Money, + Pay Supplier. A period selector (This Month / This Quarter / This FY / Custom). Clicking any widget opens the matching report **in a new tab**. Everything reachable by Tab and Enter."
- **You check:** clicking 'Receivables' opens the outstanding report in a new tab and the Home tab remains.
- **Commit:** `Dashboard v2`

---

## PHASE 3: The real database (the most important phase)

**Goal:** replace `localStorage` with SQLite files, one per company, with every posting inside a transaction. **Do not rush this. Do not add features in this phase.**

### [ ] Task 3.1: Decide and write the table design (design only, no code)
- **Prompt:** "Design the SQLite schema and write it to `docs/SCHEMA.md` and `electron/migrations/001_init.sql`. Do not write app code yet. Money columns are INTEGER paise, quantities INTEGER thousandths. Per-company file tables: `account_groups`, `ledgers`, `units`, `stock_groups`, `stock_categories`, `godowns`, `stock_items`, `voucher_types`, `vouchers`, `voucher_entries`, `stock_movements`, `bill_references`, `audit_log`, `settings`. App-level file (`app.db`): `users`, `companies` (name, file path, last opened), `app_settings`. Include foreign keys, indexes on date/ledger/voucher, and `PRAGMA user_version` migration numbering. Explain each table in one plain-English line."
- **You check:** read the plain-English table list. Does it match how you think about accounting (voucher has many lines, line points to a ledger, group has parent group)? Fix anything that looks wrong **now**, because changing it later is painful.
- **Commit:** `Add database design`

### [ ] Task 3.2: Database layer in the main process
- **Prompt:** "Add `better-sqlite3`. Create `electron/db/` that opens/creates a company file, enables `PRAGMA foreign_keys=ON` and `journal_mode=WAL`, and runs numbered migrations. Before running any migration on an existing file, make an automatic timestamped backup copy. Expose a narrow, typed API through the preload script (React can call named functions only, never raw SQL). Add tests that create a temporary database."
- **You check:** `npm run test` passes; creating a new company makes a `.lekha` file in `Documents/LekhaPro/companies`.
- **Commit:** `Add SQLite layer`

### [ ] Task 3.3: The posting engine (the heart of the software)
- **Prompt:** "Create `electron/engine/postVoucher.ts`. In ONE database transaction it must: reject unless total debit equals total credit; reject if the date is outside the financial year or in a locked period; assign the next voucher number for that voucher type and financial year (no random numbers, no duplicates); insert the voucher and its lines; insert stock movements for stock lines; write an audit log row. If anything fails, nothing is saved. Add `cancelVoucher` (soft delete; reports ignore it; audit log keeps it) and `editVoucher` (writes before/after to the audit log). Write tests for every rule."
- **You check:** tests green, including: unbalanced voucher saves nothing; two vouchers in a row get consecutive numbers; a cancelled voucher disappears from reports but stays in the audit log.
- **Commit:** `Add posting engine with tests`

### [ ] Task 3.4: Move calculations to the engine
- **Prompt:** "Move ledger balances, trial balance, P&L, balance sheet and stock calculations out of the React screens into `electron/engine/reports/`. They must read from SQLite using SQL (SUMs grouped by ledger), not by loading every voucher into memory. Keep the existing formulas but add tests with my golden scenarios from Section 11."
- **You check:** Trial Balance totals match on both sides to the paisa for the demo company.
- **Commit:** `Move reports to engine`

### [ ] Task 3.5: Connect the screens to the new database
- **Prompt:** "Connect the existing screens to the database API from the preload script. Remove all `localStorage` and IndexedDB data storage (`src/services/storage.ts`). Seed the demo company into SQLite on first run. Companies list comes from `app.db`. Switching company opens that company's own file; it must not reorder an array."
- **You check:** create two companies with different vouchers. Switch back and forth. Neither shows the other's data. Close and reopen the app: data is still there.
- **Commit:** `Switch app to SQLite`

### [ ] Task 3.6: Quantity as integers
- **Prompt:** "Replace floating-point quantity handling (`parseFloat`) with integer thousandths everywhere. Add input helpers that parse '2.5' to 2500 and show 2500 as '2.5' using the unit's decimal places. Add tests: 0.1 + 0.2 kg equals exactly 0.3 kg."
- **You check:** enter 2.5 kg, see 2.5 everywhere. Run the stock report.
- **Commit:** `Integer quantities`

---

## PHASE 4: Keyboard-first (Tally parity)

**Goal:** a Tally operator never needs the mouse. The full shortcut list is in Section 7.

### [ ] Task 4.1: One shortcut registry
- **Prompt:** "Build `src/shortcuts/shortcutMap.ts` as the single place where every shortcut is defined (key, action, scope: global/list/voucher/report). A hook `useShortcut` registers handlers per screen. A help window (F1 or Ctrl+/) lists shortcuts for the current screen. Detect conflicts and show a warning in the developer console. Do not add new shortcuts yet; move the existing ones."
- **You check:** all existing shortcuts still work. F1 shows the list.
- **Commit:** `Central shortcut registry`

### [ ] Task 4.2: Reusable list navigation
- **Prompt:** "Create one reusable `KeyboardList` component used by the gateway menu, master lists, and reports: Up/Down moves, PageUp/PageDown jumps, Home/End, Enter opens or drills down, Esc goes back, typing letters filters or jumps to the matching row, and the selected row is always scrolled into view. Replace the lists in the app with it."
- **You check:** open Trial Balance, use only Up/Down/Enter/Esc to drill into a ledger.
- **Commit:** `Reusable keyboard list`

### [ ] Task 4.3: Reusable voucher grid navigation
- **Prompt:** "Create a `useGridNavigation` hook for voucher line grids: Enter moves to the next field and then the next row; at the last field of the last line a new row appears; Esc steps back one field; Ctrl+A saves; Alt+D deletes the current line; Alt+C creates a new ledger or stock item on the fly (opens a mini form, returns to the same field with the new item selected). Fields that are drop-downs open when typed into, and filter as you type, with Enter to select."
- **You check:** pass a complete Sales voucher using only the keyboard.
- **Commit:** `Keyboard grid for vouchers`

### [ ] Task 4.4: Missing PRD shortcuts
- **Prompt:** "Add F3 (select company), F12 (configure), Ctrl+H (toggle Guided/Classic mode), Alt+P (print), Alt+E (export), Alt+2 (duplicate voucher), Alt+X (cancel voucher), Ctrl+Q (quit with confirmation). Each must be added to `shortcutMap.ts` and the help window."
- **You check:** use each one. Wrong ones go to `BACKLOG.md`, not into code.
- **Commit:** `Add remaining shortcuts`

### [ ] Task 4.5: The "mouse unplugged" test
- **You (no AI):** unplug the mouse (or cover the trackpad). Using only the keyboard, do: create a ledger, pass a payment, a sale with stock, view Trial Balance, drill to a voucher, export it, close the tab. Write every place you got stuck in `docs/BACKLOG.md` and fix them one by one as small tasks.

---

## PHASE 5: Masters complete (stock grouping and sub-grouping included)

### [ ] Task 5.1: Chart of accounts, entity types and ICAI statement mapping (use the companion file)
This task is now a full sub-project. **Do Tasks A1 to A11 in the companion file `LekhaPro_Chart_of_Accounts_and_ICAI_Formats.md`** (save it in your project as `docs/CHART_OF_ACCOUNTS_ICAI.md`). It covers: the 28 standard groups, the new-company wizard (Proprietorship / Partnership), default groups and ledgers per entity type, and the link from every group and ledger to the ICAI financial-statement line. The key rule: **when the user picks the entity type, the chart of accounts and the ICAI statement format attach and link automatically** (companion file, Section 3A). Do not start Task 5.2 until A1 to A9 are done and golden scenario A passes.
- **You check:** a new proprietorship and a new two-partner firm each show the correct groups and ledgers, and the ICAI Balance Sheet balances.
- **Commit:** one commit per A-task.

### [ ] Task 5.2: Group and ledger management
- **Prompt:** "Create, alter and delete account groups (with unlimited nesting) and ledgers. Rules: cannot delete a ledger or group that has vouchers or children; changing a ledger's group updates reports; opening balance can be edited only if no vouchers exist before the books-beginning date or with a warning. Ledger form fields: name, alias, under group, opening balance Dr/Cr, GSTIN (validated), state, address, phone, email, credit period, credit limit, bank details. Add a 'Group Summary' tree view."
- **You check:** create a group under Sundry Debtors, a ledger under it, try deleting each after posting a voucher (it must refuse).
- **Commit:** `Group and ledger management`

### [ ] Task 5.3: Stock Groups with sub-groups (tree)
- **Prompt:** "Add Stock Groups with unlimited nesting (for example Electronics → Mobiles → Smartphones), shown as a tree. Create, alter, delete (not if items exist). Stock items sit under a stock group. In the item list, show the tree with expand/collapse by keyboard (Right arrow expands, Left collapses)."
- **You check:** build a 3-level tree, put items in the lowest level.
- **Commit:** `Stock groups tree`

### [ ] Task 5.4: Stock Categories, Units, Godowns
- **Prompt:** "Add Stock Categories (an alternate grouping), Units of Measure (simple units like Nos/Kg, and compound units like 1 Box = 12 Nos), and Godowns/Locations (with a default 'Main Location'). Stock items can have opening stock per godown."
- **You check:** an item with a compound unit shows both in the stock report.
- **Commit:** `Categories, units, godowns`

### [ ] Task 5.5: Full Stock Item master
- **Prompt:** "Complete the stock item form: name, alias, under group, category, unit, alternate unit and conversion, HSN/SAC, GST rate (from rate table), taxability (taxable/exempt/nil-rated/non-GST), opening quantity/rate/value per godown, standard purchase and selling price, reorder level, minimum order quantity, part number, description, and optional batch and expiry flags. Quick-create (Alt+C) must still work from inside vouchers."
- **You check:** create an item inside a Sales voucher with Alt+C.
- **Commit:** `Complete stock item master`

### [ ] Task 5.6: Bulk create/alter, and master import from Excel
- **Prompt:** "Add 'Create multiple ledgers' and 'Create multiple stock items' grid screens, and an import from `.xlsx`/`.csv` template (provide a downloadable sample template). Show a preview of what will be created and which rows have errors before saving."
- **You check:** import 20 ledgers from a spreadsheet.
- **Commit:** `Bulk masters and Excel import`

---

## PHASE 6: Vouchers complete

### [ ] Task 6.1: Voucher type master and numbering
- **Prompt:** "Create a voucher-type master. Built-in types: Contra, Payment, Receipt, Journal, Sales, Purchase, Credit Note, Debit Note, Stock Journal. Let the user create sub-types (for example 'Cash Sales', 'Export Sales') with their own numbering. Each type has: automatic numbering by financial year with prefix/suffix (for example `INV/25-26/0001`), option to allow manual numbers, and numbering restart each financial year. GST invoice numbers must be at most 16 characters and unique per financial year **[VERIFY with CA]**. Show a warning for gaps in the series."
- **You check:** save 3 invoices, see 0001, 0002, 0003. Delete (cancel) the 2nd. The gap is flagged, not silently reused.
- **Commit:** `Voucher types and numbering`

### [ ] Task 6.2: Credit Note, Debit Note
- **Prompt:** "Add Credit Note (sales return) and Debit Note (purchase return). They reference the original invoice number and date, reverse the stock and tax correctly, and are listed separately for GST reporting. Add golden tests."
- **You check:** a credit note for part of an invoice reduces the party balance, stock goes back up, and GST output reduces.
- **Commit:** `Credit and debit notes`

### [ ] Task 6.3: Bill-wise tracking
- **Prompt:** "Add bill-wise details for ledgers under Sundry Debtors/Creditors: New Ref, Against Ref, Advance, On Account. A Receipt or Payment can be allocated against open bills. Add 'Bill-wise outstanding' with due dates and ageing (0-30, 31-60, 61-90, 90+)."
- **You check:** raise an invoice, receive part payment against it, outstanding shows the remainder.
- **Commit:** `Bill-wise tracking`

### [ ] Task 6.4: Stock Journal
- **Prompt:** "Add Stock Journal for transfers between godowns and for manufacturing-style consumption (items out, items in). It changes quantities and valuation but creates no accounting entry unless I ask for one."
- **You check:** move 10 pcs from Main to Shop godown, check the stock report by godown.
- **Commit:** `Stock journal`

### [ ] Task 6.5: Invoice features
- **Prompt:** "Improve Sales/Purchase invoice entry: per-item discount (percentage or amount), additional ledgers (freight, packing, round-off) with tax if required, narration per voucher, party details auto-filled from the ledger, reference number/date, buyer's order number, dispatch details (vehicle, transporter, distance for e-way), and invoice-level round-off to the nearest rupee as a separate line."
- **You check:** an invoice with discount and freight: tax is calculated on the correct base per your CA's rule.
- **Commit:** `Invoice features`

### [ ] Task 6.6: Voucher management
- **Prompt:** "Add: duplicate a voucher (Alt+2), cancel (Alt+X), edit with audit trail, search/filter vouchers by date, type, party, amount, narration, and 'Voucher register' per type with totals. Also add post-dated vouchers (flagged, excluded from balances until their date) and optional 'Optional voucher / Memo' type that doesn't affect books."
- **You check:** edit a voucher; the audit log shows before/after.
- **Commit:** `Voucher management`

### [ ] Task 6.7: Guided mode uses the same engine
- **Prompt:** "Make the Guided (beginner) mode a second front end on the same posting engine. The buckets/chips only produce the same debit/credit lines. Add plain-language labels: 'Money In' / 'Money Out' / 'Who paid?' / 'Who did you pay?'. Ctrl+H toggles. A voucher made in either mode must open correctly in the other."
- **You check:** create a payment in Guided mode and open it in Classic mode. The lines are correct.
- **Commit:** `Guided mode on shared engine`

---

## PHASE 7: Inventory engine

### [ ] Task 7.1: Stock valuation methods
- **Prompt:** "Implement stock valuation: Weighted Average (default) and FIFO, selectable per company in settings. Compute closing stock value and cost of goods sold from `stock_movements`. Add tests: buy 10 at Rs 100, buy 10 at Rs 120, sell 5. Weighted average cost is Rs 110 per unit, so cost of the 5 sold = Rs 550 and closing = 15 units worth Rs 1,650. FIFO: cost of 5 sold = Rs 500, closing = 5 units at Rs 100 + 10 units at Rs 120 = Rs 1,700."
- **You check:** both methods give the numbers above.
- **Commit:** `Stock valuation methods`

### [ ] Task 7.2: Stock reports
- **Prompt:** "Add Stock Summary (with group/sub-group drill-down: Group → Item → Monthly → Vouchers), Stock Item ledger (In, Out, Closing per voucher), Godown-wise summary, Stock Ageing, Reorder level report (items below minimum), and Movement analysis."
- **You check:** drill from group to a single voucher using only Enter and Esc.
- **Commit:** `Stock reports`

### [ ] Task 7.3: Negative stock and safeguards
- **Prompt:** "Add a company setting 'Allow negative stock' (default: warn). When a sale would take stock below zero, show a clear warning and (if disabled) block saving. Item with batch/expiry enabled prompts for batch details."
- **You check:** try to sell more than stock.
- **Commit:** `Negative stock control`

---

## PHASE 8: Reports complete

### [ ] Task 8.1: Period and drill-down for every report
- **Prompt:** "Every report supports F2 period selection (month, quarter, FY, custom) and Enter-to-drill-down: Group → Ledger → Monthly summary → Voucher → Edit. Esc steps back. Alt+P prints, Alt+E exports. Apply to Day Book, Trial Balance, P&L, Balance Sheet, Ledger, Group Summary."
- **You check:** from the Balance Sheet drill all the way to a voucher and back.
- **Commit:** `Report drill-down and period`

### [ ] Task 8.2: Books and registers
- **Prompt:** "Add Cash Book, Bank Book, Sales Register, Purchase Register, Journal Register, Credit/Debit Note Register, Outstanding Receivables and Payables with ageing, Ledger Outstandings, and Statement of Accounts (party statement you can print or share)."
- **You check:** party statement for one customer matches the ledger.
- **Commit:** `Books and registers`

### [ ] Task 8.3: Financial statements polish
- **Prompt:** "Make the Profit & Loss and Balance Sheet follow Tally's layout choices: vertical or horizontal, condensed or detailed, with opening and closing stock in the right places, and Net Profit carried to the Balance Sheet. Add Cash Flow and basic Ratio Analysis (current ratio, gross profit %, net profit %, debtor days, creditor days)."
- **You check:** compare with Tally for the same sample data. Totals equal to the paisa.
- **Commit:** `Financial statements`

### [ ] Task 8.4: Financial year close
- **Prompt:** "Add 'Close financial year' and 'Create next financial year in the same company': opening balances carry forward (including stock and bill-wise outstandings), profit and loss moves to Capital/Reserves per my choice, and the previous year becomes read-only unless unlocked by Admin."
- **You check:** next year's opening Trial Balance equals this year's closing.
- **Commit:** `Year-end close`

---

## PHASE 9: Login, roles, audit trail, period locks

### [ ] Task 9.1: Users and passwords
- **Prompt:** "Add offline user accounts stored in `app.db`. Passwords hashed with Node `crypto.scrypt` and a random salt per user (never stored in plain text). Startup login screen. First run creates the Admin. Roles: **Admin/Owner** (everything), **Operator** (pass vouchers, view stock and party balances; cannot delete or cancel past-period vouchers; cannot open Profit & Loss, Balance Sheet or settings), **Viewer** (read-only reports). Login is enforced in the main process, not only by hiding buttons in the screens."
- **You check:** log in as Operator and try to open P&L (refused) and to cancel an old voucher (refused). Check that the refusal is not just a hidden button: ask the AI to prove it with a test calling the engine directly.
- **Commit:** `Users and roles`

### [ ] Task 9.2: Password recovery without a server
- **Prompt:** "Add a recovery key shown once when the Admin account is created (the user must save it). Using the key resets the Admin password. Explain in plain words what happens if both password and key are lost."
- **You check:** reset the password using the key.
- **Commit:** `Recovery key`

### [ ] Task 9.3: Audit trail screen and period lock
- **Prompt:** "Add an Audit Trail screen (who, when, what, before and after) that cannot be edited or deleted by any user. Add 'Lock books up to date': vouchers on or before the lock date cannot be created, edited or cancelled unless the Admin unlocks (which is itself logged). Support per-user session timeout and auto-lock."
- **You check:** lock March; try to post a voucher dated in March (refused).
- **Commit:** `Audit trail and period lock`

---

## PHASE 10: Exports (every voucher type has its own output)

The matrix is in Section 8. Build in this order.

### [ ] Task 10.1: PDF for every voucher type
- **Prompt:** "Create printable PDF layouts using Electron `printToPDF` for each voucher type listed in Section 8 (Tax Invoice, Bill of Supply, Purchase Voucher, Payment Voucher, Receipt Voucher, Journal Voucher, Contra Voucher, Credit Note, Debit Note, Stock Journal). Each has the right title and fields, the company letterhead (logo optional), amount in words (Indian numbering: lakh, crore), and a signature block. A4 and thermal variants for invoices."
- **You check:** print one of each; check amount in words for ₹1,23,45,678.90.
- **Commit:** `Voucher PDFs`

### [ ] Task 10.2: Excel exports
- **Prompt:** "Using `exceljs`, add Export to Excel for every register and report, and a multi-sheet Audit Pack (Trial Balance, P&L, Balance Sheet, Day Book, Ledger-wise, Party outstanding, Stock summary, GST summary, HSN summary). Numbers must be real Excel numbers (not text) with the rupee format."
- **You check:** open in Excel; formulas like SUM work on the exported columns.
- **Commit:** `Excel exports`

### [ ] Task 10.3: Bulk and single export dialog (Alt+E)
- **Prompt:** "Alt+E opens one export dialog on any list, report or voucher: choose format (PDF / Excel / CSV / Tally XML / JSON where applicable), range, and file location. Remember the last folder."
- **You check:** export Sales vouchers for one month as PDF (one file, many pages) and Excel.
- **Commit:** `Export dialog`

### [ ] Task 10.4: Tally XML export per voucher type
- **Prompt:** "Review `tallyXml.ts`. Make it export every voucher type (including credit and debit notes and stock journal), ledgers, groups (with correct parents) and stock items with groups, units and godowns. Validate the output with tests. Do not guess Tally's tag names; use the structure in Tally's public integration documentation and a sample XML that I export from my own Tally."
- **You check:** import the file into **your own licensed Tally** and compare the Trial Balance. This is the real proof.
- **Commit:** `Tally XML export complete`

---

## PHASE 11: GST and statutory compliance (the riskiest phase; go slowly)

The full specification is in Section 9. **Check every rule marked [VERIFY] with your CA, and download the latest official schemas from the GST portal into `docs/gst/` before the AI writes any JSON.**

### [ ] Task 11.1: Editable tax-rate table and GSTIN validation
- **Prompt:** "Replace hard-coded GST rates with a `tax_rates` table (rate, cess, effective-from, effective-to, description). Items reference a rate; old invoices keep the rate they were made with. Add a GSTIN validator (15 characters: state code, PAN, entity number, 'Z', check character) with tests, and fill the state from the first two digits."
- **You check:** enter a valid and an invalid GSTIN.
- **Commit:** `Tax rate table and GSTIN`

### [ ] Task 11.2: Place of supply and tax type
- **Prompt:** "Implement place of supply for goods and services (default: goods = delivery location, services = recipient location, with overrides) and choose CGST+SGST vs IGST from it. Support: B2B, B2C, exports, SEZ, deemed exports, reverse charge, composition party, nil-rated, exempt, non-GST. Write the decisions into `docs/DECISIONS.md`."
- **You check:** a Karnataka seller selling to a Maharashtra party gets IGST; to a Karnataka party gets CGST+SGST.
- **Commit:** `Place of supply`

### [ ] Task 11.3: Invoice rules and rounding
- **Prompt:** "Enforce invoice rules: unique number per financial year per series, maximum 16 characters, allowed characters only **[VERIFY]**, date not before the previous invoice of the series (warn). Implement the rounding rule decided in `docs/DECISIONS.md`, including odd-paise CGST/SGST splits. Add tests for 20 numeric examples that I provide."
- **You check:** CGST + SGST always equals total tax, to the paisa.
- **Commit:** `Invoice rules and rounding`

### [ ] Task 11.4: Tax Invoice, Bill of Supply, Credit/Debit Note formats
- **Prompt:** "Finish the invoice print layouts to include all mandatory GST invoice fields **[VERIFY with CA]**: supplier and recipient GSTIN, address, place of supply, HSN/SAC, taxable value, rate, tax amount by head, total in words, reverse charge flag, signature, and bank details. Credit/Debit Notes show the original invoice reference."
- **You check:** a CA compares the print with a sample invoice.
- **Commit:** `GST invoice layouts`

### [ ] Task 11.5: GSTR-1 data and JSON
- **Prompt:** "Build the GSTR-1 sections from vouchers: B2B, B2CL, B2CS, CDNR/CDNUR, exports, nil/exempt/non-GST supplies, HSN summary, document series issued. Then generate the offline-upload JSON **exactly matching the official schema file in `docs/gst/`**, validated with a JSON-schema library. Show a preview and a mismatch report (vouchers that are missing GSTIN, HSN, place of supply, etc.) *before* generating the file."
- **You check:** upload the JSON to the **GST offline tool** or portal. The portal accepting your file is the only real proof. Do this with a CA and sample data first.
- **Commit:** `GSTR-1 JSON`

### [ ] Task 11.6: GSTR-3B summary and JSON
- **Prompt:** "Build GSTR-3B tables from vouchers (outward supplies, reverse charge, eligible ITC, exempt/nil inward, tax payable) with a drill-down to vouchers and a JSON export matching the official schema. ITC rules are complex: show a warning for items needing a CA's decision (blocked credits, reversals)."
- **You check:** tie GSTR-3B totals to the GST ledgers in the Trial Balance.
- **Commit:** `GSTR-3B`

### [ ] Task 11.7: E-invoice and e-way bill JSON
- **Prompt:** "Generate the e-invoice request JSON for upload to the Invoice Registration Portal and e-way bill bulk-upload JSON, from the official schemas. The app is offline, so it **cannot** register invoices itself: add 'Import IRP response' to store the IRN and signed QR and print the QR on the invoice. Explain this limitation in the UI."
- **You check:** a CA uploads a sample file on the official site or sandbox.
- **Commit:** `E-invoice and e-way JSON`

### [ ] Task 11.8: Other statutory basics (keep small)
- **Prompt:** "Add TDS payable/receivable ledger handling with a TDS outstanding report grouped by section, an advance-tax ledger, and a PF/ESI/professional-tax payable ledger set. Do not build payroll or TDS return filing now; put those in `BACKLOG.md`."
- **You check:** a TDS outstanding report by section.
- **Commit:** `TDS basics`

---

## PHASE 12: Switching from Tally (smooth migration)

### [ ] Task 12.1: Tally XML import: masters
- **Prompt:** "Build the importer for Tally's exported **Masters** XML (groups with parents, ledgers with opening balances and GST details, stock groups, categories, units, godowns, stock items). Read-only parse first, then show a preview: counts of new/updated/skipped, plus a list of problems. Never touch the existing company until I confirm; import into a **new** company file. Map Tally's groups to LekhaPro's groups by name and parent; unknown groups are created under the correct primary group."
- **You check:** export from your own Tally (with dummy data), import, and compare counts and opening balances.
- **Commit:** `Tally masters import`

### [ ] Task 12.2: Tally XML import: vouchers
- **Prompt:** "Import all voucher types from Tally's **Day Book / vouchers** XML: lines, bill allocations, stock/inventory entries, GST details, narration, original voucher numbers and dates. Vouchers that fail validation (for example unbalanced) go into an 'Import problems' list, not silently dropped. After import, show a reconciliation screen: Trial Balance totals, stock value and party outstanding."
- **You check:** import a real month from Tally. Compare Trial Balance, outstanding and stock to the paisa.
- **Commit:** `Tally vouchers import`

### [ ] Task 12.3: Tally look-alike defaults
- **Prompt:** "Make Classic mode the default for imported Tally companies. Add a 'Tally Shortcut Cheat Sheet' screen (F1) listing Tally key → LekhaPro key (they should be the same wherever possible). Add report names identical to Tally's (Day Book, Ledger Vouchers, Trial Balance, Profit & Loss A/c, Balance Sheet, Stock Summary)."
- **You check:** a Tally operator completes a payment, receipt and sale without help.
- **Commit:** `Tally-style defaults`

### [ ] Task 12.4: Parallel-run mode
- **Prompt:** "Add 'Compare with Tally' that takes a Tally Trial Balance export (XML or Excel) and shows ledger-by-ledger differences against LekhaPro."
- **You check:** it finds a deliberately changed ledger.
- **Commit:** `Tally comparison`

---

## PHASE 13: Plugins (the F11 store)

Keep it simple. Plugins are **built-in features behind switches**, not a public third-party system.

### [ ] Task 13.1: Plugin registry
- **Prompt:** "Create `src/plugins/registry.ts`: each plugin has id, name, description, default on/off, and extension points (extra voucher fields, extra print columns, menu items, report hooks). F11 shows the list with on/off toggles and saves per company. Turning a plugin off hides its fields but **never deletes its saved data**."
- **You check:** toggle a plugin on/off and see fields appear and vanish, with data kept.
- **Commit:** `Plugin registry`

### [ ] Task 13.2: First plugins (one at a time)
Build each as its own task, in this order: **Auto-backup**, **Thermal receipt printing**, **Custom columns (weight / dimensions)**, **Barcode label generator** (Code 128 labels printable), **E-way bill fields**, **WhatsApp share** (saves the PDF and opens a WhatsApp share link for the user to send; note it needs internet only at the moment of sending), **Audit trail view**. Each task prompt: "Build the <plugin> as a plugin in the registry. Off by default. Add tests for its data logic."
- **You check:** each plugin works when on and leaves no trace when off.

---

## PHASE 14: Backup, installer, release build

### [ ] Task 14.1: Real backup and restore
- **Prompt:** "Backup uses SQLite's backup API (safe while the app is open), then zips the company file with a small manifest (app version, date, company name, SHA-256 checksum) into a `.lekhabak` file. Restore verifies the checksum and runs `PRAGMA integrity_check`, **keeps the current file as a timestamped copy**, and only then replaces it. Never overwrite without a copy."
- **You check:** back up, delete a voucher, restore, voucher returns. Corrupt a backup file and see restore refuse.
- **Commit:** `Backup and restore`

### [ ] Task 14.2: Automatic backups
- **Prompt:** "Auto-backup on app close and every N minutes while open (default 30), keeping the last 30, to a folder the user chooses (for example a pen drive or a synced folder). Show the last backup time on screen and a red warning if no backup was made in 7 days."
- **You check:** close the app and see a new backup file.
- **Commit:** `Auto-backup`

### [ ] Task 14.3: Update path for database changes
- **Prompt:** "On every app start, check each company file's schema version. If older, make a backup copy, run the migrations, and run an integrity check. If a migration fails, restore the copy and show a plain-English message. Test by migrating files made by older versions of the app."
- **You check:** open a company file created in Phase 3 with the latest app.
- **Commit:** `Safe migrations`

### [ ] Task 14.4: Final installer
- **Prompt:** "Finish `electron-builder`: a Windows installer with Start-menu and desktop shortcuts, an uninstaller that **never deletes user data**, a custom icon, version number, and an About screen. Data folder: `Documents/LekhaPro`. Set up a GitHub Actions workflow that builds the installer on every release tag."
- **You check:** install on a clean computer (not your development PC).
- **Commit:** `Release installer`

### [ ] Task 14.5: Code signing and Mac (later)
- Unsigned installers trigger Windows SmartScreen warnings. Budget for a **code-signing certificate** before selling. Mac builds need a Mac or a cloud build, plus Apple signing. Treat both as a separate project after Windows works.

---

## PHASE 15: Beta with real books (do not skip)

### [ ] Task 15.1: Parallel run
For **one full month-end and one quarter-end**, keep the books in both Tally and LekhaPro for a friendly business. Every week, compare: Trial Balance, party outstanding, stock value, GST totals. Record every difference in `docs/BETA_LOG.md`. Each difference becomes a bug task with a test that fails first, then passes.

### [ ] Task 15.2: Stress and recovery
- **Prompt:** "Create a test company with 50,000 vouchers and measure the speed of Day Book, Trial Balance, and voucher entry. Fix anything slower than 2 seconds. Then test: force-quit the app during a save, then reopen; check data is consistent."
- **You check:** no lost or half-saved vouchers.

### [ ] Task 15.3: Release checklist
Complete Section 12 before giving the software to any real business.

---

# 7. Keyboard-only specification

Everything here goes into `src/shortcuts/shortcutMap.ts`. Shortcuts marked **(T)** are the ones I know from Tally's keyboard conventions. **You are the Tally expert: check every one against your Tally and correct this table. Wrong ones go into DECISIONS.md.** Shortcuts without (T) are LekhaPro's own.

## 7.1 Global

| Key | Action |
|---|---|
| Alt+G (T) | Go To: search any ledger, report, voucher or item |
| F1 | Shortcut help for the current screen |
| F2 (T) | Change date or period |
| F3 (T) | Select company |
| F11 (T) | Features / Plugins |
| F12 (T) | Configure the current screen |
| Ctrl+H | Toggle Guided / Classic mode |
| Ctrl+Q (T) | Quit with confirmation |
| Esc (T) | Go back / cancel, always with a "Discard changes?" guard if needed |

## 7.2 Tabs

| Key | Action |
|---|---|
| Ctrl+Tab / Ctrl+Shift+Tab | Next / previous tab |
| Ctrl+W | Close tab |
| Alt+1 … Alt+9 | Jump to tab number |
| Alt+0 | Jump to Home |

## 7.3 Vouchers

| Key | Action |
|---|---|
| F4 / F5 / F6 / F7 / F8 / F9 (T) | Contra / Payment / Receipt / Journal / Sales / Purchase |
| Ctrl+F8 / Ctrl+F9 (T) | Credit Note / Debit Note **(verify with your Tally)** |
| Alt+F7 (T) | Stock Journal **(verify)** |
| Enter | Accept the field and move to the next |
| Esc | Step back one field |
| Ctrl+A (T) | Accept (save) the voucher |
| Alt+C (T) | Create a ledger or stock item on the fly |
| Alt+D (T) | Delete line / delete voucher (with confirmation) |
| Alt+X (T) | Cancel voucher |
| Alt+2 (T) | Duplicate voucher |
| Alt+P (T) | Print |
| Alt+E (T) | Export |
| Page Up / Page Down | Previous / next voucher |

## 7.4 Lists and reports

| Key | Action |
|---|---|
| Up / Down / PageUp / PageDown / Home / End | Move |
| Enter | Drill down: Group → Ledger → Month → Voucher |
| Esc | Back up one level |
| Type letters | Jump to or filter matching rows |
| Alt+F1 (T) | Detailed / Condensed view **(verify)** |
| Ctrl+F (T) | Find |
| Left / Right | Collapse / expand a tree row |

## 7.5 Rule for the AI

"A screen is not finished until every action on it can be done by keyboard, the focus is always visible (clear highlight), Tab order is logical, and no keyboard trap exists (you can always press Esc to leave)."

---

# 8. Voucher export matrix

Build every cell marked ✔. "Thermal" is the narrow receipt printer layout.

| Voucher type | PDF (A4) | Thermal | Excel | CSV | Tally XML | GST JSON |
|---|---|---|---|---|---|---|
| Sales / Tax Invoice | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ (GSTR-1, e-invoice, e-way) |
| Bill of Supply (non-taxable / composition) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ (GSTR-1 nil/exempt) |
| Purchase | ✔ | | ✔ | ✔ | ✔ | ✔ (inward register / reconciliation) |
| Credit Note | ✔ | | ✔ | ✔ | ✔ | ✔ (GSTR-1 CDNR) |
| Debit Note | ✔ | | ✔ | ✔ | ✔ | ✔ (GSTR-1 CDNR) |
| Receipt | ✔ | ✔ | ✔ | ✔ | ✔ | |
| Payment | ✔ | | ✔ | ✔ | ✔ | |
| Journal | ✔ | | ✔ | ✔ | ✔ | |
| Contra | ✔ | | ✔ | ✔ | ✔ | |
| Stock Journal | ✔ | | ✔ | ✔ | ✔ | |

Each PDF has its own title ("TAX INVOICE", "PAYMENT VOUCHER", "RECEIPT VOUCHER", "JOURNAL VOUCHER", "CONTRA VOUCHER", "CREDIT NOTE", "DEBIT NOTE", "STOCK JOURNAL", "BILL OF SUPPLY") and the fields that type needs. Every export is written into the audit trail.

---

# 9. GST and statutory specification

**Important:** the rules and formats below change. The AI must read the **official** schema and rule documents you place in `docs/gst/`; it must not rely on its own memory. Items marked **[VERIFY]** need your CA.

| Area | What to build | Notes |
|---|---|---|
| **GSTIN** | 15-character validation and checksum; state from the first two digits | Test with real GSTIN samples (public ones) |
| **Registration types** | Regular, Composition, Unregistered, SEZ, Overseas, Deemed export | Drives tax type and which returns apply |
| **Rate table** | Editable rates with effective dates, cess support | GST slabs were rationalised in September 2025. **[VERIFY]** the rates in force for each item with your CA. Never hard-code. |
| **HSN/SAC** | Per item; summary report; digit-length rule depends on turnover | **[VERIFY]** the required digits |
| **Place of supply** | Goods vs services rules; export; SEZ | Section 11.2 |
| **Reverse charge** | Flag per invoice/item; separate RCM ledgers | Appears in GSTR-3B tables **[VERIFY]** |
| **Invoice numbering** | Series per FY; at most 16 characters; unique | **[VERIFY]** |
| **B2CL / B2CS limits** | Threshold logic for large vs small inter-state B2C | Thresholds have changed; keep as editable data **[VERIFY]** |
| **GSTR-1 JSON** | B2B, B2CL, B2CS, CDNR, CDNUR, EXP, NIL, HSN, DOC | Must match the official schema; validated in tests |
| **GSTR-3B JSON** | Tables for outward supplies, RCM, ITC, exempt inward, tax payable | Must match the schema |
| **E-invoice JSON** | Request file for IRP; import the IRN/QR response | Applicable by turnover threshold **[VERIFY]**; offline app cannot call the IRP |
| **E-way bill JSON** | Bulk upload format | Threshold and rules **[VERIFY]** |
| **ITC reconciliation (later)** | Import GSTR-2B and match to purchases | After v1 |
| **TDS/TCS (basic)** | Ledgers and outstanding report | Return filing is out of scope for v1 |
| **Out of scope for v1** | Payroll, PF/ESI returns, income-tax computation, XBRL, MCA filings | Put in `BACKLOG.md` |

**Proof of correctness for every JSON:** (1) validated against the official schema in an automatic test, (2) uploaded to the GST offline tool or portal by you with a CA, using sample data. A file that passes your tests but fails the portal is a failed task.

---

# 10. Switching from Tally: the smooth-transition plan

A Tally user must feel at home on day one. Build these in this order.

1. **Same keys, same words.** Gateway menu, function keys, voucher names, report names (Section 7, Phase 12).
2. **Import their data.** Masters first, then vouchers (Tasks 12.1 and 12.2), then a reconciliation screen proving the numbers match.
3. **Classic mode by default** for imported companies; Guided mode available with Ctrl+H.
4. **Keep their group structure.** Tally's 28 groups plus the template sub-groups. See `LekhaPro_Chart_of_Accounts_and_ICAI_Formats.md`.
5. **A one-page cheat sheet** (F1 screen and a printable PDF): "Tally → LekhaPro".
6. **Parallel run** (Task 12.4 and Phase 15). Tell users to run both for one month-end before switching.
7. **Export back out.** Tally XML export (Task 10.4) gives users the confidence that they can leave. Trust grows when exit is easy.
8. **Be honest in the app.** Anything not supported yet (for example payroll, banking integration) is listed on an "Unsupported features" screen so no one is surprised.

---

# 11. Accountant's golden tests

You (the accountant) write these. The AI turns them into automated tests; you confirm the expected numbers **by hand** first. Keep them in `docs/GOLDEN_TESTS.md`. Start with these:

| # | Scenario | Expected result |
|---|---|---|
| 1 | Cash sale ₹10,000 + 18% GST, same state | Dr Cash 11,800; Cr Sales 10,000; Cr CGST 900; Cr SGST 900 |
| 2 | Same sale to another state | Cr IGST 1,800 instead of CGST and SGST |
| 3 | Credit purchase ₹5,000 + 18% GST, same state | Dr Purchases 5,000; Dr Input CGST 450; Dr Input SGST 450; Cr Supplier 5,900 |
| 4 | Part receipt against an invoice | Outstanding falls by the received amount; bill-wise shows the remainder |
| 5 | 3 pieces at ₹33.33 with 18% GST | Taxable 99.99; tax 18.00 (CGST 9.00 + SGST 9.00) per the agreed rounding rule |
| 6 | Voucher with Dr ≠ Cr by 1 paisa | Rejected; nothing saved; clear message |
| 7 | Edit a posted voucher | Trial Balance changes correctly; audit log shows before and after |
| 8 | Cancel a voucher | Disappears from reports; stays in audit trail; its number is not reused |
| 9 | Weighted-average stock: buy 10 @ ₹100, buy 10 @ ₹120, sell 5 | Cost of sale 550; closing 15 units = ₹1,650 |
| 10 | FIFO with the same data | Cost of sale 500; closing = ₹1,700 |
| 11 | Trial Balance at any time | Total debits = total credits, always |
| 12 | Backup then restore | Identical Trial Balance before and after |
| 13 | Year-end close and next-year opening | Opening Trial Balance = previous closing |
| 14 | Credit note for part of an invoice | Party balance, stock and GST output all reduce correctly |
| 15 | Chart-of-accounts scenarios A and B and the rounding case | See the chart-of-accounts file, Section 7 |

---

# 12. Release checklist (before any real business uses it)

- [ ] All automated tests pass (`npm run test`) and the build succeeds
- [ ] All golden tests pass and are signed off by a CA
- [ ] Parallel run against Tally for a month-end and quarter-end with zero unexplained differences
- [ ] A GST JSON file for each return type accepted by the official tool or portal
- [ ] Backup, restore and migration tested on files from older versions
- [ ] Force-quit and power-loss test shows no corrupted data
- [ ] Installed and tested on a clean computer; uninstall keeps user data
- [ ] Login, roles, period lock tested directly against the engine, not only the screens
- [ ] "Unsupported features" screen written
- [ ] Terms, privacy statement and a disclaimer drafted (get legal advice): the software is a tool and the user remains responsible for their filings
- [ ] No Tally name, logo or copied artwork anywhere
- [ ] Code-signing certificate obtained for distribution
- [ ] Every [VERIFY] item in this plan resolved and recorded in `docs/DECISIONS.md`

---

# 13. Git survival cheat-sheet (copy these into a note)

| You want to | Type |
|---|---|
| See what changed | `git status` |
| Save a working step | `git add .` then `git commit -m "short message"` |
| Throw away everything since the last commit (undo the AI's mess) | `git restore .` |
| Throw away one file's changes | `git restore path/to/file` |
| See the history | `git log --oneline` |
| Go back to an old version to look at it | `git checkout <commit-id>` (then `git checkout main` to come back) |
| Mark a milestone | `git tag v0.1-engine` |
| Upload to GitHub | `git push` |
| Start a safe experiment | `git checkout -b experiment-name` (delete the branch if it fails) |

New files that the AI created are **not** removed by `git restore .`. To remove those too, ask the AI: "List new files since the last commit and tell me which I can safely delete."

---

# 14. When you are stuck

1. **Stop. Do not keep prompting.** Repeated attempts on a broken state make it worse.
2. `git restore .` back to the last good commit.
3. Make the task **smaller**: for example "only the database table", then "only the function", then "only the screen".
4. Start a **fresh chat**, paste `AGENTS.md` and only the one small task.
5. If an error message appears, copy the **complete** message (not a screenshot of part of it) and say: *"Explain this error in plain English, list the two most likely causes, and fix the smallest thing first."*
6. If the AI keeps failing at the same thing, ask: *"Is this task too big or is the file too big? Propose how to split it."*
7. If it is an accounting-rule question, **decide it yourself** (you are the expert), write it into `docs/DECISIONS.md`, and tell the AI the rule. Never let the AI invent an accounting or tax rule.
8. If you are unsure about a legal or compliance point, ask your CA. Do not guess and do not let the AI guess.
