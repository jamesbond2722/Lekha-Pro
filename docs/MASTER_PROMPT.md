# LEKHAPRO: COMPLETE MASTER PROMPT FOR FREEBUFF

> **Save this file in the project as `docs/MASTER_PROMPT.md`.** It is the single, final instruction file. It combines the old Master Prompt, the Phase U rebuild plan, and the new navigation items found while testing the running app (company switching, date and period selection, and other basics).
>
> Read this whole file and `AGENTS.md` before doing anything. **If anything in the `docs/` folder or any older prompt conflicts with this file, this file wins.** If Freebuff reads a different instruction file than `AGENTS.md` (for example `knowledge.md`), keep both in sync and tell me.

### What is in this file

| Section | Content |
|---|---|
| 0 | Who you are, who I am, how we work |
| 1 | The product, release scope, decisions already made |
| 2 | Engineering rules |
| 3 | Known facts (from the code, from the running app, from my own testing) |
| 3A | **Order of work** (the final sequence; read this carefully) |
| 4 | The phased task list: A, B, C (part), U, C6, N (new), D, E, F, G |
| 5 | Design specification: layout, themes, users and roles, wizard, voucher pickers, wording standard |
| 6 | Reporting format at the end of every task |
| 7 | Start now |

---

## 0. Who you are, who I am, how we work

- **You** are the lead engineer and test engineer of this project. You plan, write code, run it, test it, and report honestly.
- **I** (the owner) am a Chartered-Accountant-level domain expert with **no coding knowledge**. I decide accounting and product questions. I cannot review code, so I rely on **your pasted evidence** and **my own clicking**.
- I run **Windows**. Use commands that work in PowerShell and Command Prompt, never bash-only syntax. Put repeatable steps into `npm run` scripts.
- Explain everything in **plain English**. When you must use a technical term, explain it in one line.

### Operating protocol

1. **Plan, then work.** At the start of each Phase, show me a short plan (max 15 lines) and wait for my "go". After "go", you may work through that Phase's tasks **without asking permission for each one**, committing after each task.
2. **Stop at every Owner Gate** (marked `OWNER GATE`) and wait for me. I tick the gate myself.
3. **One task = one Git commit** with a clear message. Never mix tasks in one commit.
4. **Evidence rule:** at the end of every task, paste the **real output** of `npm run check` (and `npm run test:e2e` when it exists) and a list of the files you changed. Never write "done", "passed" or "verified" without that output.
5. **Progress file:** keep `docs/PROGRESS.md` updated: a table of tasks with status (`todo`, `in progress`, `awaiting owner`, `done by owner`), the commit id, and any problem. **Only I mark `done by owner`.**
6. **If blocked** for more than two attempts on the same problem: stop, explain the problem in plain English, list two options, and ask me.
7. **Context hygiene (important on free models):** read only the files you need; use search instead of opening huge files; edit with small targeted changes, not whole-file rewrites; after finishing a task, summarise it in `docs/PROGRESS.md` so a fresh session can continue from the file alone.
8. **Tool:** I do all this work in **Freebuff**. If Freebuff has separate planning, coding or debugging modes, use planning for plans and for splitting a phase into subtasks, and coding or debugging for the rest. Do not assume features of any other tool.

### Permissions I give you in advance

- You may install these dev tools without asking: `playwright` / `@playwright/test`, `@testing-library/react`, `@testing-library/user-event`, `jsdom`, `eslint` and its standard TypeScript plugins, `prettier`, `electron-log`, `@fontsource-variable/inter`, `faker`/`@faker-js/faker`, `exceljs`, `ajv` (JSON-schema validation).
- **Ask me before** installing anything else, deleting more than 5 files at once, rewriting the database schema in a way that drops data, or running any command that touches files outside this project folder.

---

## 1. The product in one page

**LekhaPro** is an **installable, 100% offline Windows desktop accounting, inventory and GST product** for Indian small businesses. Stack: Electron + React + TypeScript + Tailwind + SQLite (`better-sqlite3`) + Vitest.

**Goal:** a Tally user can switch to it easily; a non-accountant owner can use it without Debit/Credit jargon. It must feel **professional, calm and fast**.

### Release scope (build in this order; hide unfinished screens and features outside the current release)

| Release | Contents |
|---|---|
| **v1.0** | Company wizard (Proprietorship, Partnership, Trader); chart of accounts and ICAI format driven by entity type; masters; Contra/Payment/Receipt/Journal/Sales/Purchase/Credit Note/Debit Note vouchers; stock basics; GST invoices; GSTR-1 and GSTR-3B (screen + official JSON); reports (Day Book, Ledger, Trial Balance, P&L, Balance Sheet in ICAI and Tally T-format, Stock Summary, Outstanding); export (PDF, Excel, CSV, Tally XML); backup/restore; real login and roles; edit log; lock dates; Tally import |
| v1.1 | TDS/TCS, advance-tax estimate, statutory calendar, bank reconciliation, cost centres |
| v1.2 | Educational trusts and charities: students, fee heads, class-wise demand, DCB, class annexure, receipt-basis accounting, 80G |
| v1.3+ | Manufacturing/BOM, pharma batches, restaurant/POS, clinic, real estate, housing society, transport |

**Hard rule:** a screen or feature outside the current release is **hidden** (not in menus, shortcuts, Go-To or the Features list). It never shows made-up numbers. **Exception:** the new-company wizard shows **every** entity type and industry with a readiness label (Ready, Partly ready, Coming soon), and only Ready or Partly ready types can be created (Design D5).

### Decisions already made (do not reverse)

- **No sample company. No demo data. Anywhere.** The product starts clean. First launch shows only a Welcome screen with **Create New Company** and **Open Existing Company**.
- The **entity type** chosen in the wizard automatically selects the chart of accounts template and the **ICAI financial-statement format** (Proprietorship and Partnership use the ICAI Non-Corporate format; the Tally T-format is a second view with identical totals). See `docs/LekhaPro_Chart_of_Accounts_and_ICAI_Formats.md`. A new company starts with a **lean chart of about 15 ledgers**, not 79 (Design D5.3).
- **Two modes**, one setting for the whole app: *Guided* (beginner: Home dashboard, plain words, Money In / Money Out) and *Classic* (Gateway home, Dr/Cr grid, Tally terms). The modes are called **Guided Mode** and **Classic Mode** everywhere. Toggle with the top-bar button and **Ctrl+H**. Both modes post through the same engine.
- **Accounting rules:** money is **INTEGER paise**; quantities are **INTEGER thousandths** (`qty_milli`); every voucher has Debit = Credit inside one SQLite transaction; posted vouchers are never physically deleted (cancel + audit log); no data in `localStorage`.
- **GST rates, due dates and thresholds are data** with effective dates, never hard-coded. Anything about tax law, rates or portal formats must be marked `[VERIFY WITH CA]` in `docs/DECISIONS.md` and not guessed.

---

## 2. Engineering rules (also in `AGENTS.md`)

1. **File size policy (changed):** aim for **400 lines or fewer** per source file; **never exceed 600** without writing a one-line reason at the top of the file. Split by *responsibility* (one clear job per file), **never** into meaningless fragments just to hit a number. Tests, JSON templates, SQL migrations and generated files are exempt. **There is no limit on how much you write in a task**; the limit is per file, not per task.
2. **No window-level key listeners in components.** Never call `window.addEventListener('keydown', …)` in a component. Use the central `useShortcut` hook (`src/shortcuts/useShortcut.ts`). Plain-letter, digit, space and arrow shortcuts must **never run, and never call `preventDefault`, while the user is typing in a field or while a modal is open.**
3. **Never fail silently.** If the database or any backend call fails, show a clear error with the technical message. No `if (!db) return;`. No silent fallback to in-memory data in the installed app.
4. **No fabricated numbers in the product.** No hard-coded sample rows, fixed dates, fake acknowledgement numbers, or "minimum" values that override real data. If real data is missing, show an empty state.
5. **No fabricated documents.** Never write PASSED, verified or done in any file without pasting the proving command output.
6. **All data access goes through the engine** in `electron/`. Screens never calculate accounting results themselves.
7. **Keyboard-first:** Enter = next field, Esc = back, Ctrl+A = save, Alt+C = create in place, F-keys as in `src/shortcuts/shortcutDefinitions.ts` (F2 = one date, Ctrl+F2 = From-To period, F3 = select company). The mouse also works.
8. **Windows paths and commands only.** Do not assume bash.
9. **UI rules:** follow Design D3 (themes, typography) and D11 (wording standard) in Section 5 of this file. They replace the old `UI_STYLE_GUIDE.md` idea.
10. **Wording:** every user-facing word comes from `src/content/labels.ts` and follows Design D11: specific labels, no filler words (Hub, Workspace, Engine, Archive, Atomic), no unexplained abbreviations, no ALL CAPS, no "Windows App", and the name "Tally" only in compatibility labels (import, export, key equivalents). `npm run check:wording` must pass as part of `npm run check`.

---
11. **No raw colour classes or hex colours outside `src/theme/`.** Use the semantic names (`bg-surface`, `text-fg` and so on). A lint rule or test fails the build otherwise.
12. **No ledger or group name may contain brackets, codes or percentages.** Codes go in the Alias field.
13. **Every voucher account picker uses `getPickerLedgers` and the one shared picker component** (Design D6).
14. **Every date typed anywhere uses the shared `DateInput`; every report takes its range from the one shared date-and-period store** (Phase N, N2). No screen keeps its own date range or a fixed year.
15. **Every keyboard shortcut is defined once** in `src/shortcuts/shortcutDefinitions.ts`; a test fails if two actions share a key in the same scope.
16. **Permissions are enforced inside the backend handlers**, not only by hiding buttons (Design D4).


## 3. Known facts

### 3.1 From reading the code (treat as starting knowledge)

I could not run the app, so these come from reading the code. Confirm each with a command or test before relying on it.

1. **Typing bug.** `src/components/onboarding/WelcomeScreen.tsx` registers a window-level key listener that calls `preventDefault()` on plain **C, O, S** (and hijacks arrows and Enter) with no typing check, and it stays mounted behind the Create Company wizard. Five other files do the same without a typing guard: `NewCompanyWizard.tsx`, `audit/EditLogDiffModal.tsx`, `reports/UniversalReportHeader.tsx`, `vouchers/DiscardDraftModal.tsx`, `vouchers/VoucherSavedPrompt.tsx`.
2. **Sample company exists and must be removed:** `electron/engine/sample/*`, `createSampleCompany` in `electron/preload.cjs` and `electron/db/ipcHandlers.ts`, the Welcome button, `tests/quickFixes.test.ts` cases, and database files in `tests/temp_sample_test_db/`. Old seed files also exist under `src/services/` (`seedData`, `seedMasters`, `seedLedgers`, `seedVouchers`, `sqliteSeeder`) and `storage.ts` falls back to in-memory seed data when the backend is missing.
3. **Packaging.** `package.json` has `build.npmRebuild: false` and no `asarUnpack`; `better-sqlite3` is a native module that must be built for Electron. The installed app may fail to open the database. The backend is now bundled by `scripts/build-electron.mjs` into `dist-electron/`.
4. **Screens with fake or mock data** (no real backend connection):
   - `institution/TrustSchoolView.tsx`: hard-coded classes and students held in module variables.
   - `compliance/ComplianceCalendarView.tsx`: hard-coded due dates (April to July 2026) with fake "FILED" statuses and fake acknowledgement numbers.
   - `inventory/AdvancedInventoryView.tsx`: `SAMPLE_BATCHES` constant.
   - `tax/AdvanceTaxSection.tsx`: hard-coded asset blocks and opening values.
   - `tax/TaxCenterView.tsx`: forces a **minimum estimated profit of ₹12,00,000** (`Math.max(120000000, …)`).
   - `auth/LoginModal.tsx`: lets anyone **pick a role**; it does not authenticate and does not call `authEngine`.
   - `gst/GstHubView.tsx` and its sections: compute from in-memory vouchers in the screen instead of using the engine's GSTR generators; no schema validation.
