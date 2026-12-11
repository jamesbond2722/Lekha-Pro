# LekhaPro — independent audit (QA accountant + keyboard-only tester)

Date: 6 December 2026 · Audited build: commit `9f2455e` + current working tree.
Nothing was fixed. This is a report only.

## 1. What I ran, and the exact result

| Command | Result |
|---|---|
| `npm run build` | **exit 0.** `✓ built in 17.66s`, then `Successfully compiled Electron main process into dist-electron/`. One warning: the browser bundle is 1.7 MB (over the 500 kB notice). |
| `npm run smoke` | **exit 0.** Printed `OK database module loaded`, `OK temporary company file opened … (schema version 32)`, `OK migrations applied: 91 tables present, PRAGMA user_version = 32`, `SMOKE OK`. |
| `npm run check` | **exit 0.** typecheck clean · lint `0 errors, 26 warnings` · `Test Files 180 passed (180)` / `Tests 793 passed (793)` · colours `22 of 26 allowed` · wording check passed. |
| `npm run test:e2e` | **exit 1 — FAILED.** `e2e\dailyFlow.spec.ts:7:3 … launches, creates a company by keyboard, switches themes, and opens Day Book & Sales` → `Test timeout of 60000ms exceeded` and `Worker teardown timeout of 60000ms exceeded`. **The project's only end-to-end test does not pass.** |

So: the program starts, the database is healthy, 793 logic tests pass — but the
one test that drives the real window fails, which means nothing on screen is
currently proven by automation.

## 2. How I tested the live program

I launched the built app (`dist-electron/main.cjs`) through Playwright against a
**temporary, empty company folder** (`LEKHA_USER_DATA` in the temp directory), so
your real books were never opened or changed. I then did everything by keyboard
only and recorded what appeared on screen.

Working keyboard proof obtained live:

- `C` opens the New Company wizard; typing a name works; `Enter` moves to step 2;
  `Ctrl+Enter` creates the company. The Gateway then shows `Audit Traders`,
  `FY 26-27 | As on 06-12-2026`.
- These Gateway letters open their screens: `C` Create Master, `A` Alter Masters,
  `V` Vouchers, `D` Day Book, `B` Balance Sheet, `P` P&L, `T` Trial Balance,
  `S` Stock Summary, `G` GST Returns, `U` Utilities.
- `F12` opens its own configuration window on Balance Sheet, P&L, Trial Balance,
  Day Book and Stock Summary.
- Inside the Trial Balance `F12` window, `ArrowDown` walked: Presentation Format →
  7 switches → Scale Factor → Reset → Global Voucher Settings… → Done. Arrows do
  work there.
- `Esc` on an open report closes the report and returns to the Gateway.

## 3. Bugs found, worst first

### CRITICAL

**C1 — Most underlined letters on the Gateway menu do nothing.**
The menu shows 27 underlined letters, but only 10 are wired
(`src/shortcuts/gatewayShortcuts.ts` has C, A, V, D, B, P, T, S, G, U;
`src/components/common/KeyboardManager.tsx` lines ~196–205 has the matching 10
handlers). Proven dead live: `H` (Chart of Accounts), `L` (Ledger Vouchers),
`O` (Bills Outstanding), `K` (Banking & BRS), `E`, `F`. The same applies to
`M`, `X`, `W`, `Q`, `J`, `N`, `R`, `Y` — nothing listens for them.
*Reproduce:* Home tab → press `H`. Nothing happens. The menu invites you to press it.
*Expected:* every underlined letter in the menu opens the line it is printed on.

**C2 — The same letter is printed on two different lines, so one is unreachable.**
`D` = Day Book **and** Due Dates · `E` = Edit Log **and** Educational Trust ·
`R` = Ratio & Cash Flow **and** Restore & Backup · `P` = Partners Master **and**
P&L. Proven live: `P` always opens P&L, so Partners Master cannot be reached by
letter at all. (`src/components/layout/gatewayMenuItems.ts` and
`gatewayReportItems.ts` set `keyChar` without checking for repeats.)

**C3 — Escape does not close the Create Master window.**
*Reproduce:* Home → `C` (or `Alt+C`) → the "List of Masters" window opens with
the cursor in the "Filter master types" box → press `Esc`. The window stays.
*Proven live:* after Esc the window was still open. A keyboard-only user is stuck.
*Why:* the global Esc definition (`src/shortcuts/shortcutDefinitions.ts`,
`modal_close_back`) is skipped whenever a window is open, and this window never
registers its own Esc handler.

**C4 — Enter does nothing inside the master-type filter box.**
*Reproduce:* Home → `C` → type `led` → press `Enter` six times. Focus never
leaves the filter box and no master type is chosen.

**C5 — Escape on the Home screen offers to quit the program, with "Yes, Quit (Enter)" focused.**
*Reproduce:* Home → press `Esc` once. The "Quit LekhaPro?" window appears and the
focus sits on the quit button, so a second `Enter` closes the program.
*Also proved:* inside that window `ArrowDown` three times did nothing — the focus
stayed on "Yes, Quit (Enter)". One wrong keypress ends the session.

**C6 — Popups stack on top of each other.**
*Reproduce:* Home → `Esc` (Quit window opens) → press `F2`, then `F3`, then
`Ctrl+F2`. Live result: four windows at once — `CHANGE VOUCHER DATE (F2)`,
`COMPANIES`, `Change Period (Ctrl+F2)` and `Quit LekhaPro?`.
*Why:* `src/shortcuts/typingGuard.ts` line 119 blocks only plain letters and arrow
keys while a window is open; function keys and Alt/Ctrl combinations are still
allowed to fire on the screen behind.

