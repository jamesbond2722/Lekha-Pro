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
- The chosen entity type automatically determines the chart of accounts template and the statement format. Read them from electron/templates/entity_registry.json. Never hard-code entity types, groups, ledgers or statement lines in code.
- Every group and ledger must resolve to a statement line. No account may be saved without one (except under Suspense A/c).
- Creating a company is ONE transaction. If any seeding or self-check step fails, remove the half-created file.
- The ICAI format is the default report for Proprietorship and Partnership. The Tally T-format is a second view with identical totals.

## Verification & Honesty Rules (Zero Tolerance for Fakes)
- A feature is DONE only when a human can reach it from the Gateway menu or a shortcut and use it end to end. An engine without a screen is not done.
- Never write PASSED, done or verified in any doc unless you paste the command output that proves it.
- Every new IPC operation must have a screen that calls it and an end-to-end test.
- Never silently ignore a missing backend. Show an error screen immediately.
- Do not add a feature to a file that is already over 300 lines. Split first.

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