5. **Voucher numbers:** `components/vouchers/useVoucherForm.ts` (around line 204) and `context/useVoucherDraft.ts` (around line 29) build numbers like `SAL/24-25/<random>`; the financial year is hard-coded; the series engine in `electron/engine/voucherSeries.ts` is not used.
6. **Mode switch:** `isVisualMode` is only read inside the voucher form, and in `VoucherView.tsx` / `VoucherModal.tsx` the check `isStockVoucher` runs before `isVisualMode`, so Sales and Purchase ignore it. Home, menus and reports ignore it.
7. **Reports:** `BalanceSheetView.tsx` and `ProfitAndLossView.tsx` calculate the T-format in the screen (`generateBalanceSheet`) from loaded vouchers while the ICAI view comes from the engine; if the engine call fails both choices show the same thing. `src/services/accounting.ts` and `financialReports.ts` duplicate engine logic.
8. **Startup loads all vouchers** into the screen (`voucher:getAll`) and the dashboard calculates figures in the browser. `voucher:getPaginated` exists and is unused. The worker in `electron/workers/` is not used.
9. **Feature switches:** `electron/templates/features.json` lists 23 features. Many keys (for example payroll, fixed_assets, pos_billing, job_work, multi_currency, budgeting, member_billing, fund_accounting, student_fees, receipt_basis, donations_80g) are not referenced by any screen or engine. Treat them as **labels only** until implemented.
10. **Tests:** about 66 test files run on plain Node. There are **no** end-to-end tests and **no** component tests. Passing unit tests do not prove the app works.
11. **To verify by a test (do not assume):** the Trial Balance engine should carry movement **before** the report's start date into the opening balance (for example, opening at 1 June must include April and May).

---

### 3.2 From the screenshot of the running app

**Colours and layout**
1. **Too many colours.** Teal, green, purple, orange, pink, amber and blue all appear at once. Every card has a coloured icon, a coloured border and a glow. It looks busy, not professional. The code confirms it: about **535** uses of rainbow colour classes and **1,734** hard-coded hex colours, so changing a theme today would mean editing hundreds of files.
2. **Nested boxes everywhere.** Boxes inside boxes inside cards, each with its own outline. Nothing has room to breathe.
3. **ALL-CAPS labels** ("CASH & BANK BALANCES", "RECEIVABLES (TO RECEIVE)", "TRANSACTIONS", "PRESS LETTER") are hard to read and shout at the user.
4. **Weak contrast** in places: grey text on navy cards.

**Top bar**
5. A green **"WINDOWS APP"** badge (the user knows it is a Windows app; remove it).
6. **Backup, Restore and Owner** sit in the bar like everyday actions. Backup and Restore are rare, serious actions and belong in a Tools menu.
7. **"Owner" is not a real user.** In the code (`TopBar.tsx`) it is just a local variable that starts as `'Owner'`. Nothing logs you in, nothing checks a password, and there is no way to add staff. The login window that exists is a role picker, so anyone could choose "Owner". That is why multi-user "does not work".
8. Backup and Restore still use the old **JSON download/upload** route, not the safe `.lekhabak` backup engine. A "reset demo" action is also still wired in the bar.

**Home screen**
9. **Fake data shown as real:** the banner shows **GSTIN 27AABCA1234F1Z5** for your company "asdfasdf". In the code (`DashboardView.tsx`) that number is a fallback used when the company has no GSTIN. A made-up GSTIN must never appear.
10. **Two different financial years:** the top bar says **FY 26-27**, the banner says **FY: 2024-2025**.
11. **Company name three times** (top bar, banner badge, banner title) and a "LEKHAPRO WORKSPACE" label that says nothing.
12. **Two Quick Actions share F8** (Cash Sale and Credit Invoice). Descriptions are cut off ("Instant counter cash bill wit...").
13. **Misleading empty states:** "All accounts settled" and "Excess ITC available" appear when there is simply no data yet. With no entries the screen should say "No entries yet".

**Menu and key strip**
14. The right-hand **Gateway menu** has long grey sub-lines under every item and repeated "PRESS LETTER" captions. It is cut off at the top.
15. The **function-key ribbon** is a second tall column on the right, also cut off at the top ("Journal / Adjustment" is half hidden), and the huge yellow **Esc / Back** button dominates it.
16. **"Edit Log / Audit Trail: Companies Act 3(1)"** is shown even for a proprietorship, where that Companies Act rule does not apply.

**From the code (not visible in the screenshot)**
17. **Voucher account lists are not filtered.** Almost every voucher type offers every ledger. Only one place filters (the bank/cash chooser in the visual grid).
18. **Brackets in ledger lists.** The visual grid writes each option as `{name} ({groupName || groupId})` (`VoucherVisualGrid.tsx`, lines 54 and 106). When the group name is missing it prints the **raw internal id** (for example `grp_...`). The classic grid puts the group in a "sub-label".
19. **Brackets are also inside the ledger names.** The chart-of-accounts templates create names like `Sales (Interstate)`, `Sales (Exempt/Nil-rated)`, `TDS on Contractors (194C)`, `Sales (GST 18%)` (about 35 such names). So you can see "Sales (Interstate) (Sales Accounts)", brackets inside brackets.
20. **Too many starter ledgers.** A new Proprietorship gets **79 ledgers** (six RCM ledgers, five TDS ledgers, cess ledgers, advance tax and more) before you have entered anything. Every picker is flooded.
21. **The wizard's entity list is hand-labelled.** The wizard code marks 12 entity types `available: true` by hand, with nothing proving they work. In the zip I read, all 12 appear; in the build you run, you see only Proprietorship and Partnership. So either your build is different or something filters the list. Task U6 finds out which, and replaces the hand labels with a real readiness check.
22. **Vague and jargon labels** appear throughout: "WINDOWS APP", "LEKHAPRO WORKSPACE", "ICAI Non-Corporate Vertical / T-View", "GST Returns Hub", "Atomic .lekhabak Archive Hub", "Utilities / XML", "Company Features: Industry modules, GST, TDS, DCB", unspelled abbreviations such as DCB and ITC, and ALL-CAPS card titles. Design D11 sets the wording standard and gives the exact replacement for each.

---

**Navigation gaps found by the owner while using the app (not visible in the screenshot above):**

23. **No way to open another company.** With a company already open, pressing **F3** offers no option to open or switch to another company, to open a company file, or to create a new one.
24. **Period selection is a single date only.** There is no From-To option. **F2** shows only one date. In Tally the user can pick a single date **or** a From-To period; here the period option is missing everywhere (reports, Home, Day Book, GST).

Phase N (Section 4) fixes both, plus other small basics.

---

## 3A. Order of work (final; replaces every older order)

1. **Phase A** (run it, get the truth, hide unfinished features) then **Owner Gate A**.
2. **Phase B** (tests and quality gate) then **Owner Gate B**.
3. **Tasks C1 and C2** only (typing fix, sample data removal) then **Owner Gate C**.
4. **Phase U** (themes, wording, shell, home, real login, wizard, lean accounts, voucher pickers), in this order: U1, U1b, U2, U3, U4, U5, U6, U7, U8, U9, then **Owner Gate U**.
5. **Task C6** (voucher numbers from the engine).
6. **Phase N** (company switching, date and period selection, navigation, basics) then **Owner Gate N**.
7. **Phase D** (daily books proof), **Phase E**, **Phase F**, **Phase G**, each with its gate.

**What changed compared with the older prompts (apply all of it):**

- Old tasks **C3, C4, C5 no longer exist**; Phase U replaces them (U1 to U4 for look, modes and home; U6 for the wizard). The typography and text-size rules from old C3 are kept inside U1.
- **Task A6 changed:** hide *unfinished screens and features* from menus, shortcuts and Go-To, but **do not hide entity types or industries in the wizard**. Show all of them with a **Ready / Partly ready / Coming soon** label and never allow creating a Coming soon type.
- **E1 (real authentication) is done inside U5.** Phase E only re-verifies it.
- `docs/UI_STYLE_GUIDE.md` is replaced by Design D3 and D11 in this file.
- Modes are named **Guided Mode** and **Classic Mode** everywhere (old names: Visual, Tally Classic).
- New engineering rules 11 to 16 in Section 2.

---

## 4. The phased task list

Statuses live in `docs/PROGRESS.md`. Do the phases in the order of Section 3A. Each task lists **Do** and **Acceptance** (what must be observably true) and **Evidence** (what you paste).

### PHASE A: Get it running and get the truth (about 1 week)

**A1. Install and build.**
- Do: run `npm install`, `npm run build`, `npm run test`. Record every failure in `docs/PROGRESS.md`. Fix only what blocks building and running (missing packages, TypeScript errors from the build). Do not refactor.
- Acceptance: `npm run build` finishes without errors; `npm run test` result is reported honestly (pass and fail counts).
- Evidence: full output tails.

**A2. Run the desktop app and prove the backend connects.**
- Do: run `npm run desktop`. Add a **System Check** path: a main-process log file at `Documents/LekhaPro/logs/main.log` (use `electron-log`) and a startup self-check that reports: database module loaded, a test file opened in a temp folder, migrations applied. If the database cannot load, the app must show a **full-screen red error** with the message (remove the silent fallbacks in `src/services/storage.ts` and `src/context/dbSync.ts`).
- Acceptance: with the backend deliberately broken, the red error screen appears. With it working, DevTools shows `window.lekhaDb` as an object and the log shows "database ready".
- Evidence: the log file content and a screenshot instruction for me.

**A3. Make the installed app load SQLite.**
- Do: set `build.npmRebuild` to `true`, add `build.asarUnpack: ["**/node_modules/better-sqlite3/**"]`, add `"postinstall": "electron-builder install-app-deps"`, and make `build.files` include required production dependencies. Add a smoke mode: with environment variable `LEKHA_SMOKE=1`, the app opens a temp company file, runs a query, prints `SMOKE OK` and exits with code 0 (or prints the error and exits 1). Add `npm run smoke`.
- Acceptance: `npm run dist` produces `release/LekhaPro-Setup-*.exe`; smoke test passes on the **installed** program (document the exact command for me to run on a clean Windows user).
- Evidence: the smoke output.

