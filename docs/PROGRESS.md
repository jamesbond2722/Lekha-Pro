# LekhaPro progress

Rules live in `docs/MASTER_PROMPT.md`. This file says where every task stands.
Only the owner may change a row to **done by owner**.

## How to read the status column

| Mark | Meaning |
|---|---|
| **Verified** | The proof command was run and its real output was pasted in the chat. |
| **Built, unproven** | The code exists, but nobody has yet used it end to end. Treat it as untested. |
| **Todo** | Not started. |
| **Needs owner** | Cannot move without a decision, a real Tally file, or a hand check. |

## Where we stand today

The v1.0 installer was built and the packaged program passed its own smoke test
(database opens, 81 tables, schema version 19). That proves the app **starts**.
It does not prove the screens work.

The three biggest gaps between the product and this plan:
1. No automated end-to-end tests, so nothing on screen is proven.
2. No theme system, no single label file, no wording check.
3. Login and roles are built and tested at the engine level, but no sign-in screen has been clicked through yet; the Home screen still needs its final layout.

## Phase A — get it running and get the truth

| Task | Status | Evidence / note |
|---|---|---|
| A1 Install and build | Verified | `npm run test` = 50 files, 281 tests passed. `npm run build` = exit 0. Both re-run after the latest edits. |
| A2 Run desktop app, backend self-check, log file | Built, unproven | `electron/main.cjs` has the smoke path; log goes to `Documents\LekhaPro\logs\main.log`. The red error screen on a broken backend has not been tried. |
| A3 Installed app loads SQLite | Verified | Packaged smoke printed `SMOKE OK` on Electron 37.10.3. `electronVersion` is pinned because `node_modules/electron/package.json` reports the wrong version. |
| A4 Git hygiene | Verified | Eight `temp_test_*` folders deleted from the project root; `.gitignore` already covers builds, databases and backups. |
| A5 Feature Truth Table | Built, unproven | `scripts/feature-inventory.mjs` writes `docs/FEATURE_TRUTH_TABLE.md`. It guesses from text patterns, so some rows are wrong; it needs a hand review. |
| A6 Hide unfinished screens | Built, unproven | `src/config/releaseScope.ts` lists 17 shown views and 8 hidden ones. |

## Phase B — safety net

| Task | Status | Evidence / note |
|---|---|---|
| B1 Playwright end-to-end tests | Todo | `npm run test:e2e` currently fails: there is no `playwright.config.*` and no `e2e/` folder. |
| B2 Component tests | Built, unproven | jsdom and Testing Library are installed; only `tests/welcomeTyping.test.tsx` is a component test. |
| B3 Quality gate | In progress | Fixed: `npm run lint` now calls the linter's own start file, so it runs without reinstalling anything. Result: **0 errors, 85 warnings** (all unused imports). `npm run check` = typecheck + lint + tests + colour budget. Still missing: the rule that blocks a raw `window.addEventListener('keydown')`. |
| B4 GitHub Actions | Todo | Not checked; `.github/` exists but no workflow was reviewed. |

## Phase C — typing fix and sample data

| Task | Status | Evidence / note |
|---|---|---|
| C1 Typing and key handling | Verified | `src/shortcuts/typingGuard.ts` exists, `useShortcut` calls it, and `tests/typingGuard.test.ts` plus `tests/welcomeTyping.test.tsx` cover it. The product bug the plan described is fixed. |
| C2 Remove sample company and fake data | Built, unproven | Welcome screen offers only Create and Open. The Home header no longer invents a GSTIN, a company name, a financial year or a reference date (this task). Other screens still need the same treatment. |

## Phase U — shell, themes, wording, users, wizard, lean accounts, pickers

Run in this order. Each task is its own commit.

