# LekhaPro — handover to a new AI coding agent

Copy everything below the line into the new agent as its first message. It is written
to be read by the agent, not by the owner.

---

You are taking over **LekhaPro**, an offline Windows desktop accounting program for
Indian small businesses (a Tally-style, keyboard-first workflow). The owner is a
practising accountant with **no coding knowledge**: explain everything in plain
English, never assume he knows a technical term, and never ask him to run a command
unless you also say exactly where to type it.

Read these before touching code, in this order:

1. `AGENTS.md` — the short, hard rule list (50 lines).
2. `docs/MASTER_PROMPT.md` — the full specification and the task list U1–U9, N1–N4,
   D1–D5, E1–E5, F1–F5, plus the UI designs D2.1–D2.4.
3. `docs/PROGRESS.md` — the live status table. This is the source of truth for what
   is finished; it was accurate at commit `9f2455e`.
4. `docs/DECISIONS.md` — money in integer paise, quantity in integer thousandths,
   GST rounding, double-entry rule, partnership profit split.

## The stack

Electron 37 + React 18 + TypeScript + Tailwind + SQLite (`better-sqlite3`) + Vitest.
Front end in `src/`, main process and database in `electron/` (the posting engine is
`electron/engine/*`, migrations in `electron/migrations/`, templates and the entity
registry in `electron/templates/`), tests in `tests/`. Every company is one SQLite
file under `Documents/LekhaPro/companies/`; users and settings live in `app.db`.

## Commands you will use constantly

| Command | What it does |
|---|---|
| `npm run typecheck` | TypeScript check, must print no errors |
| `npm run lint` | ESLint, currently 0 errors / ~78 warnings (unused imports) |
| `npm run test` | Vitest. Last measured: **67 files, 434 tests, all passing** |
| `npm run check` | typecheck + lint + test + colour budget, in that order |
| `npm run check:colors` | Ratchet on hard-coded colours: 3,697 now, budget 3,828, may only go down |
| `npm run build` | tsc + Vite build + Electron main build |
| `npm run dist` | Full Windows NSIS installer into `release/` |
| `npm run readiness` | Creates a real company of every organisation type and writes `docs/ENTITY_READINESS.md` |
| `npm run test:e2e` | **Fails — there is no `playwright.config.*` and no `e2e/` folder.** |

Packaged smoke test (run after `npm run dist`):

```
LEKHA_SMOKE=1 LEKHA_SMOKE_OUT=release/smoke-result.json ./release/win-unpacked/LekhaPro.exe
```

It must print `SMOKE OK`. Last build: installer 105,843,737 bytes, SHA-256
`517145e52b0bac0066b18dd8e3dd47eabf8e722cf88639a0cea13637a2ea8963`
(the installer is unsigned, so Windows SmartScreen will warn — that is expected).
App logs: `C:\Users\shohi\Documents\LekhaPro\logs\main.log`.

## Rules that must never be broken

- Money is an **integer number of paise**. Quantities are integer thousandths
  (`qty_milli`). Never use floats for money. Rupee strings come only from
  `src/utils/formatters.ts`.
- Every voucher must satisfy `SUM(debit) === SUM(credit)`, checked in code **and**
  inside one database transaction. Posted vouchers are never deleted — cancel/void
  plus an audit row.
- Screens never write the database. All writes go through `electron/engine/*` via IPC.
  No `localStorage`.
- Never hard-code entity types, groups, ledgers or statement lines: read them from
  `electron/templates/entity_registry.json`. No Tally name or logo anywhere.
- Keep every file **under 300 lines** (the stricter of the two conflicting rules;
  `AGENTS.md` says 300, the master prompt says aim 400/never 600 — keep 300).
- One task per commit. Do not "improve" neighbouring files. Do not add a library
  without asking the owner first.
- New JSX must use semantic classes only: `bg-app`, `bg-surface`, `text-fg`,
  `text-fg-muted`, `text-accent`, `border-line`, `text-success`, `text-danger`,
  `text-warning`. Hard-coded colours break the ratchet.
- A feature is done only when a human can reach it from the Gateway menu or a
  shortcut and use it end to end. An engine with no screen is not done.
- Never write "done", "verified" or "passed" unless you paste the command output
  that proves it. If something is untested, say so.

## What is actually finished

Work is committed on `main`, nothing pushed. Latest 10 commits, newest first:

| Commit | What it delivered |
|---|---|
| `9f2455e` | Bottom function-key strip (F2…F12, Esc) replaces the tall right ribbon; Gateway menu cleaned: underlined letter only, description moved to tooltip, partner-only entries hidden for types without partner records, Edit Log wording fixed |
| `17817f6` | Top bar cut to seven items; new **Tools** menu on Alt+T (Ctrl+B for Backup) listing only jobs whose screens exist; backup/restore and the legacy JSON import/export moved inside Tools > Data |
| `d74b3f9` | One shared `LedgerPicker` for both voucher screens: searches name, Alias, GSTIN, phone and group, recent-first within the session, Alt+F shows the full list |
| `bd37703` | "Tidy up the ledger list" panel: moves bracketed codes into the Alias field, previews and removes never-used ledgers outside the working chart |
| `ff8f462` | Wizard lists every organisation type from the registry with readiness labels (4 Ready, 2 Partly ready, 7 Coming soon) |
| `17bf4fd` | Real login: scrypt passwords in `app.db`, roles and a permission matrix enforced in the main process, recovery key, lock screen, Manage Users |
| `1f3fa08`, `09c97c0`, `4044529`, `720cf1a` | Real company names in F3, plain-English screen titles in `src/labels.ts`, lean starter charts, Profit & Loss and Balance Sheet computed in the database |