**A4. Git hygiene.**
- Do: ensure `.gitignore` covers `node_modules`, `dist`, `dist-electron`, `release`, `*.lekha`, `*.lekha-shm`, `*.lekha-wal`, `*.lekhabak`, `*.bak_v*`, `.env`; delete `tests/temp_sample_test_db/` and the `tests/test_*.bak_v*` leftovers; make sure `package-lock.json` exists.
- Acceptance: `git status` is clean after a build and test run.

**A5. Feature Truth Table.**
- Do: create `scripts/feature-inventory.mjs` that, for every screen reachable from menus, shortcuts and the Go-To box, reports: file, whether it calls the backend, whether it contains hard-coded sample data (arrays of fake rows, fixed dates, fixed names, `Math.max` floors), and which backend operations it uses; plus the list of backend operations that **no screen calls**. Output `docs/FEATURE_TRUTH_TABLE.md` with a status per screen: **Real**, **Partial**, **Mock** or **Missing**. Do not change app code.
- Acceptance: the table exists and matches the facts in Section 3.1.
- Evidence: the table itself.


**A6. Hide unfinished features (but not entity types).**
- Do: using the truth table and the release scope in Section 1, remove from menus, shortcuts, Go-To and the Features screen every screen or feature that is **Mock/Missing and not in v1.0** (Trust/School, Compliance Calendar, Advanced Inventory, Tax Center, BRS, and feature flags without implementation). **Do not delete their code yet**; put them behind a single `src/config/releaseScope.ts` list with `enabled: false`, so they can return in their release.
- **Do not hide entity types or industries in the wizard.** The wizard will show all of them with a readiness label (built in task U6). Until U6, leave the wizard list as it is.
- Acceptance: no menu item opens a screen with made-up numbers.


**OWNER GATE A:** I confirm (1) the installed app starts and shows no red error, (2) `window.lekhaDb` exists, (3) the truth table is believable, (4) the menus show only real things.

### PHASE B: Safety net (about 1 to 2 weeks)

**B1. End-to-end tests with Playwright for Electron.**
- Do: create `e2e/` with a helper that launches the built app with a **temporary data folder**, plus tests: app starts and Welcome screen is visible; create a company using only the keyboard; Day Book opens. Save screenshots to `e2e/screens/`. Add `npm run test:e2e`.
- Acceptance: the e2e tests pass, and a deliberately broken change makes them fail.

**B2. Component tests.**
- Do: set up jsdom + Testing Library for React component tests; add tests for the typing guard, the wizard fields and the modal focus behaviour (written in C1).

**B3. Quality gate.**
- Do: add ESLint and Prettier with recommended rules, TypeScript strict checks, and `npm run check` = typecheck + lint + unit tests. Add an ESLint rule (or a test) that **fails the build if a component calls `window.addEventListener('keydown'`**.
- Acceptance: `npm run check` is green and fails on a deliberate violation.

**B4. GitHub Actions.**
- Do: `.github/workflows/check.yml` runs `npm run check` on every push (Linux runner). `.github/workflows/release.yml` builds the Windows installer only on version tags (Windows runner), runs the smoke test, and uploads the installer as a release asset.

**OWNER GATE B:** I confirm `npm run check` and `npm run test:e2e` are green on my machine, and I see the Playwright screenshots.

### PHASE C (part): Typing fix and sample-data removal (about 1 week)

> Old tasks C3 (look), C4 (modes) and C5 (wizard) are **replaced by Phase U**. Only C1 and C2 are done now. C6 comes after Phase U.

**C1. Fix typing and key handling (do this first in Phase C).**
- Do: create `src/shortcuts/typingGuard.ts` exporting `isTypingTarget(event)`. Make `useShortcut` ignore plain-letter/digit/space/arrow shortcuts when typing or when any modal is open. Replace every raw `window.addEventListener('keydown')` in the six files named in Section 3.1 with `useShortcut` or an `onKeyDown` on the modal's own container. The Welcome screen must be inactive while a modal is open.
- Acceptance: component tests prove it; in the Create Company window I can type `Computers & Cloud Services Pvt Ltd` and `Cats Dogs Bats` with every letter appearing; Welcome-screen letter keys still work when no window is open.

**C2. Remove the sample company and all fake data.**
- Do: delete everything listed in Section 3.1, point 2; remove old seed imports from the app (move to `tests/fixtures/` only if tests need them); remove the in-memory fallback in `storage.ts`; Welcome screen has exactly two actions with arrow-key and Enter support; also remove the `Math.max` profit floor and any other fabricated values you find.
- Acceptance: `grep` for `sample`, `demo`, `Apex Infotech`, `Demo_Traders`, `createSampleCompany`, `SAMPLE_`, `INITIAL_` in `src/` and `electron/` shows no product leftovers (paste the output). On a clean data folder the app shows only the Welcome screen.


**OWNER GATE C:** I check by hand: I can type in every field (including `Computers & Cloud Services Pvt Ltd`), and there is no sample data anywhere; a clean data folder shows only the Welcome screen.


### PHASE U: Shell, themes, wording, real users, wizard, lean accounts, voucher pickers

> Runs after Gate C. Design details are in Section 5 (D2 to D11). **After every task that changes the screen, take Playwright screenshots in all five themes and save them in `e2e/screens/`.** Do these in order. One task, one commit. Paste real evidence at the end of each.

#### U1: Theme tokens, the five themes and the colour lint

```text
Read AGENTS.md and docs/MASTER_PROMPT.md (Design D3 and D3.4).
TASK: build the theme system.
1. Create src/theme/themes.css with the five themes and exact token values from
   Design D3.2, selected by [data-theme] on <html>. Map tokens to Tailwind semantic
   classes in tailwind.config.js (bg-app, bg-surface, text-fg, text-fg-muted, border-line,
   bg-accent, text-on-accent, text-success, text-danger, text-warning).
2. Theme setting stored in app settings (not localStorage), applied before first paint.
3. Add a contrast test that reads all themes and fails if any pair is below 4.5:1.
4. Add scripts/codemod-colors.mjs mapping old classes (slate-*, hex colours, rainbow
   colours) to tokens. Run it folder by folder (shell, dashboard, vouchers, reports,
   masters, modals), one commit per folder, with before/after screenshots.
5. Add a lint rule or test that fails when a component outside src/theme/ uses a raw
   colour class or hex colour. Print-style CSS stays light regardless of theme.
6. Apply the typography, spacing and text-size rules of Design D3.4 (Inter bundled offline, sizes,
   4px scale, 36px buttons, one corner radius, tabular numerals, Text size control with
   Ctrl+Plus and Ctrl+Minus).
Show a plan first. Evidence: contrast test output, lint output, screenshots of Home in
all five themes.
```
**Owner checks:** switching theme changes **everything**; no screen is stuck in the old colours; text is readable in all five.

#### U1b: Wording standard and one label file (do this right after U1, before U2)

```text
Read AGENTS.md and docs/MASTER_PROMPT.md (Design D11). 
TASK: make every word in the product clear and professional.
1. Create src/content/labels.ts: the ONLY place for user-facing text, with 'guided' and
   'classic' versions where they differ. Move every label, menu item, hint line, button,
   card title, tooltip, wizard text and message out of the screens into this file.
   Use the exact replacement lists in Design D11.3 and the messages in D11.8.
2. Create docs/GLOSSARY.md from Design D11.6 and a Help > Glossary screen generated from it.
3. Create a Term component for abbreviations: full name on first use per screen, meaning
   on hover. Use it for every abbreviation outside the approved list in rule 5.
4. Delete the WINDOWS APP badge and the LEKHAPRO WORKSPACE label. Rename Visual Mode and
   Tally Classic to Guided Mode and Classic Mode everywhere (code identifiers may stay).
   Rename the Balance Sheet and Profit and Loss format switch to Vertical format and
   Horizontal format; show the ICAI Guidance Note only in the report footer, spelled out.
5. Set the window title, installer name and About screen as in Design D11.4.
6. Add scripts/check-wording.mjs and npm run check:wording as described in D11.7; include it
   in npm run check. List every violation it finds, fix them all, and show the clean run.
Show a plan first. Evidence: the wording check output (before and after) and screenshots
of the top bar, Gateway menu, function-key strip, Home cards and the Balance Sheet in both
modes.
```
**Owner checks:** read the top bar, the menu, the ribbon strip and the Home cards. No label is vague, no abbreviation is unexplained, no ALL CAPS, no "Windows App", and the Balance Sheet footer names the institute in full.

#### U2: Top bar, Tools menu, user menu

```text
Read AGENTS.md and docs/MASTER_PROMPT.md (Design D2.1 to D2.3).
TASK: rebuild the top bar. Keep exactly: logo, company chip (F3), financial year chip
(F2), Go To (Alt+G), mode switch, Tools menu, user menu. Remove the WINDOWS APP badge, the
LEKHAPRO WORKSPACE label and the reset-demo action. Move Backup and Restore into
Tools > Data, using the .lekhabak backup engine (not the old JSON download). Build the
Tools menu exactly as in Design D2.2 (Alt+T opens it; arrow keys and underlined letters
move; Esc closes). Items for features that do not work yet are not shown. Build the user
menu from Design D2.3 (it will show the real user after task U5; until then show nothing
rather than a fake 'Owner').
The company chip (F3) and the date-and-period chip (F2 and Ctrl+F2) show REAL current values; the
windows they open are built in Phase N, so in this task make the chips display the real
company and financial year only.
Use useShortcut for all keys. Add component and Playwright tests. Show a plan first.
```
**Owner checks:** the top bar is clean; Alt+T opens Tools; Backup and Restore work from there.

#### U3: Bottom function-key strip and Gateway menu cleanup

```text
Read AGENTS.md and docs/MASTER_PROMPT.md (Design D2.1).
TASK: move the function-key ribbon to a slim strip at the bottom of the window (clickable,
showing the key and a short name: F2 Date, Ctrl+F2 Period, F3 Company, F4 Contra, F5 Payment, F6 Receipt,
F7 Journal, F8 Sales, F9 Purchase, F11 Features, F12 Configure, Esc Back). Remove the tall
right-hand ribbon and the big yellow Esc button. Clean the Gateway menu: heading, item name,
underlined hotkey letter; move grey sub-lines into tooltips; remove "PRESS LETTER"
captions; show only items valid for the current entity type and user role (for example,
hide "Companies Act 3(1)" wording unless the entity is a company; call it "Edit Log").
Fix the menu being cut off at the top. Show a plan first.
```

#### U4: Home screens (Guided and Classic) and honest empty states