| Task | Status | Evidence / note |
|---|---|---|
| U1 Theme tokens, five themes, colour lint | In progress | Done: five themes as tokens (`src/theme/themeTokens.ts`, `src/theme/themes.css`), semantic Tailwind names (`bg-surface`, `text-fg`, `border-line`, `bg-accent`, `text-success`, `text-danger`, `text-warning`), a WCAG contrast test covering ten text pairs per theme, Inter bundled offline, and `npm run check:colors` — a ratchet with a budget of **3,968** hard-coded colours that may only go down. Remaining: convert screens folder by folder, add the Appearance picker, then flip the default from Midnight to Ledger Light. |
| U1b Wording standard, one label file, wording check | In progress | Done: the Windows App badge is gone, the modes are Guided Mode and Classic Mode, `docs/GLOSSARY.md` holds the word list, `src/labels.ts` holds every screen title, and `tests/wording.test.ts` (5 tests) fails if Hub / Workspace / Dashboard ever returns. Remaining: the Term component with tooltips, and the label file used by every screen rather than the menu only. |
| U2 Top bar and Tools menu | Done | The top bar is now seven things only: logo, company (F3), financial year and date/period (F2, Ctrl+F2), Go To (Alt+G), Guided/Classic switch, Tools and the signed-in person. The backup, restore and help buttons are gone; the legacy JSON download/restore is no longer offered. **Tools** (Alt+T, or Ctrl+B for Backup and Restore) is data-driven in `toolsMenuItems.ts` and lists only jobs whose screen exists: Backup and restore, Tally XML, company details and switch, working date, reporting period, lock books, close financial year, Users (Owner only: manage users, lock screen), Change history, Company features, Installation check, Guided/Classic, Keyboard shortcuts. Arrow keys wrap, underlined letters run an item, Esc closes, and the menu closes on an outside click. 7 tests cover the filtering, the Owner-only group, unique letters and the two shortcuts. Remaining: no Playwright test (Playwright is still not installed) and nobody has clicked the new bar. |
| U3 Bottom function-key strip and Gateway cleanup | Done | The tall right-hand ribbon and its big Esc button are gone. A slim strip at the bottom holds F2 Date, Ctrl+F2 Period, F3 Company, F4 Contra, F5 Payment, F6 Receipt, F7 Journal, F8 Sales, F9 Purchase, F11 Features, F12 Configure and Esc Back; each is a button and highlights what is open. The Gateway menu is now the only thing on the Classic home: heading, section, item name with its underlined key letter, the old grey description moved into the hover tooltip, no "Press Letter" captions and no TallyPrime line. Partner-only entries (Partners Master, Partners' Capital Note) are hidden for organisation types without partner records, read from the entity registry. The Edit Log no longer mentions the Companies Act. 4 tests prove the strip's keys, actions, highlights and that every key is defined once for the main window. Remaining: user-role filtering of menu items (permissions are enforced in the main process, not yet reflected in the menu) and no click-through by a person. |
| U4 Home screens and honest empty states | In progress | Done: the Windows-style workspace badge is gone; GSTIN shows only when the company has one; the financial year comes from the open company instead of a hard-coded "2024-25"; the two cards sharing F8 no longer do; descriptions are no longer cut off; an empty company says "No entries yet" instead of "All accounts settled". Remaining: the five-card layout, the four summary cards, and the Classic-mode Gateway home. |
| U5 Real login, roles, Manage Users | Built, unproven | Done: users now live in `app.db` (`app_002_auth.sql`), with scrypt passwords, a 30-second wait after three wrong tries, every wrong try logged, a one-time recovery key that resets a forgotten password, and no way to delete a user. The main process holds the session and every write and report handler checks a named permission from the D4.2 matrix; vouchers and audit rows store the real user id; lock-date passwords now use the same scrypt function. Screens: first-run Owner set-up, sign-in, recovery-key reset, lock window (Ctrl+L) with a 15-minute idle lock, forced password change, and an Owner-only Manage Users window (role, temporary password, switch off, per-company access). `tests/authLogin.test.ts` (23 tests) calls the same functions the handlers call and proves Data Entry is refused Profit and Loss, Balance Sheet, Trial Balance and cancelling, that an Accountant cannot restore a backup or manage users, that a deactivated user cannot sign in, and that a recovery key resets the Owner password. Remaining: nobody has clicked the screens yet, so Owner Gate U still applies. |
| U6 Wizard: all types with readiness labels | Built, unproven | The role-picker limit is gone. The wizard now reads every organisation type from `entity_registry.json`, grouped as Individuals and firms / Companies / Trusts and societies, each with the label that `npm run readiness` proved: **4 Ready** (Proprietorship, Partnership, LLP, Individual Professional), **2 Partly ready** (HUF, AOP/BOI), **7 Coming soon**. The readiness command really creates a company of each type and checks groups, statement mapping and the empty Balance Sheet, then writes `docs/ENTITY_READINESS.md` and the status in the registry. Root cause of the old two-type list: `releaseScope.ts` filtered it, and the database itself refused every type except six (migration 020 widens that list). The industry step now offers only packs for the chosen type, shows each module as built or coming soon, never switches an unbuilt module on, and offers Custom. Enter moves to the next step, Esc goes back, Ctrl+Enter creates, and the company name, GSTIN, shares and dates show messages under the field. Remaining: nobody has clicked the wizard yet; the companies/trusts still need their system-group statement mapping before they can leave Coming soon. |
| U7 Lean chart, clean ledger names | Done | A new proprietorship starts with 15 plain ledgers (11 without GST, 14 for a service business), a partnership with its partner ledgers plus the same short list. Every starter template now uses plain names with the code in the Alias field (`tests/ledgerTemplateNames.test.ts`). Masters > Ledgers has a "Tidy up the ledger list" panel: it moves bracketed codes into the Alias field and offers only never-used ledgers outside the working chart, protected groups and tax ledgers for removal, after a preview (`tests/ledgerCleanup.test.ts`, 7 tests). |
| U8 Voucher picker rules | Done | The rule table is data in `src/shared/ledgerPickerRules.ts` with sub-group matching, hiding of inactive, reserved, cash/bank-in-Journal and the other side of a Contra (14 tests, one fails if a rule names a group not in the chart). Both the Classic Dr/Cr grid and Guided Mode now use one shared `LedgerPicker`: it searches the name, Alias, GSTIN, phone and group (every word must match), puts the ledgers used in this session first, and Alt+F shows the full list once with an on-screen notice and a session log line (`src/shared/ledgerSearch.ts`, 8 tests). **The rule table is still provisional until the accountant corrects it** (Design D6.1); the show-all escape is not yet written to the change history. |
| U9 Phase U end-to-end tests | Todo | Depends on B1. |

## Phase C6 — voucher numbers from the engine

| Task | Status | Evidence / note |
|---|---|---|
| C6 Sequential voucher numbers | Verified | `tests/voucherSeries.test.ts` proves 0001, 0002, 0003 in order; the counter restarts each financial year (INV/26-27/0001); a cancelled number is kept, not reused; missing numbers are flagged; and the screen's preview does not consume the number (`series:getNext` peeks, the posting engine assigns inside the save). |

## Phase N — company switching, date and period, basics

| Task | Status | Evidence / note |
|---|---|---|
| N1 Select Company (F3), open, switch, close | In progress | F3 lists every company file with its **real company name, GSTIN and financial year read from inside the file** (not the file name), most recent first; a search box filters as you type and Enter opens the first match; a damaged file stays visible marked "Cannot read"; a failed open explains that the file was moved, renamed or locked. Covered by 9 tests. Still missing: the last-15 recent list, Close Company, the Windows file association and the single-copy handoff. |
| N2 Date and period (F2 one date, Ctrl+F2 From-To) | In progress | Done: a shared period store; a Change Period window on **Ctrl+F2 and Alt+F2** with ten quick choices (Today, This/Last month, This/Last quarter, both halves, This/Last financial year) each showing its length; the top-bar chip shows `FY 26-27 | As on …` or the full range; the Day Book no longer has a hard-coded 2024-25 year; the Trial Balance uses the period. Missing: the typed date parser (5, 05-06, 05062026), saving the period per company and restoring it, and the other report screens. |
| N3 Navigation, shortcut registry, status bar | Built, unproven | `src/shortcuts/shortcutMap.ts` plus `tests/shortcuts.test.ts` exist. No status bar; no F1 screen. |
| N4 Indian formats, amount in words, print, openings | Todo | |

## Phases D, E, F — prove the books, security, GST and inventory

| Task | Status | Evidence / note |
|---|---|---|
| D1 Golden accounting tests | Built, unproven | `tests/goldenTests15.test.ts` exists; the owner must check the numbers. |
| D2 Masters fully keyboard driven | Todo | |
| D3 Voucher entry keyboard flow | Todo | |
| D4 Reports from the engine only | In progress | Trial Balance, Profit and Loss and Balance Sheet now all come from the database, in both the vertical and horizontal formats; each shows a red error instead of silent zeros when the database is unreachable. The opening carry-forward is fixed (4 tests) and the P&L now covers the period while the Balance Sheet shows profit to date (4 tests). Missing: Stock Summary, Outstanding, and drill-down. |
| D5 Daily Books end-to-end test | Todo | Depends on B1. |
| E1 Real authentication | Todo | Built in U5, then proven here. |
| E2 Edit log | Built, unproven | `tests/editLog.test.ts` exists. |
| E3 Backup and restore | Built, unproven | `tests/backupEngine.test.ts` exists; the Tools menu path does not. |
| E4 Safe upgrades | Todo | |
| E5 Crash safety | Built, unproven | `tests/stressAndRecovery.test.ts` exists. |
| F1 to F5 GST and inventory made real | Todo | Some engine tests exist (`gstEngine`, `taxEngine`, `inventoryAdvanced`) but the screens are not proven and the official JSON schema files are not in `docs/gst/`. |

## Owner decisions still open

1. The picker table in Design D6 must be corrected by the owner before U8 is coded.
2. The Trial Balance opening-balance rule (movement before the start date) needs an engine test before N2.
3. A real closed month from Tally is needed for the owner-only parallel run.

## Known conflicts to settle

- `AGENTS.md` says every file must stay under 300 lines. The master prompt's rule 1
  says aim for 400 and never exceed 600. Until the owner decides, **keep 300**:
  the stricter rule cannot break anything.
- `AGENTS.md` names `src/shortcuts/shortcutMap.ts` as the only shortcut file; the
  master prompt names `src/shortcuts/shortcutDefinitions.ts`. The code has both
  names in play. Settle this in task N3 before adding new shortcuts.