Earlier phases also verified: installer builds and the packaged app opens SQLite and
passes its smoke test; keyboard typing guard; sequential voucher numbers per
financial year (INV/26-27/0001, cancelled numbers kept); period store with Ctrl+F2;
Trial Balance / P&L / Balance Sheet all come from the engine.

Current proof (re-run today): `npm run check` exit 0 — typecheck clean, lint 0 errors,
**67 test files / 434 tests passed**, colour budget 3,697 of 3,828.

## What is still pending, in the order it should be tackled

### 1. U4 — Home screens and honest empty states (half done)
Done: the Windows-style badge is gone, GSTIN shows only when the company has one, the
financial year comes from the open company, the two cards sharing F8 are separated,
descriptions are no longer cut off, an empty company says "No entries yet".
Still to do:
- the five-card layout and the four summary cards from design D2.1–D2.4,
- polish of the Classic-mode Gateway home,
- a real bug: `isStockVoucher` is checked **after** `isVisualMode`, so stock vouchers
  take the wrong branch. Swap the order.

### 2. U1 — Theme conversion and default theme (half done)
Five themes exist as tokens (`src/theme/themeTokens.ts`, `src/theme/themes.css`) with a
WCAG contrast test, and the colour ratchet is at 3,697 of 3,828. Still to do:
convert screens folder by folder to semantic classes (the 3,690 remaining hard-coded
colours are almost all in `src/components`), add the Appearance picker, then flip the
default from Midnight to Ledger Light.

### 3. U1b — Wording (half done)
`docs/GLOSSARY.md`, `src/labels.ts` and `tests/wording.test.ts` exist (the test fails if
the words Hub / Workspace / Dashboard return). Still to do: the `Term` component with
hover tooltips for accounting words, and making every screen read its title from the
label file instead of the menu only.

### 4. U9 / B1 — End-to-end tests
`npm run test:e2e` cannot run: `@playwright/test` is installed but there is no
`playwright.config.ts` and no `e2e/` folder. This blocks U9, D5 and the honest claim
that any screen works. Writing the config plus a first sign-in → create company →
post one voucher journey is the single highest-value piece of work left.

### 5. N1 — Company switching (mostly done)
F3 lists real names, GSTIN and financial year with search and a "Cannot read" marker
(9 tests). Missing: the last-15 recents list, Close Company, Windows file association,
single-copy handoff.

### 6. N2 — Date and period (mostly done)
Ctrl+F2 / Alt+F2 period window with ten quick choices and a period chip exist. Missing:
the typed date parser (`5`, `05-06`, `05062026`), saving the period per company and
restoring it on reopen, and making the remaining report screens use the period.

### 7. U6 follow-up — map the 28 unmapped system groups
Companies and trusts are stuck on "Coming soon" because their system groups have no
statement-line mapping. Adding those to `entity_registry.json`, then re-running
`npm run readiness`, is what moves them to Ready. Do not fake the label.

### 8. Then, in plan order
N3 navigation + shortcut file conflict, N4 Indian formats / amount in words / print /
openings, D2 keyboard-driven masters, D3 voucher keyboard flow, D4 stock summary /
outstanding / drill-down, E1–E5 security, backup, upgrades, crash safety, F1–F5 GST and
inventory, A5 feature truth table review, B3 the lint rule that forbids raw
`window.addEventListener('keydown')`, B4 GitHub Actions.

## Landmines you must know about

- `grep -rn` from the project root times out. Always scope searches to `src/`,
  `electron/` or `tests/`.
- `node_modules/electron/package.json` reports the wrong version; `electronVersion` is
  pinned to 37.10.3 in `package.json` on purpose. Do not "fix" it.
- Two audit tables exist with different schemas: ledger queries use
  `audit_edit_log` (column `reason`), the voucher engine uses `audit_log`.
- `src/shortcuts/shortcutMap.ts` and `src/shortcuts/shortcutDefinitions.ts` both exist
  because the two rule documents disagree. `shortcutDefinitions.ts` is the live one;
  settle the naming in task N3 before adding more shortcuts.
- F12 is deliberately defined twice, once for dialogs
  (`src/shortcuts/dialogShortcuts.ts`) and once for the ribbon
  (`src/shortcuts/ribbonShortcuts.ts`), scoped differently. Leave it.
- `temp_test_*` folders in the project root are leftovers from tests. They are safe to
  delete but are gitignored, so do not commit them.
- The ledger picker rule table (`src/shared/ledgerPickerRules.ts`) is **provisional**
  until the accountant corrects it (Design D6.1). Do not treat it as law.

## How to report every task back to the owner

1. What changed — plain English, five lines maximum.
2. Exactly what to click, step by step, to see it.
3. Real command output for `npm run check` (and `npm run dist` + smoke if you built
   the installer), including the new installer SHA-256.
4. One-line commit message.
5. Anything you could not test — say so plainly. Never claim a screen works because
   the typecheck passed.

Update the matching row in `docs/PROGRESS.md` in the same commit, and only the owner
may ever mark a row "done by owner".