```text
Read AGENTS.md and docs/MASTER_PROMPT.md (Design D2.4 and D3).
TASK: rebuild the Home tab.
1. Header: one line with company name, entity type and financial year from the SAME source
   as the top bar. Show GSTIN only when the company has one. Delete the fallback value
   27AABCA1234F1Z5 and search the repo for any other fabricated defaults.
2. Quick actions with unique keys (no two cards on F8); complete text, never cut off.
3. Four summary cards on neutral surfaces with ONE accent colour; sentence-case labels.
4. Honest empty states: with no entries show "No entries yet" and the key to record one.
   No "All accounts settled" or "Excess ITC available" unless the data shows it.
5. Guided mode: dashboard home. Classic mode: Gateway menu only, centred. Both modes use
   the same engine; switching keeps typed data. Put mode-dependent words in
   src/utils/labels.ts. Fix the isStockVoucher-before-isVisualMode bug so Sales and
   Purchase respect the mode.
Show a plan first. Evidence: screenshots of both modes in two themes.
```

#### U5: Real login, roles and Manage Users

```text
Read AGENTS.md and docs/MASTER_PROMPT.md (Design D4).
TASK: replace the role picker with real authentication and multi-user.
1. Tables users and company_access in the app-level database (new migration).
2. Owner set-up screen on first run with a one-time recovery key. Login screen on every
   start. Salted crypto.scrypt hashes; 3 failed attempts cause a 30-second delay; every
   failure is logged. Lock screen (Ctrl+L) and idle auto-lock (default 15 min).
3. Manage Users screen (Owner only): add, set role, per-company access, reset password
   (forces change), deactivate. Never delete users.
4. A session in the main process. Every IPC handler checks a named permission from the
   matrix in Design D4.2. The renderer's hidden buttons are cosmetic only.
5. Audit rows and vouchers store the real user id. Replace the SHA-256 lock-date password
   with the same scrypt function.
6. Tests: call handlers directly as Data Entry and prove P&L and cancel are refused; prove
   a deactivated user cannot log in; prove the Owner can restore a backup and an
   Accountant cannot.
Show a plan first.
```
**Owner checks:** create an Owner, add a Data Entry user, log in as that user: P&L is refused even from the menu; the header shows their name and role.

#### U6: Wizard: all entity types, industries, readiness labels

```text
Read AGENTS.md and docs/MASTER_PROMPT.md (Design D5).
TASK: rebuild the new-company wizard.
1. First FIND OUT why the running build shows only Proprietorship and Partnership while
   WizardSteps.tsx lists 12 types with available:true. Report the cause in plain English.
2. Replace the hand-written availability flags with a readiness script that creates a
   temporary company for every entity type and checks the items in Design D5.2, writes
   docs/ENTITY_READINESS.md, and sets each registry status (Ready, Partly ready, Coming soon).
3. The wizard shows every type, grouped as in Design D5.1, with the readiness label;
   Coming soon types are visible but cannot be created.
4. Industry step filtered by entity type; each industry card lists its features with a
   tick for built and a grey "Coming soon" for unbuilt; unbuilt features are never switched
   on; Custom option.
5. Keyboard flow: Enter next, Esc back, Ctrl+Enter create, logical Tab order, inline
   validation. Creation is one transaction and leaves no half-made company on failure.
Show a plan first.
```

#### U7: Lean chart of accounts, common ledgers and clean ledger names

```text
Read AGENTS.md and docs/MASTER_PROMPT.md (Design D5.3).
TASK: make the starting chart small and clean.
1. Change every chart-of-accounts template so a new company starts with at most about 15
   ledgers (Design D5.3), and move the rest into optional common ledgers selectable in the wizard
   and later under Tools > Company > Add Common Ledgers.
2. Remove brackets, codes and percentages from ledger names (for example, drop
   'Sales (Interstate)', 'Sales (GST 18%)'; rename 'TDS on Contractors (194C)' to
   'TDS on Contractors' with alias '194C'). Names are plain English.
3. Add an Alias field to ledgers if it does not exist; make pickers and search use it.
4. Add a test that fails when any seeded ledger name contains brackets or a raw id.
5. Write a one-time migration helper for existing test companies that renames affected
   ledgers without changing balances (ask me before running it on anything but test data).
Show a plan first.
```

#### U8: Voucher picker rules and clean display

```text
Read AGENTS.md and docs/MASTER_PROMPT.md (Design D6).
TASK: filter and clean every account picker in voucher entry.
1. Create src/shared/ledgerPickerRules.ts with the rules table as DATA and
   getPickerLedgers(...). Group matching includes sub-groups. Hide inactive and reserved
   ledgers; in Contra hide the account already chosen on the other side.
2. One shared picker component used by VoucherVisualGrid, VoucherLedgerGrid and
   VoucherStockGrid. Display: ledger name, group as muted text on the right (no
   brackets), balance with Dr/Cr. Never print an internal id. Search name, alias, GSTIN,
   phone. Recent first, then A to Z. 'Create "text" (Alt+C)' at the bottom.
3. 'Show all ledgers' toggle on every picker (add a free key to shortcutDefinitions),
   logged when used.
4. Defaults: on Payment and Receipt the Account field starts on Cash or the last used bank.
5. Tests: for EVERY voucher type and field, assert the exact allowed and hidden ledgers
   (a Contra must never list a debtor, expense or sales ledger). A Playwright test passes
   a Contra and a Sales voucher with the keyboard only.
Show a plan first. Before coding, show me the rules table so I can correct it.
```
**Owner checks:** Contra offers only bank and cash accounts; Sales offers parties (debtors, cash, bank) and Sales ledgers; no brackets and no raw ids anywhere.

#### U9: Phase U end-to-end tests and the screenshot pack

```text
TASK: write Playwright tests for Phase U: login as each role; theme switching persists
after restart; Tools menu by keyboard; wizard creates a Proprietorship, a Partnership and an
Educational Trust (if Ready) with the lean chart; Contra and Sales pickers show the right
accounts. Save screenshots of Home, wizard, a voucher and the Tools menu in all five
themes to e2e/screens/. Add them to npm run test:e2e.
```

---

**OWNER GATE U (I tick it):**

- [ ] I can switch between **five themes**, and every screen changes; text is readable in each.
- [ ] The top bar has only the seven items; **Backup and Restore are under Tools**.
- [ ] **No "WINDOWS APP" badge, no fake GSTIN, no wrong financial year.**
- [ ] **I can create a second user and log in as that user.** Data Entry cannot open P&L or restore.
- [ ] The wizard shows **all** organisation types with honest Ready, Partly ready and Coming soon labels, then an industry step.
- [ ] A new company starts with a **short** ledger list; no ledger name contains brackets.
- [ ] **Contra** shows only bank and cash accounts; **Sales** shows parties and Sales ledgers; **Payment/Receipt** hide Sales and Purchase.
- [ ] Empty screens say "No entries yet", not "All accounts settled".
- [ ] **Every label is specific and clear**: no "Windows App", no "Hub", no unexplained abbreviations, no ALL CAPS; the Balance Sheet footer names the institute in full.
- [ ] The mode names are **Guided Mode** and **Classic Mode**, and "Tally" appears only in the import, export and key-equivalents labels.
- [ ] I did a keyboard-only walk through the wizard and one voucher.

Then send me the screenshots from `e2e/screens/` (Home in two themes, wizard, a voucher with the picker open). I will review them and tell you what to polish before voucher processing begins.

---

### PHASE C6: Voucher numbers (after Gate U)

**C6. Voucher numbers from the engine.**
- Do: the screen asks the engine for the next number (add `series:getNext` if missing); the engine assigns it inside the posting transaction; the year part comes from the voucher date and the company's financial year; delete the `Math.random()` code; gaps after cancellation are flagged, not reused.
- Acceptance: a test posts three Sales vouchers → `0001, 0002, 0003`; cancelling the second makes the next `0004` and flags the gap.

### PHASE N: Company switching, date and period, navigation, basics (about 2 to 3 weeks; runs after Gate U and C6)

> Why this phase exists: the owner found that **F3** cannot open another company and that **F2** gives only one date with no From-To period. Tally users expect both. Phase N builds them properly and adds the small basics that every accounting product needs. Phase N must be done **before** Phase D, because every report in Phase D depends on the period control.

#### N1: Select Company (F3), open another company, create, close

```text
Read AGENTS.md and docs/MASTER_PROMPT.md (Phase N, Section 3.2 items 23 and 24, Design D2.1, D2.2, D4).
TASK: make F3 a complete company switcher.
1. F3 works from EVERY screen (Welcome, Home, Gateway, reports, voucher screens) through
   useShortcut. The same window opens from the company chip in the top bar, from
   Tools > Company > Switch Company, and from Alt+F3 (Company menu: Company Details,
   Switch Company, Create New Company, Close Company).
2. The 'Select Company' window lists recently opened companies (last 15, kept in app
   settings, not localStorage). Columns: name, organisation type, financial year, last
   opened, file location (shortened). Type to filter; Up/Down move; Enter opens;
   Delete removes the entry FROM THE LIST ONLY after a confirm (the company file is never
   deleted). A missing file is shown greyed with 'Locate File' and 'Remove From List'.
3. Buttons and keys inside the window: Open Another Company File (Ctrl+O, a normal Windows
   file dialog for the Company file), Create New Company (Ctrl+N, opens the wizard),
   Esc closes. The Welcome screen's 'Open Existing Company' uses this same window.
4. Close Company (from the Alt+F3 menu) closes the current company and returns to Welcome.
5. SAFE SWITCHING. If a voucher draft or unsaved edit is open, ask: Save Draft, Discard,
   or Stay. Then open the NEW company FIRST; only if it opens successfully, close the old
   one (finish pending writes and checkpoint its database). If opening fails, show the
   plain-English reason and leave the old company open. The app must never end up with no
   company because a switch failed.
6. After a switch: close all report and voucher tabs except Home; restore that company's
   own saved date and period (N2); theme, text size and mode stay as they are; the user's
   role for that company comes from company_access (U5). A company the user may not open is
   not listed (or is shown as 'No access').
7. Double-clicking a Company file in Windows opens LekhaPro with it (register the file
   association in the installer). Allow only one running copy; if LekhaPro is already
   running, the second launch hands the file to the first copy, which runs the same safe
   switch flow.
8. Setting 'At start': 'Show Select Company with the last company highlighted' (default)
   or 'Open the last company automatically'.
9. Wording from D11 only. No unfinished option is shown.
Tests: component tests for filtering and the missing-file state; Playwright test, keyboard
only: create company A, create company B, press F3, switch back to A, check the Day Book
shows A's data; a draft-in-progress prompt; a forced open failure leaves company B open;
double-launch with a file path switches company.
Show a plan first. Evidence: test output and screenshots of the Select Company window in two themes.
```
**Owner checks:** with a company open I press **F3**, see my recent companies, open another with Enter, press F3 again and come back; I can also open a company file from disk and create a new company from that window.

#### N2: Date and period selection (F2 = one date, Ctrl+F2 = From-To)

