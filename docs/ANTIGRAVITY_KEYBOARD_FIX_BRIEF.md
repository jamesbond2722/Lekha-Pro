# LekhaPro — keyboard fix brief for Antigravity

**Written:** 6 December 2026, from a live audit of commit `9f2455e` + current working tree.
**Audience:** an AI coding agent (Antigravity). The owner is a practising accountant
with **no coding knowledge** — everything you report back to him must be in plain
English, with exactly what to click.
**Status of this document:** findings and fix design only. **No source file was changed
by the auditor.** Nothing was committed.

---

## 0. How to use this file

1. Read `AGENTS.md`, then `docs/DECISIONS.md`, then `docs/PROGRESS.md`. Those three
   override anything here if they disagree.
2. Work through **section 7 (task order)**, one task per commit. Do not fix two
   numbered bugs in one commit, and do not "tidy" neighbouring files.
3. After each task, run the check named in that task and paste the **real output**.
   Never write "done", "fixed" or "passing" without the command output next to it.
4. Update the matching row in `docs/PROGRESS.md` in the same commit.
5. Report back using the template in **section 10**.

The owner's complaint, in his words:

> "down up arrows not working", "if any pop-up comes and I use any keyboard keys
> previous screen things getting changed", "not able to use pop up things by keyboard
> overlapping".

Those three sentences map to bugs **C6, C7** (a key pressed while a window is open
acts on the screen behind it, and one Esc closes everything and dumps you on a
different screen) and **M1, M2** (arrow keys: the cursor is not where the highlight
is, and several lists move at once). Fix those first.

---

## 1. What the program is

Offline Windows desktop accounting app for Indian small businesses, keyboard-first
in the style of Tally. Electron 37 + React 18 + TypeScript + Tailwind + SQLite.

- Front end `src/`, main process + database `electron/`, tests `tests/`, one
  end-to-end test in `e2e/`.
- Each company is one SQLite file under `Documents/LekhaPro/companies/`.
- `LEKHA_USER_DATA` overrides the data folder (`electron/main.cjs:13`) — the audit
  and the e2e suite rely on this to avoid the owner's real books.

---

## 2. Rules that must not be broken

These come from `AGENTS.md` / `docs/DECISIONS.md`. None of the work below needs to
touch them.

- Money is an **integer number of paise**. Quantities are integer thousandths
  (`qty_milli`). Never a float for money.
- Debit must equal credit; posted vouchers are never deleted (cancel + audit row).
- Screens never write the database; all writes go through `electron/engine/*` via IPC.
  No `localStorage`.
- Never hard-code entity types, groups, ledgers or statement lines — read
  `electron/templates/entity_registry.json`.
- **Every file under 300 lines.**
- JSX uses semantic colour classes only: `bg-app`, `bg-surface`, `text-fg`,
  `text-fg-muted`, `text-accent`, `border-line`, `text-success`, `text-danger`,
  `text-warning`. Hard-coded colours break the colour ratchet
  (`npm run check:colors`, budget 3,828 and may only go down).
- Do not add a library without asking the owner first.
- One task per commit. No unrequested refactors.

---

## 3. Proof of the current state (what the auditor actually ran)

| Command | Exact result |
|---|---|
| `npm run build` | **exit 0** — `✓ built in 17.66s`, then `Successfully compiled Electron main process into dist-electron/`. One warning: browser bundle 1.7 MB. |
| `npm run smoke` | **exit 0** — `SMOKE OK`, schema version 32, 91 tables, migrations applied. |
| `npm run check` | **exit 0** — typecheck clean · lint `0 errors, 26 warnings` · **180 test files / 793 tests passed** · colours `22 of 26 allowed` · wording check passed. |
| `npm run test:e2e` | **exit 1 — FAILED** — `e2e\dailyFlow.spec.ts:7:3` → `Test timeout of 60000ms exceeded` and `Worker teardown timeout of 60000ms exceeded`. |

So the engine, the database and the unit tests are healthy. **The only automated
proof of a real screen is red**, and the keyboard — the whole point of the product —
is not reliable.