**C7 — One Escape closes all those windows and lands you on a different screen.**
*Reproduce:* the four stacked windows above → press `Esc` once. Live result: all
four closed **and** the app opened `Settings & Preferences` instead of returning
to the Home screen. This is exactly the "previous screen gets changed" complaint.

**C8 — Escape does not leave the import screen.**
*Reproduce:* Start Hub → `I` (Data Import & Migration Center) → press `Esc` twice.
Live result: still on the import screen.

**C9 — `npm run test:e2e` fails**, so there is no automated proof of any screen
(60 s timeout on the one and only desktop flow test).

### MAJOR

**M1 — The Gateway arrow cursor is not the highlighted row.**
*Reproduce:* Home → press `ArrowDown`. Live result: a secondary highlight moved
("Account Group…", "Ledger…", "Stock Group…") but the accent highlight stayed on
"Create Master". To the user the list looks frozen.

**M2 — Several lists react to the same arrow key at once.**
`src/components/common/keyboardListHandlers.ts` (`isListFocusedOverlay`) only
checks whether a window is open; it never checks that the list itself has the
cursor. Screens with two or three lists (`TrialBalanceTable`, `TFormatBalanceSheet`,
`LedgerStatementTable`, `RatioAndCashFlowView`, `DayBookView`,
`BillsOutstandingView`, `StockSummaryTable`, `GstHsnTable`) therefore all move
together on one keypress.

**M3 — `F12` wraps at the bottom.** In the Trial Balance window, `ArrowDown` past
`Done` jumped back to Presentation Format (`src/hooks/useConfigKeyNavigation.ts`
lines 56/65 use `% items.length`). A user who presses ↓ one too many times starts
again at the top without noticing.

**M4 — Menu line reads "C H art of Accounts".** Live screen text shows a stray
"c" in front of Chart of Accounts (`beforeChar: 'C'` in
`src/components/layout/gatewayMenuItems.ts`), and `C` is also the Create Master key.

**M5 — Pressing `V` straight after opening a company opened the Create Master
window instead of the voucher form.** Seen in two live runs; pressing `V` when already
settled on the Home tab opened the voucher form correctly. The cause is not yet
identified — treat this as a lead to reproduce, not a diagnosis.

### MINOR (polish)

- The Gateway footer says "type the underlined letter", but only 10 of 27 letters
  work, so the instruction is misleading.
- `F12`'s "Done (Esc / Ctrl+Enter)" button is not in the same visual footer as
  Reset / Global Voucher Settings, so the cursor jump is easy to miss.
- The report bundle is 1.7 MB in one file (build warning) — slower cold start on
  an old laptop, which is one likely cause of the 60 s e2e timeout.

## 4. Edge cases still to harden

1. Empty company screens: "No entries yet" states exist, but they were not checked
   by keyboard.
2. Two windows open at once on every screen (the guard only knows "a window is
   open", not "which one"), so any screen can be typed into by accident.
3. A window opened from another window (F12 → Global Voucher Settings, master list →
   create form) has no focus trap; clicking its header loses the keyboard.
4. Typed date parsing (`5`, `05-06`, `05062026`) and saved periods per company.
5. Amount-in-words, print preview, and rounding to the nearest rupee.
6. Bills Outstanding Receipt/Pay pre-fill, and `AgstRef` against the right bill.
7. Multi-year dates and the year-end rollover in reports.
8. Space-marking rows in Day Book / Ledger Vouchers / Bills Outstanding (code is
   wired at `DayBookView.tsx` line 201, but the live marking was not checked).

## 5. What I did NOT test (honest limits)

- The voucher form itself: the "Balanced / Unbalanced + Save / Cancel" bar at
  laptop size, the `Backspace` step-back, live `Cur Bal`, the save prompt
  (Print / Alter / E / Close / New), Bill Allocation and Cost Centre windows, and
  the ledger picker. The window refused to resize to 1280×720 during the run, and
  the last voucher attempt landed in the master window, so **the voucher screen is
  unproven by this audit**.
- Masters creation/alteration (group, ledger, stock item, delete protections).
- `H` Chart of Accounts tree, Gateway list keyboard flow beyond arrows.
- F12 switches themselves (only the cursor walk was checked), Stock Summary and
  Bills Outstanding F12 switches, GST sub-tabs, Settings hub, Period/Date windows,
  Manage Users, themes, print, backup.
- No real vouchers were posted, no Tally file imported, no backup restored.

## 6. Plain-English verdict

The engine is in good shape — 793 tests pass, the installer starts, the database
opens and the books come from the database. But **the keyboard, which is the whole
point of this program, is not reliable yet**: most letters printed on the Home menu
do nothing, Escape cannot get you out of the Create Master window, Escape offers to
quit the program and puts the focus on "Yes", and function keys open extra windows
on top of each other and then dump you on a different screen.

**Do not rely on this for daily accounting in front of a client yet.** Fix C1–C7
first (the Home menu letters, Esc closing windows, arrow keys not leaking behind a
window, and no quit prompt on a single Esc). After that, re-run the checks and the
failing end-to-end test, then a person should click through one voucher and one
report before it is called ready.

## 7. Suggested fix order (one commit each)

1. C6 + C7 — one window at a time: block function keys and Alt/Ctrl keys while any
   window is open (`src/shortcuts/typingGuard.ts`), and make Esc close only the top
   window.
2. C3 + C4 — the master list gets its own Esc and Enter handling.
3. C5 — Esc on the Home screen must not open the quit prompt; quit only from Tools.
4. C2 + C1 — one unique letter per menu line, and a handler for every letter shown
   (or hide the letters that are not wired).
5. M1 + M2 — one list owns the arrow keys: the focused list only, and the visible
   highlight must be the keyboard cursor.
6. C8 — Esc leaves the import screens.
7. C9 — make `npm run test:e2e` green; it is the only thing that proves a screen.