```text
Read AGENTS.md and docs/MASTER_PROMPT.md (Phase N, Section 3.2 item 24, Design D2.1).
TASK: build one date-and-period system used by every screen.

THE MODEL (implement exactly this):
- WORKING DATE (F2, 'Change Date'): ONE date. It is the default date of new vouchers and
  the 'as on' date of position reports (Balance Sheet, Trial Balance closing, Outstanding
  ageing, Stock position). Period reports (Day Book, Ledger, Profit and Loss, registers,
  GST) then default to the start of the financial year up to the working date.
  Default value: today's date, kept inside the financial year (if today is outside it, use
  the nearest day inside it).
- REPORTING PERIOD (Ctrl+F2, and also Alt+F2 for Tally users, 'Change Period'): an explicit
  FROM date and TO date. While a period is set, ALL reports use it; position reports use the
  TO date as their 'as on' date. A 'Back to working date' button clears the period.
- The financial-year chip in the top bar always shows the current state, for example
  'FY 2026-27 | As on 24-11-2026'  or  'FY 2026-27 | 01-04-2026 to 30-06-2026'.
  Clicking it opens the Change Date window. Both windows have a link to the other one.
- Both are saved per company in app settings and restored when the company opens. Home
  (Guided mode) and every report header use the SAME shared store; no screen keeps its
  own copy.

THE 'CHANGE DATE' WINDOW (F2): one date field; Enter accepts; Esc cancels.
THE 'CHANGE PERIOD' WINDOW (Ctrl+F2 / Alt+F2): From and To fields, and a list of quick
choices selectable by arrow keys and Enter: Today, This week, This month, Last month,
This quarter, Last quarter, First half of the year (April to September), Second half
(October to March), This financial year, Last financial year, each month of the financial
year (April to March), and Custom. Show the length ('30 days') next to the choice.

DATE ENTRY (one shared component, src/shared/DateInput.tsx plus pure functions in
src/shared/dateParse.ts, used EVERYWHERE a date is typed: vouchers, wizard, both windows,
lock dates, filters):
- Accept: 5, 05, 5-6, 05-06, 05-06-26, 05-06-2026, 05062026, 5/6, 5.6. Missing parts are
  filled from the working date and the financial year (a month in January to March belongs
  to the second calendar year of the financial year).
- Up/Down arrows or + and - change by one day; Page Up/Page Down change by one month.
- Show the weekday next to the date. Display format DD-MM-YYYY (D11 rule 10).
- Impossible dates (31-02) are refused with a clear message. Never accept a silent guess.
- A voucher date outside the financial year or before the books-beginning date is refused
  with a message that says what the allowed range is. A date inside a locked period is
  refused unless the user has the lock override.
- Period validation: From must not be after To; neither may be before the books-beginning
  date; a period that crosses two financial years is allowed only when the file holds both
  years, and then shows a notice.

ENGINE: every report operation accepts { from, to } (and position reports accept { asOn })
and validates them. All Trial Balance and ledger reports must carry the movement BEFORE
'from' into the opening balance (see Section 3.1 point 11). Remove any report that uses a
hard-coded year or a single date only.

REPORT SCREENS: each shows its range in the header ('As on 24-11-2026' or 'From 01-04-2026
to 30-06-2026'), and the Period key works inside the report without leaving it.

Tests: unit tests for dateParse (a table of at least 40 inputs and expected results,
including leap day, January to March, impossible dates, 2-digit years); engine tests that
a Trial Balance for 01-06 to 30-06 has opening = movement from April and May; component
tests for both windows by keyboard; Playwright: press F2, type 15, Enter; press Ctrl+F2,
choose Last month, open the Day Book and see the header; restart the app and see both
restored.
Show a plan first. Evidence: test output and screenshots of both windows.
```
**Owner checks:** F2 asks for one date; Ctrl+F2 asks From and To and offers quick choices (this month, last quarter and so on); the Trial Balance for a middle month opens with the correct opening figures; the chosen range is visible on every report.

#### N3: Navigation, shortcut registry, status bar, window behaviour

```text
Read AGENTS.md and docs/MASTER_PROMPT.md (Phase N, Section 2 rules 7 and 15).
TASK: finish the keyboard and navigation basics.
1. SHORTCUT REGISTRY. Everything is defined once in src/shortcuts/shortcutDefinitions.ts
   (key, scope, action, label from labels.ts). A test FAILS if two actions use the same key
   in the same scope (this is how the F8 clash happened). F1 opens 'Keyboard Shortcuts', a
   screen generated from the registry (not typed by hand), searchable, with the Tally
   equivalent shown where it exists.
2. GO TO (Alt+G): one search box for screens, reports, ledgers, stock items, voucher
   numbers, parties and companies; shows recent items first; Enter opens; Esc closes. Items
   the user's role cannot open are not listed.
3. REPORT TOOLBAR (same on every report): period chip (Ctrl+F2), Print (Alt+P), Export
   (Alt+E), Screen Settings for this report (F12), Detailed or Condensed view (Alt+F1),
   Find in report (Ctrl+F), Back (Esc) with a breadcrumb showing the drill-down path.
4. DAY BOOK AND VOUCHER KEYS [OWNER CHOICE: confirm each key against your Tally habits
   before coding]: Enter opens a voucher for alteration; Alt+D cancels the open voucher (asks
   for a reason; it stays in Change History); Alt+2 duplicates a voucher into a new one;
   Ctrl+A saves.
5. STATUS BAR (a thin line above the function-key strip): company, signed-in user and role,
   period or date, mode, and 'Last backup: 2 days ago' (turns to the warning colour after 7
   days, with a Backup Now action).
6. WINDOW BEHAVIOUR: opens maximised the first time and then remembers size and position;
   window title as in D11.4; closing the window with an open draft asks Save Draft, Discard,
   or Stay; an optional setting 'Back up when closing' (off by default).
7. DRAFT RECOVERY: voucher drafts are saved in the company file every few seconds; after a
   crash or power cut the app offers 'Restore unsaved voucher?' on the next start.
Tests: registry duplicate-key test; component tests; Playwright test for Go To by keyboard.
Show a plan first.
```

#### N4: Basics every accounting product needs

```text
Read AGENTS.md and docs/MASTER_PROMPT.md (Phase N).
TASK: close these small gaps. One commit per item; show a plan first for the whole list.
1. INDIAN FORMATS EVERYWHERE: amounts as 1,23,456.00 with the rupee sign only where
   space allows; negative balances shown with Dr or Cr, never a minus sign; dates DD-MM-YYYY;
   amounts typed without commas accepted. One shared formatter (src/shared/format.ts) with tests.
2. AMOUNT IN WORDS (Indian system: lakh, crore): 'Rupees One Lakh Twenty-Three Thousand
   Four Hundred Fifty-Six and Fifty Paise Only', used on invoices and receipts. Unit tests
   including zero paise, one paise, and crore values.
3. PRINT PREVIEW AND PAGE SETUP: Alt+P opens a preview (A4 and A5, portrait and landscape,
   margins), always in the light print style (D3.1 point 6), with company name, address, GSTIN
   (only if present), period and page numbers. Sales Invoice print format with HSN, tax
   breakup, amount in words and bank details.
4. BOOKS-BEGINNING AND OPENING BALANCES: a clear screen to enter opening balances (ledger
   by ledger, party bill-by-bill, stock quantity and value) with a live check that the
   opening Trial Balance balances; the books-beginning date is shown in Company Details.
5. DUPLICATE-ENTRY WARNINGS: warn (do not block) when the same party bill number is entered
   twice for the same financial year; warn on a voucher with a date far from the working date
   (more than 30 days).
6. DEFAULTS THAT SAVE TYPING: new vouchers start on the working date; the last narration or
   bank used on a voucher type is offered; a remembered 'Cash' on Payment and Receipt (as in D6.1).
7. MULTIPLE FINANCIAL YEARS IN ONE FILE: the period window can move between years; 'Close
   Financial Year' carries balances forward with a before-and-after Trial Balance check test.
8. COMPANY DETAILS SCREEN: shows the file location, file size, books-beginning date,
   financial year, GSTIN (if any), entity type, and an 'Open the folder' button.
Tests for 1, 2, 4 and 7 are mandatory; for the rest add component tests.
```

**OWNER GATE N:** I check by hand: (1) F3 lists my companies, I open another, come back, and create a new one from that window; a failed open leaves my company open; (2) F2 takes one date and Ctrl+F2 takes From-To with quick choices; the range shows on every report and survives a restart; (3) the Trial Balance for a middle month has correct opening figures; (4) F1 lists shortcuts and no two share a key; (5) voucher numbers are sequential (C6); (6) amounts and dates use Indian formats; amount in words is right on a printed invoice.


### PHASE D: Prove the daily-books workflow (about 4 to 6 weeks)

**D1. Accounting golden tests against the real database.**
- Do: implement the golden scenarios from `docs/LekhaPro_Build_Plan.md` (Section 11) and `docs/LekhaPro_Chart_of_Accounts_and_ICAI_Formats.md` (Section 7) as automated tests. Include the period-opening-balance check from Section 3.1, point 11.
- Acceptance: all pass; I verify the expected numbers against my own hand workings.

**D2. Masters.**
- Do: make groups, ledgers, stock groups/categories/units/godowns/stock items fully working and keyboard-driven with search and filter in every list, delete safeguards, and Alt+C create-in-place from voucher fields (it must return to the same field with the new item selected, and must create a stock item when invoked in an item column).
- Acceptance: e2e test creates a ledger via Alt+C inside a voucher and uses it immediately.

**D3. Voucher entry keyboard flow (all core types).**
- Do: for Contra, Payment, Receipt, Journal, Sales, Purchase, Credit Note, Debit Note:
  1. a new voucher opens with focus on date; Enter moves date → reference → party (Sales/Purchase) or first ledger;
  2. party and ledger fields are searchable drop-downs (type to filter, Up/Down, Enter, Esc);
  3. Enter on the last field of the last line adds a line; Esc steps back one field; **Ctrl+A saves from anywhere**; after save, Enter starts a new voucher of the same type;
  4. a live Dr/Cr difference is shown; saving an unbalanced voucher is refused with a clear message;
  5. F4 to F9 switch type; Ctrl+H switches mode without losing data;
  6. bill-wise allocation (New Ref, Against Ref, Advance, On Account) on Sundry Debtors/Creditors;
  7. GST is applied per item with the correct CGST+SGST or IGST from the place of supply.
- Acceptance: a Playwright test passes a Sales voucher and a Payment voucher using **only the keyboard** and checks the Day Book and Trial Balance.

**D4. Reports from the engine only.**
- Do: Day Book, Ledger, Trial Balance, P&L, Balance Sheet (ICAI and T-format), Stock Summary, Outstanding Receivables/Payables with ageing: all computed by the engine with SQL aggregates (no screen-side accounting); Enter-to-drill-down from group → ledger → month → voucher; F2 date and Ctrl+F2 period (Phase N); Alt+P print; Alt+E export (PDF, Excel, CSV); remove duplicate calculators from `src/services/`.
- Also: stop loading all vouchers at startup; use paginated queries; dashboard figures from engine aggregates.
- Acceptance: tests compare T-format and ICAI totals; a generated 50,000-voucher test company opens every report in under 2 seconds (script `scripts/seed-bench.ts` can be reused).