### Why the e2e test fails (now proven)

`playwright.config.ts` exists (`testDir ./e2e`, `timeout 60_000`, `workers 1`), so the
old note "there is no e2e setup" is out of date. The failure is at the very first
step:

- `e2e/dailyFlow.spec.ts:15` waits 20 s for `getByRole('button', { name: /Create New Company/i })`.
- The screenshot the failing run left behind, **`e2e/screens/00-owner-setup.png`**,
  shows the new **"Set up the Owner account"** card (full name, username, password,
  "Create the Owner account", and a "Skip for now — anyone who opens this computer
  can use the books" link).
- That wall arrived with commit `17bf4fd` (real login). The Start Hub is behind it,
  so the button the test waits for never appears → 60 s timeout.

That is cause **C9**. It is a test-vs-product mismatch, not a broken engine.

---

## 4. Bugs, worst first

Every item below was **reproduced live by keyboard** unless marked otherwise. Repro
steps assume: app open, a company open, you are on the **Home** screen ("Quick
actions" visible).

### CRITICAL

#### C1 — Most underlined menu letters do nothing
- **Repro:** Home → press `H`. Expected: Chart of Accounts. Actual: nothing.
  Dead letters proven live: `H L O K E F M X W Q J N R Y`.
- **Cause:** only 10 letters are wired:
  `src/shortcuts/gatewayShortcuts.ts` (lines 4–13) defines `gw_c, gw_a, gw_v, gw_d,
  gw_b, gw_p, gw_t, gw_s, gw_g, gw_u`, and
  `src/components/common/KeyboardManager.tsx:196–205` has exactly those 10 handlers.
  The live screen showed 27 underlined letters, counting duplicates
  (`gatewayMenuItems.ts`, `gatewayReportItems.ts`).
- **Fix:** one source of truth. Build the shortcut list from the menu-item array (or
  assert equality in a test). See task 4.

#### C2 — The same letter is printed twice, and some printed letters are not the working ones
The printed letter is `keyChar`. The working letter is the `gw_*` action. They drift.

| Menu line | Printed (`keyChar`) | Wired? | Conflict |
|---|---|---|---|
| Day Book Register | `D` | yes | also **Due Dates Calendar** prints `D` |
| Partners & Capital | `P` | yes | also **P&L** prints `I` but `P` is what opens P&L |
| Edit Log | `J` | no | **Educational Trust** prints `E` (also conflicted) |
| Ratio & Cash Flow | `Q` | no | **Restore & Backup** prints `R` |
| Bills Outstanding | `O` | no | — |
| Banking & BRS | `K` | no | — |
| Cost Centre Summary | `M` (over the words "Cost … Summary") | no | printed line reads "Cost M S ummary" |
| Partners' Capital Note | `N` (over "Capital") | no | printed line reads "N C apital Accounts Note" |
| Chart of Accounts | `H` with a stray `beforeChar: 'C'` | no | renders as a separate "C" before "H art of Accounts" |

- **Proof:** live, `P` always opened P&L, so Partners Master can never be reached by
  letter. `C H art of Accounts` was on screen.
- **Fix:** give every visible line **one unique underlined letter**, and make that
  letter the one that works. Where a word must keep its shape, keep the letter
  inside the word (`C` in "Chart"), never put a letter over a different word.

#### C3 — Escape cannot close the Create Master window
- **Repro:** Home → `C` → the "List of Masters" window opens, cursor in the filter
  box → press `Esc`. The window **stays**.
- **Cause:**
  - `src/components/masters/MasterTypeChooser.tsx:69–99` handles `Backspace`
    (line 70), `ArrowDown/Up` (78–87) and `Enter` (89–94) — **there is no `Escape`
    case at all**, although the footer says "Backspace / Esc close".
  - The global Esc definition (`src/shortcuts/shortcutDefinitions.ts:219`,
    `modal_close_back`) has no `allowInModalOpen`, so
    `src/shortcuts/useShortcut.ts:62–64` deliberately returns while a modal is open.
  - The modal never registers its own dialog-scope Esc.
- **Fix:** give the modal its own Esc (task 2). A keyboard-only user is otherwise
  trapped in this window.

#### C4 — Enter does nothing inside the master-type filter box
- **Repro:** Home → `C` → type `led` → press `Enter` six times. Focus never leaves
  the box; no master type is chosen.
- **State of the code:** the handler looks correct —
  `MasterTypeChooser.tsx:89–94` calls `activateChoice(filtered[activeIndex])`. So
  either
  1. an earlier capture-phase listener consumes `Enter` before React sees it
     (`useShortcut` listens with `window.addEventListener('keydown', handler, true)`),
     **or**
  2. the input sits inside a `<form>`, so `Enter` fires `submit` and React's handler
     never runs, **or**
  3. `Enter` *did* select a row — and the two "Statutory Details" rows
     (`stat_gst`, `stat_pan`) open a **Settings tab** (`MasterTypeChooser.tsx:73`)
     instead of a master form, so nothing visible changes on the master screen.
- **Probe before fixing:** add a temporary `console.log('chooser key', e.key)` inside
  `handleKeyDown`. If it never prints for Enter, the key is eaten earlier — then log
  in `useShortcut`'s loop and in `KeyboardManager` and see who calls
  `preventDefault`/`stopPropagation`.
- **Fix:** task 2 (own the keys of the window) plus, if case 2, `onSubmit={e => e.preventDefault()}`.

#### C5 — One Escape on the Home screen offers to quit, with "Yes, Quit" already focused
- **Repro:** Home → `Esc` once. "Quit LekhaPro?" appears and focus is on
  **"Yes, Quit (Enter)"**; a second `Enter` closes the program.
  Inside that prompt, `ArrowDown` ×3 does nothing — focus stays on the quit button.
- **Cause:**
  - `src/context/useUIState.ts:56–70`, `handleEscapeBack`: when the active tab is
    `home` it reaches line 69 `setIsExitConfirmOpen(true)`.
  - `src/components/modals/ExitConfirmModal.tsx:24–27` focuses `quitButtonRef` on
    open; lines 44–58 handle `Y`/`N`/`Enter` but **no arrow keys**, so the two
    buttons cannot be moved by keyboard.
- **Fix:** task 3. Recommend: **Esc on Home does nothing**, quit only from Tools →
  Quit, `Ctrl+Q`, or closing the window. Let the cursor start on **"No, Stay"**.
- **Warning:** `e2e/dailyFlow.spec.ts` currently **asserts** that the quit prompt
  appears on Esc from Home (see the Esc chain around lines 116–124). Changing the
  policy means changing that test in the same commit.

#### C6 — Windows stack on top of each other
- **Repro:** Home → `Esc` (Quit window) → `F2` → `F3` → `Ctrl+F2`. Live result:
  four windows at once — `CHANGE VOUCHER DATE (F2)`, `COMPANIES`,
  `Change Period (Ctrl+F2)` and `Quit LekhaPro?`.
- **Cause:** `src/shortcuts/typingGuard.ts:112–121`, `canRunShortcut`:
  ```ts
  if (isTypingTarget(e) && !allowInInputs) return false;
  if (hasOpenModal() && isTypingSensitiveKey(e) && !allowInModalOpen) return false;
  ```
  `isTypingSensitiveKey` is only plain letters and navigation keys — **function keys
  and any Ctrl/Alt combination are not "typing sensitive"**, so they pass straight
  through an open window. `hasOpenModal()` (line 103–107) already knows a window is
  open; it is simply not used as a hard gate.
- **Note:** the gateway letters do respect it — `KeyboardManager.tsx:58–66`
  (`anyModalOpen`) guards each `gw_*` handler. The ribbon/F-keys do not.
- **Fix:** task 1 — gate by **scope**, not by key kind.

#### C7 — That one Escape closes all four windows and lands you on Settings
- **Repro:** the four stacked windows above → press `Esc` **once**. All four close
  **and** the app opens `Settings & Preferences` instead of returning to Home.
  This is exactly the owner's "previous screen gets changed".
- **Cause, part 1 (proven):** every open window registers **its own** window-capture
  Esc listener: `src/shortcuts/useShortcut.ts:86` does
  `window.addEventListener('keydown', handleKeyDown, true)`. Each listener matches
  `dialog_dismiss` and calls `e.stopPropagation()` — but **`stopPropagation` does not
  stop sibling listeners on the same event target**, so all four handlers run for one
  keystroke. Windows: `ExitConfirmModal.tsx:32–42`, `DateModal`, `CompanyModal:57`,
  `PeriodModal`.
- **Cause, part 2 (not yet pinpointed):** what navigates to Settings. Two suspects:
  `src/components/reports/ReportF12Modal.tsx:252`
  (`onClick={() => { closeF12(); setActiveView('configure'); }}` — the
  "Global Voucher Settings…" action) and
  `src/components/masters/MasterTypeChooser.tsx:73`
  (`openTab('configure', 'Settings & Preferences', …)`). A Settings tab opened
  earlier can also simply become visible when the windows close, which would look
  identical on screen.
  **Probe:** log a stack trace in both places, then repeat C7. Say which one fires.
- **Fix:** task 1 — **one owner**: only the topmost window may act on Esc.

#### C8 — Escape does not leave the Data Import & Migration Center
- **Repro:** Start Hub → `I` → press `Esc` twice. Still on the import screen.
- **Cause:** not diagnosed in the audit (the screen owns no apparent Esc). Task 3
  should fix it for free: Esc on a non-Home tab closes the tab. Verify by keyboard.

#### C9 — `npm run test:e2e` is red (see section 3)
- **Cause:** the new owner-setup wall on first launch.
- **Fix:** task 8 — dismiss the wall inside the test helper, then keep the journey.

### MAJOR

#### M1 — On the Home menu the arrow cursor is not the highlighted row
- **Repro:** Home → `ArrowDown`. A faint secondary highlight moves
  ("Account Group…", "Ledger…", "Stock Group…") but the **accent** highlight stays on
  "Create Master". To the user the list looks frozen — his "down up arrows not working".
- **Cause:** `src/components/layout/GatewayMenu.tsx` (around lines 89–132) styles the
  accent row from `item.active` (the open screen) and keeps a separate hover/`activeIndex`
  for the keyboard, so two different things are highlighted.
- **Fix:** task 5 — one `cursorIndex`; the keyboard cursor **is** the accent row; the
  open screen gets a quiet marker instead.

#### M2 — Several lists react to the same arrow key
- **Repro:** open Trial Balance or Day Book (two or three lists on one screen) →
  `ArrowDown` once. Every list moves.
- **Cause:** `src/components/common/keyboardListHandlers.ts:1–10`,
  `isListFocusedOverlay` returns true whenever no window is open — it never checks
  whether **this** list has the cursor. `processKeyboardListEvent` then handles
  arrows for every mounted list.
- **Fix:** task 6 — a list handles arrows only when its container contains
  `document.activeElement`; otherwise only the single visible list may claim them.

#### M3 — F12 settings walk wraps from the bottom back to the top
- **Repro:** Trial Balance → `F12` → `ArrowDown` past `Done` → jumps back to
  `Presentation Format`.
- **Cause:** `src/hooks/useConfigKeyNavigation.ts:56` and `:65` use
  `% items.length`. The same wrap exists in `MasterTypeChooser.tsx:86`
  (`% filtered.length`).
- **Fix:** task 7 — clamp at both ends (`Math.min` / `Math.max`). Report the bottom
  and top as the ends of the list.

#### M4 — The printed letter and the working letter differ (covered by C2)
Keep the report's wording: the line underlines one letter but a different letter is
what opens the screen, and `beforeChar: 'C'` on Chart of Accounts renders a stray
"C" in front of the word.

#### M5 — `V` right after opening a company opened Create Master instead of the voucher
- **Repro:** create a company, return to Home, press `V` → the master window opened.
  Seen twice; pressing `V` again once the screen had settled opened the voucher
  form. **Cause not identified** — do not guess a fix.
- **Probe:** in a dev build log every dispatched action with a millisecond timestamp
  in `useShortcut`'s listener loop, then repeat. Look for a second, stale keypress
  (the wizard's `Ctrl+Enter` or a held key) or a window that was still open.

### MINOR

- The Gateway footer says "type the underlined letter", but only 10 of the letters
  printed on the menu work.
- `F12`'s `Done (Esc / Ctrl+Enter)` button sits in a different bar from
  `Reset` / `Global Voucher Settings…`, so the cursor jump is easy to miss.
- The report bundle is one 1.7 MB file (build warning) — a likely contributor to the
  60 s e2e timeout on an old laptop.

---

## 5. Root causes in one picture

```
keydown (window, capture)
├── useShortcut (global/report/utility defs)      ← fires for EVERY open screen
│     └─ canRunShortcut: only blocks plain letters/arrows while a window is open
│        → F2, F3, Ctrl+F2 still fire behind a window            [C6]
├── useShortcut (dialog defs, one per open window) ← ALL of them fire for one Esc
│     └─ stopPropagation does not stop siblings on the same node   [C7]
├── KeyboardManager (gateway letters, 10 wired)    ← most printed letters dead [C1, C2]
└── screen handlers (React, bubble phase)
      ├── MasterTypeChooser: no Escape case, Enter unproven        [C3, C4]
      ├── keyboardListHandlers: every mounted list reacts          [M2]
      └── useConfigKeyNavigation: `% length` wraps                 [M3]
useUIState.handleEscapeBack → setIsExitConfirmOpen(true) on Home   [C5]
```

---

## 6. The keyboard model to implement

**One owner per layer, highest first. Nothing lower may act while a higher layer is
active.**

| Priority | Layer | Owns | Must never |
|---|---|---|---|
| 1 | Text entry (`input`, `textarea`, `select`, `contenteditable`, `role=textbox`) | letters, digits, space, arrows, Enter, Backspace, Delete, Home/End | be swallowed by a shortcut |
| 2 | **Topmost** window (`data-modal-root="true"`, last in DOM order) | `Esc`, `Ctrl+Enter`, and only the keys it explicitly opts into (`Y`/`N`, arrows) | let anything reach the screen behind |
| 3 | Active screen / its focused list | its own scoped keys and arrows | act when a window is open, or when another list has the cursor |
| 4 | Global / ribbon | F-keys, Ctrl/Alt combinations, single letters **on Home only** | fire while a window is open |

### Code shape

**(a) Gate by scope — `src/shortcuts/typingGuard.ts`**

```ts
export function topModal(): Element | null {
  if (typeof document === 'undefined') return null;
  const modals = document.querySelectorAll(`[${MODAL_ROOT_ATTRIBUTE}="true"]`);
  return modals.length ? modals[modals.length - 1] : null;
}

export function canRunShortcut(
  e: KeyboardEvent,
  options: {
    allowInInputs?: boolean;
    allowInModalOpen?: boolean;
    /** The dialog this handler belongs to, if any. */
    ownerModal?: Element | null;
  } = {}
): boolean {
  const { allowInInputs = false, allowInModalOpen = false, ownerModal = null } = options;

  // 1. Typing always wins.
  if (isTypingTarget(e) && !allowInInputs) return false;

  // 2. While a window is open, only the topmost window's own keys may act.
  const top = topModal();
  if (top) {
    if (ownerModal !== top) return false;
    return allowInModalOpen;
  }
  return true;
}
```

Replace the current line 119 `hasOpenModal() && isTypingSensitiveKey(e)` with the
scope test above. Keep `isTypingSensitiveKey` for other callers, but the modal gate
must no longer depend on which key it is.

**(b) One owner for Esc — `src/shortcuts/useShortcut.ts`**

Add an option `modalRootRef?: React.RefObject<HTMLElement>` to
`UseShortcutOptions`. Then, replacing the current lines 62–64:

```ts
if (def.key === 'Escape') {
  if (scope === 'dialog') {
    // Only the topmost open window may close on Esc.
    if (modalRootRef?.current && modalRootRef.current !== topModal()) return;
  } else if (hasOpenModal()) {
    // A screen or global Esc never acts under an open window.
    return;
  }
}
```

Each dialog passes its own root: `modalRootRef={modalRef}` where the dialog's
outermost `div` already carries `data-modal-root="true"`. If a dialog cannot supply a
ref, falling back to "only the listener registered last wins" is **not** acceptable —
two open windows would still both close.

**(c) Home screen — `src/context/useUIState.ts`**

```ts
const handleEscapeBack = () => {
  const unwindEvent = new CustomEvent('lekhapro_escape_unwind', { cancelable: true });
  window.dispatchEvent(unwindEvent);
  if (unwindEvent.defaultPrevented) return;

  if (workspaceTabs.activeTabId === 'tab_vouchers') {
    closeVoucherModal();
    return;
  }
  if (workspaceTabs.activeTabId !== 'home') {
    workspaceTabs.closeActiveTab();
    return;                      // Esc closes one tab; it never quits
  }
  // On Home, Esc does nothing. Quitting is Ctrl+Q / Tools → Quit / closing the window.
};
```

**(d) The quit prompt — `src/components/modals/ExitConfirmModal.tsx`**

- Start the cursor on **"No, Stay"** (pass `stayButtonRef` instead of
  `quitButtonRef` to the focus effect), not on "Yes, Quit".
- Add arrow handling in the existing `onKeyDown`: `ArrowLeft`/`ArrowRight` (and
  `Tab`) move focus between the two buttons; `Enter` activates the focused one.

---

## 7. Task order (one commit each)

### Task 1 — One owner for Esc, and no keys leak behind a window  (fixes C6 + C7)
- `src/shortcuts/typingGuard.ts`: add `topModal()`, rewrite `canRunShortcut` as in
  6(a).
- `src/shortcuts/useShortcut.ts`: add `modalRootRef`, replace the Esc branch as in
  6(b); pass `ownerModal` into `canRunShortcut`.
- Pass `modalRootRef` in every dialog that already uses `scope: 'dialog'`:
  `ExitConfirmModal.tsx`, `DateModal.tsx`, `CompanyModal.tsx`, `PeriodModal.tsx`,
  `ReportF12Modal.tsx`, `NewCompanyWizard.tsx`, `ShortcutsModal.tsx`,
  `MasterTypeChooser`'s wrapper (`InlineMasterModal.tsx:127`), `GoToModal.tsx`,
  `AppearanceModal.tsx`, `GlossaryModal.tsx`, `LockDateModal.tsx`.
- **Acceptance:**
  - Home → `Esc` (quit window) → `F2`, `F3`, `Ctrl+F2`: **no new window opens**.
  - Four windows stacked: one `Esc` closes **exactly one**, and you stay on Home.
  - `npm run test` green, plus new tests (section 8).
- **Do not** change what Esc does on Home here — that is task 3.

### Task 2 — The Create Master window owns Esc and Enter  (fixes C3 + C4)
- `MasterTypeChooser.tsx`: add an explicit first branch
  ```ts
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMasterModal(); return; }
  ```
  and keep `Backspace` closing only when the filter is empty (already correct).
- Run the C4 probe (section 4, C4) and fix the actual eater. If the input is inside a
  `<form>`, add `onSubmit={(e) => e.preventDefault()}`.
- **Acceptance:** Home → `C` → `Esc` closes the window in one press; `led` + `Enter`
  opens the Ledger master form; `Backspace` on an empty filter closes; `Esc` in the
  form that opens also closes it.

### Task 3 — Esc on Home must not offer to quit  (fixes C5, likely C8)
- `useUIState.ts:56–70` as in 6(c); `ExitConfirmModal.tsx` focus + arrows as in 6(d).
- `e2e/dailyFlow.spec.ts`: update the Esc chain that currently expects
  `Quit LekhaPro?` on Home. New expectation: `Esc` on Home leaves you on Home, and
  the prompt appears only from Tools → Quit / `Ctrl+Q`.
- **Acceptance:** Home → `Esc` → nothing happens (no prompt, focus unchanged) →
  Home → `I` → `Esc` → back on Home (C8). Quit prompt: cursor starts on "No, Stay",
  arrows move between buttons, `Y` quits.
- **Ask the owner before committing** if he would rather keep "Esc on Home = quit".

### Task 4 — One unique letter per menu line, and it works  (fixes C1 + C2)
- Make the menu items the single source of truth: derive `GATEWAY_SHORTCUTS` from
  `buildGatewayMenuItems(...)`, and derive the `KeyboardManager` handlers from the
  same list, or fail a test when they differ.
- Assign unique printed letters. Suggested mapping (keep a letter inside its own
  word; use `beforeChar` only for a leading word like "Cost"):

  | Screen | Letter |
  |---|---|
  | Create Master | `C` |
  | Alter Masters | `A` |
  | Chart of Accounts | `H` |
  | Partners & Capital | `P` |
  | Vouchers Entry | `V` |
  | Day Book Register | `D` |
  | Banking & BRS | `K` |
  | Balance Sheet | `B` |
  | Profit & Loss | `I` |
  | Trial Balance | `T` |
  | Ledger Vouchers | `L` |
  | Stock Summary | `S` |
  | GST Returns | `G` |
  | Bills Outstanding | `O` |
  | Cost Centre Summary | `M` |
  | TDS & Tax | `X` |
  | Due Dates Calendar | `U` |
  | Warehouse & Batches | `W` |
  | School / Trust DCB | `E` |
  | Partners' Capital Note | `N` |
  | Ratio & Cash Flow | `R` |
  | Edit Log | `J` |
  | Company Features | `F` |
  | Backup & Restore | `Y` |
  | Utilities / XML | `Q` |
  | Year-End Closing | `Z` |

  (Whichever letters you keep, they must be unique and match a wired handler; the
  table shows the shape, and `P&L` moves from the broken `I`/`P` pair to `I`.)
- Remove the stray `beforeChar: 'C'` on Chart of Accounts.
- **Acceptance:** pressing each printed letter opens exactly the line it is printed
  on, proven for all of them at least once; a unit test fails if two items share a
  letter or if a printed letter has no handler.

### Task 5 — The keyboard cursor is the highlighted row on Home  (fixes M1)
- `GatewayMenu.tsx`: one `cursorIndex`; the accent row follows it; the currently open
  screen gets a quiet marker (left bar / dot), not the accent background.
- After a letter jumps to a screen, `cursorIndex` follows that row.
- **Acceptance:** Home → `ArrowDown` → the accent row moves to the next line; Enter
  opens it; the open screen is still visible as "you are here".

### Task 6 — Only one list owns the arrow keys  (fixes M2)
- `keyboardListHandlers.ts`: a list may act only when its container contains
  `document.activeElement`; when nothing in a list has focus, the **first** list on
  the screen claims the keys, not all of them.
- **Acceptance:** Trial Balance with two lists → `ArrowDown` moves one cursor only.
  Day Book, Balance Sheet, `F12` config walk: same.

### Task 7 — No wrap at the end of a list  (fixes M3)
- `useConfigKeyNavigation.ts:56/65`: clamp instead of `%`. `MasterTypeChooser.tsx:86`
  same.
- **Acceptance:** `F12` → `ArrowDown` past `Done` stays on `Done`; `ArrowUp` at the
  top stays at the top. Home list: `ArrowDown` past the last line stops there.

### Task 8 — Make `npm run test:e2e` green  (fixes C9)
- Add `dismissOwnerSetup(page)` in `e2e/helpers/electronApp.ts`: if
  "Set up the Owner account" is visible (max 5 s), click **"Skip for now"**; then
  continue. Keep one test that actually creates the owner account.
- Update the Esc expectations per task 3.
- If the full journey still exceeds 60 s, raise `timeout` in `playwright.config.ts`
  to a realistic value — do not delete steps.
- **Acceptance:** `npm run test:e2e` exit 0, with the real output pasted.

### Task 9 — Re-check the reported symptoms end to end
After tasks 1–8, a keyboard-only pass of: Gateway letters (all), Create Master
(open/type/Enter/Esc), stacked windows, arrows on Home, arrows on Trial Balance /
Day Book, `F12` walk, quit prompt. Then the fixes for C5/C8. Report anything still
wrong as new findings, do not silently change policy.

### Not this brief (owner must ask first)
Voucher screen requests: the "Balanced / Unbalanced + Save / Cancel" bar at laptop
size, `Backspace` step-back, live `Cur Bal`, save prompt, Bill Allocation and Cost
Centre windows, ledger picker — **the audit could not open the voucher form**
(`V` opened the master window twice, and the window refused to resize), so **none of
this is proven broken**. Do not "fix" it from this document.

---

## 8. Unit tests to add (in `tests/`, with the task that needs them)

1. `typingGuard`: while a `[data-modal-root]` exists, a plain key, an arrow, a
   function key and a Ctrl combination are all refused unless the caller is the
   topmost window's own handler.
2. `useShortcut` Esc: two dialogs open → only the topmost handler runs once.
3. Gateway letter map: every printed `keyChar` is unique and has a handler; every
   wired letter appears in the menu.
4. `useConfigKeyNavigation`: `ArrowDown` from the last item stays on the last item;
   `ArrowUp` from the first stays on the first.
5. Master chooser: `Esc` calls close, `Enter` calls the selected type, `Backspace`
   on an empty filter closes.

---

## 9. What the audit did NOT test (say so, do not assume it works)

- The voucher form itself (see "Not this brief" above).
- Masters create/alter forms, group/ledger/stock-item validation, delete
  protections.
- Chart of Accounts tree (`H`) beyond the letter being dead.
- `F12` switches themselves (only the cursor walk was checked); Stock Summary and
  Bills Outstanding `F12`; GST sub-tabs; Settings hub; Period/Date windows; Manage
  Users; themes; print; backup/restore.
- Space row-marking in Day Book / Ledger Vouchers / Bills Outstanding — wired in
  `DayBookView.tsx` around line 201, never exercised live.
- No real voucher was posted, no Tally file imported, no backup restored.
- The owner's real company files were never opened; every live test used a temporary
  company folder through `LEKHA_USER_DATA`.

---

## 10. Report back to the owner in this shape

1. **What changed** — five lines maximum, plain English, no code words.
2. **Exactly what to click** — numbered, starting from opening the program, so he can
   see each fix himself.
3. **Real command output** — for `npm run check` and, when it is part of the task,
   `npm run test:e2e`. Paste it; do not summarise it.
4. **One-line commit message** for the task done.
5. **Anything you could not test** — say it plainly. Never let a passing typecheck
   stand in for a screen that works.

Update the matching row in `docs/PROGRESS.md` in the same commit. Only the owner may
mark a row "done by owner".

---

## 11. Practical notes (things that cost the auditor time)

- Run `npm run check` **in the background** — it takes about 324 s, longer than one
  command call allows; write the log to `/tmp/check.log` and read it.
- Native Electron runs hang in the foreground. Launch them as background processes and
  poll the log.
- `grep -rn` from the project root times out. Scope searches to `src/`, `electron/`
  or `tests/`.
- Leftover `electron.exe` processes from a crashed run block the next launch —
  close them by PID (`taskkill /PID … /T`), never by name pattern.
- Two audit tables exist with different schemas: ledger queries use `audit_edit_log`
  (column `reason`), the voucher engine uses `audit_log`.
- `node_modules/electron/package.json` reports a version that differs from the
  pinned `electronVersion` 37.10.3 in `package.json`. That is deliberate — leave it.
- `src/shortcuts/shortcutMap.ts` and `shortcutDefinitions.ts` both exist because two
  rule documents disagree; `shortcutDefinitions.ts` is the live one. Settle the naming
  as part of task 1, **not** as a separate refactor.
- F12 is deliberately defined twice (dialog scope and ribbon scope). Leave that; it
  becomes harmless once task 1 lands.