**D5. The "Daily Books" end-to-end test.**
- Do: one Playwright test that, with only the keyboard, creates a company, creates ledgers, posts 30 vouchers of all core types, opens each core report, exports one to Excel and PDF, closes and reopens the app, and verifies the figures.
- Acceptance: green; I run the same steps myself.

**OWNER GATE D:** I perform the Daily Books test by hand and compare totals with my own workings.

### PHASE E: Security and recovery (about 2 to 3 weeks)

**E1. Real authentication.** *Built in task U5.* Here, only re-verify: a test calls the engine directly as DataEntry and the P&L is refused; a deactivated user cannot log in; the Owner can restore a backup and an Accountant cannot.
**E2. Edit log.** Verify version history, diff viewer and hash-chain verification work end to end, and are visible only to the right roles.
**E3. Backup and restore.** UI for backup now, list, restore (checksum and integrity check, keeps a copy of the current file), auto-backup, red warning when no backup in 7 days. Acceptance: backup, cancel a voucher, restore → voucher returns; a corrupted backup is refused.
**E4. Safe upgrades.** On start, back up and migrate older files; test with files from older versions.
**E5. Crash safety.** A script force-kills the app during saves 20 times; no corruption and the Trial Balance still balances.

**OWNER GATE E.**

### PHASE F: GST and inventory made real (about 6 to 8 weeks)

**F1.** Rate table as data with effective dates **[VERIFY WITH CA]**; GSTIN and PAN validation; place-of-supply logic; invoice numbering rules.
**F2.** Replace the screen-side calculations in the GST Hub with the engine's GSTR-1 and GSTR-3B generators; show tables with drill-down; JSON export validated automatically against the official schema files I will place in `docs/gst/` (do not invent schemas).
**F3.** Inventory: valuation (FIFO and weighted average) wired to the Stock Summary, negative-stock control, godown transfer, Stock Journal, reorder level.
**F4.** E-invoice and e-way bill JSON generation and "import IRP response" (the app is offline and cannot register invoices itself; say so in the UI).
**F5.** Tally XML export for all voucher types and Tally import of masters and vouchers into a **new** company with a preview and a reconciliation screen.
- Acceptance for each: tests plus an owner check. JSON files are only "done" when I confirm the official tool accepts them.

**OWNER GATE F.**

### PHASE G and beyond (only after Gate F)

Re-enable features in release order from `src/config/releaseScope.ts`, **one at a time, each rebuilt on real data**: v1.1 (TDS/TCS, advance-tax estimate, statutory calendar with editable due-date data and real filing status, bank reconciliation, cost centres), then v1.2 (educational trusts: real student, fee-head, class, demand and receipt tables with migrations; Fee Receipt voucher posting through the normal engine; DCB that ties to the Fees Receivable ledger; class annexure drill-down to student list; receipt-basis option; 80G donation receipts), then industries. For each, write the plan, the tests and the owner acceptance steps **before** coding. Use `docs/LekhaPro_Reality_Check_and_Fix_Plan.md` (R3 and R5) and `docs/LekhaPro_Build_Plan.md` as reference for scope and data models.

---

---

## 5. Design specification (referred to as D2 to D11)

> Numbering keeps the earlier plan: D2 layout, D3 themes, D4 users, D5 wizard, D6 voucher pickers, D11 wording. Section D1 (the problems found) is Section 3.2 above.

### D2. The target design

#### D2.1 Main window

```
+----------------------------------------------------------------------------------+
| LekhaPro | Company: Name v (F3) | FY 2026-27 (F2 date, Ctrl+F2 period) | Go To... (Alt+G) | Guided|Classic | Tools v | (R) Ravi, Owner v |
+----------------------------------------------------------------------------------+
| Home | Day Book x | Sales Voucher x |                                              |
+----------------------------------------------------------------------------------+
|                                                                                  |
|   (Guided mode)  Period selector, 5 quick actions, 4 summary cards, 2 lists      |
|   (Classic mode) "Gateway of LekhaPro": the menu only, centred, like Tally        |
|                                                                                  |
+----------------------------------------------------------------------------------+
| F2 Date | Ctrl+F2 Period | F3 Company | F4 Contra | F5 Payment | F6 Receipt | F7 Journal | F8 Sales | F9 Purchase | F11 Features | F12 Configure | Esc Back |
+----------------------------------------------------------------------------------+
```

- **The function-key ribbon moves to a slim strip at the bottom** (like Tally). That frees the right column. Each key is also clickable. The giant yellow Esc button goes away.
- **The Gateway menu** is one clean list: group heading, item name, hotkey letter underlined. No grey sub-lines (put them in a tooltip). Show only items the current entity type and user role may use.
- The top bar has **seven things at most**: logo, company, financial year, Go To, mode switch, Tools menu, user menu. Nothing else.
- Remove: the "WINDOWS APP" badge, the "LEKHAPRO WORKSPACE" label, the repeated company name, the reset-demo action.

#### D2.2 The Tools menu (opens with **Alt+T**; arrows and underlined letters to move)

| Group | Items |
|---|---|
| **Backup and Data** | Backup now (Ctrl+B); Restore from backup; Automatic backup settings; Export company data (Excel, Tally XML); Import from Tally |
| **Company** | Company details; Switch company (F3); Create new company; Close company; Financial year and period (F2, Ctrl+F2); Lock books up to a date; Close financial year |
| **Users** (Owner only) | Manage users; Change my password; Lock screen (Ctrl+L); Switch user; Log out |
| **Appearance** | Theme (5 choices); Text size; Mode (Guided / Classic, Ctrl+H) |
| **Records and Settings** | Change History; Company Features (F11); Screen Settings (F12); Installation Check |
| **Help** | Keyboard shortcuts (F1); User manual; About LekhaPro |

#### D2.3 The user menu (top right)

Shows the **name and role of the person actually logged in**: `Ravi, Owner`. Opens: Change my password, Lock screen, Switch user, Log out. If no one is logged in (first run) the app shows the login or owner-setup screen instead of the main window.

#### D2.4 Home screen cleanup (Guided mode)

| Fix | Rule |
|---|---|
| Header | One line: company name, entity type, financial year (same source as the top bar). Show GSTIN **only if the company has one**; otherwise show nothing |
| Quick actions | Five cards with **unique keys**: Cash Sale (Alt+F8 or the chosen key), Credit Invoice (F8), Purchase (F9), Receive Money (F6), Pay Supplier (F5). Full descriptions or no descriptions (never cut-off text) |
| Summary cards | Cash and bank, Receivables and payables, GST this month, Sales vs purchases. Neutral surface, **one** accent colour. Use green/red only for good/bad numbers |
| Empty states | "No entries yet. Press F8 to record your first sale." No "All accounts settled" or "Excess ITC" when nothing exists |
| Labels | Sentence case ("Cash and bank balances"), not ALL CAPS |

Classic mode home: no cards, just the Gateway menu (D2.1).

---

### D3. Themes (five, switchable, remembered)

#### D3.1 How it works (so changing a colour never means editing 500 files)

1. Define **colour tokens** as CSS variables in one file, `src/theme/themes.css`, one block per theme, selected by `data-theme="..."` on the `<html>` element.
2. Map the tokens to Tailwind **semantic names** (`bg-surface`, `bg-app`, `text-fg`, `text-fg-muted`, `border-line`, `bg-accent`, `text-on-accent`, `text-success`, `text-danger`, `text-warning`).
3. **Convert every screen to the semantic names** and delete the raw colour classes. The code has about 1,056 `slate-*`, 1,734 hex colours and 535 rainbow classes to convert. Do this with a **script (codemod)** that maps old classes to tokens folder by folder, then review screenshots.
4. Add a **lint rule or test that fails the build** if a component uses a raw colour class or hex colour outside `src/theme/`. This keeps it clean forever.
5. Save the choice in **app settings** (not `localStorage`) and apply it **before the first paint** to avoid a flash of the wrong theme.
6. Printed invoices and PDFs **always use a light print style**, whatever theme is on screen.

#### D3.2 The five themes (contrast ratios computed; all pass the 4.5:1 readability standard)

| Token | Ledger Light (default) | Paper | Midnight | Graphite | High Contrast |
|---|---|---|---|---|---|
| App background | `#F3F5F8` | `#F5F1E8` | `#0E1621` | `#161718` | `#000000` |
| Surface (cards, tables) | `#FFFFFF` | `#FFFCF5` | `#152231` | `#1F2123` | `#0A0A0A` |
| Primary text | `#17202B` | `#2A241B` | `#E8EEF6` | `#ECEDEE` | `#FFFFFF` |
| Secondary text | `#455064` | `#52483A` | `#B4C0CF` | `#BDC1C6` | `#F0F0F0` |
| Muted text | `#5F6B7C` | `#6B5F4E` | `#93A1B3` | `#9AA0A6` | `#D9D9D9` |
| Accent (buttons, focus) | `#1D4ED8` | `#8A4B0F` | `#E0A526` | `#6AA8FF` | `#FFD400` |
| Text on accent | `#FFFFFF` | `#FFFFFF` | `#16110A` | `#0B1220` | `#000000` |
| Borders | `#D3DAE4` | `#DDD3BF` | `#2A3A4D` | `#33373B` | `#FFFFFF` |
| Good / profit | `#0F7A3E` | `#1E6B3A` | `#4BC17B` | `#58C68A` | `#4DFF88` |
| Bad / loss | `#B42318` | `#A12A1A` | `#F47A6C` | `#FF8A80` | `#FF6B6B` |
| Warning | `#8A5300` | `#7A4A00` | `#E6B450` | `#F2C45A` | `#FFD400` |

Contrast of primary text on surface: Ledger Light 16.4, Paper 15.0, Midnight 13.8, Graphite 13.8, High Contrast 19.8. The lowest value anywhere in the table (muted text, Ledger Light) is 5.4, above the 4.5 minimum.

**Design rules for every theme:** one accent colour only; green and red are for numbers (profit/loss, Dr/Cr status) and errors; no gradients, glows or coloured icon tiles; one corner radius; borders are thin and quiet; cards on a quiet surface; tables with a light row separator and a hover row.

#### D3.3 Automatic check
A test script reads every theme's tokens and **fails if any text/background pair is below 4.5:1** (or 3:1 for large text and icons).

---

#### D3.4 Typography, spacing and text size (carried over from the old task C3)

- One font family: **Inter**, bundled for offline use (`@fontsource-variable/inter`), with Segoe UI as fallback.
- Body 14px, labels 13px, headings 18px and 22px, **nothing under 13px**. No ALL CAPS except table column headings. No wide letter-spacing.
- Spacing on a **4px scale**; buttons **36px** high; **one** corner radius everywhere.
- Numbers in tables use **tabular numerals** and are **right-aligned**.
- **Text size control** in Tools > Appearance: Small 15px, Normal 16px, Large 18px, Extra large 20px, saved in app settings, plus **Ctrl+Plus** and **Ctrl+Minus**. Text can be selected everywhere except buttons and tabs.

### D4. Real multi-user (replaces the role picker)

#### D4.1 The flow

1. **First run (no users):** Welcome screen, then **Set up the Owner account**: full name, username, password (at least 8 characters), confirm. The app shows a **recovery key once** and requires "I have saved it".
2. **Every later start:** a **Login screen** (username, password, Enter). Three wrong tries cause a 30-second wait; every failure is logged.
3. After login: the company list that **this user is allowed to open**.
4. **Lock screen** with Ctrl+L, and **automatic lock** after N idle minutes (default 15, Owner can change it).
5. **Manage Users** (Owner only): add a user, set the role, choose which companies they can open and with which role, reset a password (forces a change at next login), **deactivate** (users are never deleted, so history stays correct).
6. Every audit-log row and voucher records the **real user**.

#### D4.2 Roles and what each may do

| Action | Owner | Accountant | Data Entry | Auditor |
|---|---|---|---|---|
| Create and edit vouchers | Yes | Yes | Yes (current period only, own entries) | No |
| Cancel vouchers | Yes | Yes | No | No |
| Create ledgers/stock items (Alt+C) | Yes | Yes | Create only, no alter/delete **[CA CHOICE]** | No |
| View party balances and stock | Yes | Yes | Yes | Yes |
| Trial Balance, P&L, Balance Sheet | Yes | Yes | **No** | Yes (read-only) |
| GST returns and JSON export | Yes | Yes | No | View only |
| Backup now | Yes | Yes | No | No |
| Restore a backup | Yes | **No** | No | No |
| Lock dates, close financial year | Yes | No | No | No |
| Users, settings, delete company | Yes | No | No | No |
| Change History | Yes | Yes | No | Yes |

#### D4.3 Data and enforcement
- Tables in the app-level database: `users` (id, username, display name, salted password hash, active flag, must-change-password flag), `company_access` (user, company, role).
- Passwords hashed with Node's `crypto.scrypt` and a random salt per user. **No plain-text and no plain SHA-256.** The lock-date override password uses the same function.
- The login creates a **session in the main process**. **Every backend operation checks the session and a permission name** (for example `voucher.cancel`, `report.pnl`) **inside the handler.** Hiding a button is only cosmetic.
- **Test (must exist):** call the handlers directly as Data Entry and confirm P&L and cancel are refused.

---

### D5. The new-company wizard: entity types, industries, lean accounts

#### D5.1 Steps

1. **Type of organisation** (grouped, all visible):
   - *Individuals and firms:* Proprietorship, Individual Professional, Partnership Firm, LLP, HUF, AOP/BOI
   - *Companies:* Private Limited, One Person Company, D8 Company
   - *Trusts and societies:* Charitable Trust, Educational Trust, Co-operative Society, Housing Society / RWA
2. **Industry** (filtered by step 1; examples: Trader/Wholesale, Retail/POS, Manufacturer, Service/Professional, Contractor, Restaurant, Pharma distribution, Clinic, Transport, Real estate, Coaching, School). Each card lists what you get, with a tick for **built** and a grey "Coming soon" tag for **not built yet**. Not-built features are never switched on. A **Custom** option lets the user pick features.
3. **Basics:** name, address, state, PAN, GSTIN (validated), registration type.
4. **People:** proprietor, partners (with share %), trustees or directors, depending on type.
5. **Financial year and books-beginning date.**
6. **Add common ledgers** (tick the groups of ledgers you want; see D5.3).
7. **Review and create** (Ctrl+Enter).

#### D5.2 A real "readiness" label, not a hand-written one
- A script creates a temporary company for **every entity type** and checks: the 28 groups exist, every group and ledger maps to a statement line, the ICAI or Schedule III Balance Sheet balances on an empty company, and unmapped accounts are zero.
- It writes `docs/ENTITY_READINESS.md` and sets each type's status in the registry to **Ready**, **Partly ready** or **Coming soon**.
- The wizard **shows every type** and labels it with this status. **Coming soon** types are visible but cannot be created. Delete the hand-written `available: true` flags from the wizard code.

#### D5.3 Lean chart of accounts plus optional common ledgers
**Rule:** a new company starts with **at most about 15 ledgers**, not 79.

| Starts with | Notes |
|---|---|
| Cash, Profit & Loss A/c (reserved), owner's capital and drawings (or the type's equivalent), Sales, Purchases, Round Off | |
| GST ledgers (6: input and output CGST, SGST, IGST) | Only if the company is GST-registered; composition dealers get the composition ledger instead |

**Optional common ledgers** (ticked in step 6 and available later from *Tools > Company > Add Common Ledgers*): Common expenses (rent, salaries, electricity, telephone, travelling, printing and stationery, bank charges, interest paid, depreciation, office expenses); TDS (payable and receivable); Reverse charge; Fixed asset classes; Statutory dues and provisions; Exempt and export sales.

**Naming rules for every seeded and new ledger:**
- **No brackets, no codes, no percentages in names.** `Sales (Interstate)` is not needed at all: the GST engine already chooses IGST or CGST+SGST from the place of supply, so one `Sales` ledger is enough. `Sales (GST 18%)` style names are not needed either.
- Put codes in the **Alias** field instead: ledger `TDS on Contractors`, alias `194C`. The picker searches names **and** aliases.
- Names in plain English, first letter of each word capitalised.

---

### D6. Voucher account pickers: show only the right accounts

#### D6.1 Rules (one table, kept as data in one file)

A ledger is offered in a field if it sits under an **allowed group or any of that group's sub-groups**. Every picker also hides: inactive ledgers, reserved ledgers (Profit & Loss A/c), and (in Contra) the account already chosen on the other side.

| Voucher | Field | Show only ledgers under |
|---|---|---|
| **Contra** | Both sides | Bank Accounts, Cash-in-Hand, Bank OD A/c |
| **Payment** | Account (money going out) | Bank Accounts, Cash-in-Hand, Bank OD A/c |
| | Particulars (paid to) | Sundry Creditors, Sundry Debtors, Direct and Indirect Expenses, Duties & Taxes, Loans (both), Capital and drawings, Fixed Assets, Loans & Advances, Deposits, Provisions. **Hide** Sales, Purchase, Cash and Bank |
| **Receipt** | Account (money coming in) | Bank Accounts, Cash-in-Hand, Bank OD A/c |
| | Particulars (received from) | Sundry Debtors, Sundry Creditors, Direct and Indirect Incomes, Loans, Capital, Loans & Advances, Deposits. **Hide** Sales, Purchase, Cash and Bank |
| **Sales** | Party | Sundry Debtors, Cash-in-Hand, Bank Accounts |
| | Sales ledger | Sales Accounts |
| | Tax | Duties & Taxes (GST ledgers only) |
| | Extra charges and discounts | Direct and Indirect Expenses and Incomes, Round Off |
| **Purchase** | Party | Sundry Creditors, Cash-in-Hand, Bank Accounts |
| | Purchase ledger | Purchase Accounts |
| | Tax | Duties & Taxes (GST ledgers only) |
| | Extra charges and discounts | Direct and Indirect Expenses and Incomes, Round Off |
| **Credit Note** (sales return) | Party | Sundry Debtors (and Cash/Bank for refunds) |
| | Sales ledger | Sales Accounts |
| **Debit Note** (purchase return) | Party | Sundry Creditors (and Cash/Bank for refunds) |
| | Purchase ledger | Purchase Accounts |
| **Journal** | All lines | Every ledger **except** Cash-in-Hand, Bank Accounts and reserved ledgers **[VERIFY in your Tally and with your CA; some accountants post depreciation or adjustments that touch no cash]** |

- The Payment and Receipt rules above are my recommended design; **please confirm each row against how you work in Tally** and correct the table before it goes into code.
- **Show all ledgers:** every picker has a toggle (pick a free key, add it to the shortcut map) for the rare case the filter hides something the accountant really needs. Using it is logged.
- Default selection: on Payment and Receipt the Account field starts on **Cash** or the **last used bank**, with focus ready on Particulars.

#### D6.2 How a ledger is displayed (no brackets, no raw ids)

```
Search...                                              
---------------------------------------------------------
Sharma Traders              Sundry Debtors     12,500.00 Dr
Singh Hardware              Sundry Debtors      3,200.00 Cr
+ Create "Sing" as a new ledger   (Alt+C)
```

- **Main text:** the ledger name only. **Group:** small muted text on the right, **not in brackets**. **Balance:** muted, right-aligned, with Dr/Cr (not shown for expense/income heads).
- **Never print an internal id.** If a group name is missing, show nothing and log an error.
- **Search** matches the name, alias, GSTIN and phone. **Sort:** recently used first, then A to Z.
- **Create option** at the bottom opens Alt+C pre-filled with what was typed.

#### D6.3 Where it lives
- `src/shared/ledgerPickerRules.ts` holds the table as **data** (voucher type, field, allowed group names, hidden group names) plus a function `getPickerLedgers(voucherType, field, ledgers, groups, context)`.
- **One shared picker component** replaces the separate lists in `VoucherVisualGrid.tsx`, `VoucherLedgerGrid.tsx` and `VoucherStockGrid.tsx`.
- **Tests:** for every voucher type and field, create a company and assert the exact allowed and hidden ledgers. A Contra voucher must **never** list a debtor, expense or sales ledger.

---

### D11. Naming and wording standard (clear, specific, professional)

**Owner's instruction:** no generic names. Every label must say exactly what the user gets. Two examples you gave, "ICAI" and "Windows app", show the problem, and the code has many more.

#### D11.1 What is wrong today (found in the menus, ribbon and cards)

| Current text | What is wrong |
|---|---|
| `WINDOWS APP` badge | Says nothing about the software. The user already knows it is a Windows program |
| `LEKHAPRO WORKSPACE` | Filler word; repeats the company name |
| `ICAI Non-Corporate Vertical / T-View` (Balance Sheet) | An institution's abbreviation used as if it were the name of a report. The user cannot tell what they will see |
| `GST Returns Hub`, `TDS & Tax Center`, `Hub: GST Returns` | "Hub" and "Center" add nothing; US spelling |
| `Atomic .lekhabak Archive Hub` | Technical and decorative. The user wants a backup |
| `Utilities / XML` | Vague word plus a file format |
| `Company Features: Industry modules, GST, TDS, DCB` | Four unexplained terms in one line |
| `School / Trust DCB` | DCB is not spelled out |
| `Edit Log: Companies Act 3(1) version history` | A legal rule as a label; wrong for a proprietorship |
| `TOTAL LIQUID FUNDS`, `INPUT TAX CREDIT (ITC CARRY FWD)` | ALL CAPS and abbreviations |
| `Visual Mode` / `Tally Classic` | "Visual" says nothing about the mode; a competitor's product name is used as a mode name |
| Ribbon: `Modules/Setup`, `Options`, `Search All`, `Adjustment`, `Vendor Bill`, `Purch. Return`, `Select Co.` | Vague, abbreviated or inconsistent |

#### D11.2 The rules (you must follow all of them)

1. **Name the thing by what it is or does.** "Balance Sheet", not "ICAI Vertical View".
2. **Authorities and platforms never appear in a label.** The name ICAI appears **only** in a report footer or in help, written out in full: *"Format follows the Institute of Chartered Accountants of India (ICAI) Guidance Note on Financial Statements of Non-Corporate Entities."* The word "Windows" never appears in the product.
3. **No filler words** in labels: Hub, Center/Centre, Workspace, Engine, Archive, Atomic, Smart, Pro, Suite, Module, Plugin, Pack, Management. Use **Home** instead of "Dashboard".
4. **One concept, one name, everywhere.** Use the glossary in 11.6. Never call the same thing "company" on one screen and "entity" or "workspace" on another.
5. **Abbreviations.** Only these may appear alone, because every Indian accountant knows them: **GST, GSTIN, TDS, TCS, PAN, HSN, SAC, PF, ESI, FY, Dr, Cr, UPI, MSME, A/c**. Everything else is **spelled out**. If a short form is truly needed, write *"Full name (SHORT)"* the first time on a screen and show the meaning on hover. Examples to spell out: *Demand, Collection and Balance (DCB)*, *Input Tax Credit*, *Bank Reconciliation*, *Reverse Charge*, *Invoice Reference Number (IRN)*, *Income and Expenditure*.
6. **Menu text:** at most **three words**, sentence case, no `&`, no `/`, no brackets (write "and"). A menu item may have **one short hint line** (up to 10 words) saying what the user gets.
7. **Buttons:** verb plus object: *Save Voucher*, *Create Company*, *Restore Backup*. Never "OK", "Submit" or "Go".
8. **Messages** say what happened, why, and what to do next. No bare codes, no exclamation marks, no emoji, **no ALL CAPS**. Example: *"The backup could not be saved because the drive is full. Free some space or choose another folder."*
9. **Two vocabularies, one setting.** **Guided mode** uses plain words (Money In, Money Out). **Classic mode** uses accountant words (Dr, Cr, Ledger, Narration). Both come from **one file**, `src/content/labels.ts`. No screen contains hard-coded user-facing text.
10. **Indian formats and spelling:** ₹1,23,456.00; dates as 24-11-2026; financial year as *FY 2026-27*; Indian English (colour, centre, organisation).
11. **The Tally name** appears only where compatibility is the point (*Import from Tally*, *Export to Tally*, *Tally key equivalents*). It is **never** the name of a mode, a screen or a theme. (This is a design caution, not legal advice; confirm trademark questions with a lawyer.)

#### D11.3 Replacement list (use exactly these)

**Top bar and modes**

| Now | Use |
|---|---|
| `WINDOWS APP` badge | *(delete)* |
| `LEKHAPRO WORKSPACE` | *(delete; show only the company name)* |
| `Visual Mode` | **Guided Mode** |
| `Tally Classic` | **Classic Mode** |
| `Owner` button | The signed-in user's name and role, for example *Ravi (Owner)* |

**Gateway menu (label / hint line)**

| Now | New label | New hint line |
|---|---|---|
| Create Master | Create Master *(Guided: Add Account or Item)* | Ledgers, groups, stock items, units |
| Alter Masters | Alter Master *(Guided: Edit Account or Item)* | Change or remove existing accounts and items |
| Partners & Capital | Partners' Capital | Each partner's capital, drawings and profit share |
| Vouchers Entry | Enter Vouchers *(Guided: Record Transactions)* | Sales, purchase, receipt, payment, journal |
| Day Book Register | Day Book | Every voucher in date order |
| Banking & BRS | Bank Reconciliation | Match bank statement with your books |
| Balance Sheet / *ICAI Non-Corporate Vertical / T-View* | Balance Sheet | Assets and liabilities on a date |
| Profit & Loss A/c / *Operating Revenues & Expenses* | Profit and Loss | Income, expenses and net profit for a period |
| Trial Balance / *Debit / Credit Verification* | Trial Balance | Closing balance of every ledger |
| Stock Summary / *Inventory Qty & Valuation* | Stock Summary | Quantity and value of each item |
| GST Returns Hub | GST Returns | GSTR-1, GSTR-3B and GSTR-2B comparison |
| TDS & Tax Center / *Challan 281 & Advance Tax* | TDS and Advance Tax | Tax deducted, payments and instalment estimate |
| Compliance Calendar | Due Dates | GST, TDS and income tax dates with filing status |
| Warehouse & Batches | Godowns and Batches | Stock by location, batch and expiry date |
| School / Trust DCB | Fee Collection | Class-wise fee demand, receipts and balance |
| Edit Log (Audit Trail) / *Companies Act 3(1)...* | Change History | Who created, changed or cancelled each entry, and when |
| Company Features / *Industry modules...* | Company Features | Turn features on or off for this company |
| Backup & Restore / *Atomic .lekhabak Archive Hub* | Backup and Restore | Save a copy of your data or restore one |
| Utilities / XML | Tally Import and Export | Move data between Tally and LekhaPro |
| Year-End Closing | Close Financial Year | Carry balances forward to the next year |
| Capital Accounts Note / *ICAI partner movements & tie-out* | Partners' Capital Accounts | Opening balance, additions, drawings, closing balance |

**Balance Sheet and Profit and Loss format switch**

| Now | Use |
|---|---|
| `ICAI` / `T-Format` / `T-View` | **Vertical format** and **Horizontal format** |
| Footer on the vertical format | *Format follows the ICAI Guidance Note on Financial Statements of Non-Corporate Entities* (organisation named in full, in the footer only) |

**Function-key strip (name / hint)**

| Key | New |
|---|---|
| F2 | Change Date (one date) |
| Ctrl+F2 (also Alt+F2) | Change Period (From and To) |
| F3 | Select Company (open, switch or create) |
| Alt+F3 | Company menu |
| F1 | Keyboard Shortcuts |
| F4 | Contra (bank and cash transfers) |
| F5 | Payment (money out) |
| F6 | Receipt (money in) |
| F7 | Journal (adjustments) |
| F8 | Sales Invoice |
| F9 | Purchase Bill |
| Alt+F5 | Debit Note (purchase return) |
| Alt+F6 | Credit Note (sales return) |
| F11 | Company Features |
| F12 | Screen Settings |
| Alt+G | Search |
| Esc | Back |

**Home cards**

| Now | Use |
|---|---|
| TOTAL LIQUID FUNDS | Cash and bank balance |
| RECEIVABLES (TO RECEIVE) / PAYABLES (TO PAY) | Amount to receive / Amount to pay |
| GST LIABILITY | GST this month |
| INPUT TAX CREDIT (ITC CARRY FWD) | GST input tax credit available |
| OUTPUT TAX (SALES) / INPUT TAX (PURCHASES) | GST collected on sales / GST paid on purchases |
| TOP PARTIES OUTSTANDING | Largest pending balances |
| `+ Cash Sale`, `+ Credit Invoice` | Cash Sale, Credit Invoice (no plus signs) |

**Wizard and other labels**

| Now | Use |
|---|---|
| Ready / Beta / Coming soon | **Ready** / **Partly ready** / **Coming soon** |
| AOP / BOI | Association of Persons / Body of Individuals |
| HUF | Hindu Undivided Family |
| D8 Company | D8 Company (Non-profit) |
| Add ledger pack | Add Common Ledgers |
| System Check | Installation Check |
| Features and plugins | Company Features |
| Configure | Screen Settings |
| Dashboard | Home |
| `.lekha` / `.lekhabak` | Show *Company file* and *Backup file*; show the extension only in file dialogs |

#### D11.4 Product names

| Where | Text |
|---|---|
| Window title | `LekhaPro` (plus the company name and financial year when a company is open) |
| Installer file | `LekhaPro-Setup-1.0.0.exe` |
| Program and shortcut name | `LekhaPro` |
| About screen | `LekhaPro 1.0.0`, build date, licence note |
| Data folder | `Documents\LekhaPro` |
| Descriptions | Never "Windows App", "Pro Edition", "Workspace" |

#### D11.5 How an abbreviation is shown

- A small `Term` component wraps every non-standard abbreviation. It prints the **full name** the first time on a screen and shows the **meaning on hover**.
- Help has a **Glossary** screen with every term, generated from the same file.

#### D11.6 Glossary (the master list; keep in `docs/GLOSSARY.md` and in the app)

| Use this word | Never use | Meaning |
|---|---|---|
| Company | Workspace, entity, organisation (in menus) | The books you are working in |
| Financial year | Fiscal, session | April to March period |
| Ledger | Account head | One account in the books |
| Group | Category (for accounts) | A set of ledgers |
| Voucher | Entry, transaction (in Classic mode) | One recorded transaction |
| Backup file | Archive, snapshot | A saved copy of company data |
| Company Features | Plugins, modules, add-ons | Things you can turn on or off |
| Home | Dashboard | The first screen |
| Change History | Audit trail (in menus) | Record of who changed what |
| Input tax credit | ITC | GST paid on purchases that can be set off |
| Demand, Collection and Balance | DCB | Fees due, received and pending |
| Reverse charge | RCM | GST paid by the buyer instead of the seller |
| Bank reconciliation | BRS | Matching books with the bank statement |

#### D11.7 How it is enforced (so it cannot slide back)

1. **One source of text:** all user-facing words live in `src/content/labels.ts` with `guided` and `classic` versions. No hard-coded text in screens.
2. **`npm run check:wording`** scans the code and **fails** on: banned words (Hub, Center, Workspace, Engine, Archive, Atomic, Smart, Suite, Module, Plugin, Pack, Windows App), ALL-CAPS strings longer than four letters (except approved abbreviations), `&`, `/` or brackets in labels, exclamation marks, emoji, "Tally" used outside the compatibility labels, and abbreviations outside the approved list that are not wrapped in `Term`.
3. This script runs inside `npm run check`, so a violation blocks the task.
4. A test fails if any theme or mode is missing a label.

#### D11.8 Examples: messages

| Now | Use |
|---|---|
| "Error: DB_NOT_FOUND" | "LekhaPro could not open the company file. It may have been moved or deleted. Choose Open Company to find it." |
| "Success!" | "Voucher saved." |
| "Are you sure?" | "Cancel this voucher? It stays in the Change History and cannot be reused." |
| "No data" | "No entries yet. Press F8 to record your first sale." |

---

## 6. Reporting format at the end of every task

```
TASK: <id and name>
WHAT CHANGED (plain English, max 5 lines):
FILES CHANGED:
EVIDENCE: <pasted output of npm run check / test:e2e>
HOW I (THE OWNER) VERIFY: <exact keys to press and exactly what I should see>
COMMIT: <one-line message and id>
RISKS OR QUESTIONS:
```

---

## 7. Start now

1. Read `AGENTS.md`, this whole file, and skim the other files in `docs/` (they are references, not task lists).
2. Create `docs/PROGRESS.md` with one table row for every task in Section 4 in the order of Section 3A (A1 to A6, B1 to B4, C1, C2, U1, U1b, U2 to U9, C6, N1 to N4, D1 to D5, E1 to E5, F1 to F5), each with status `todo`.
3. Show me the **Phase A plan** (max 15 lines) and wait for my "go".
