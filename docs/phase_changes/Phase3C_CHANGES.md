# LekhaPro Phase 3C: New sidebar and the reachability proof

Needs Phases 1, 2, 3A and 3B applied first. Apply this zip over the project. Tours, hints text, command palette and e2e tests are NOT changed (that is 3D).

## What changed (plain English)
1. The sidebar now has 7 entries: Home, Sales Hub, Purchase Hub, Stock Hub, Accounts Hub, Tax and Compliance Hub, Data and Settings. Stock Hub still hides when Stock is switched off.
2. Eight screens that no hub had are now sections: Masters, Ratio Analysis and Cash Flow, Cash Book, Bank Book, Receivables Ageing, Payables Ageing, Cost Centre Summary, School / Trust DCB (Accounts Hub); Due Dates Calendar (Tax and Compliance Hub); Edit Log, Year-End Closing, System Check (Data and Settings).
3. The sidebar entry lights up when you are inside a screen that belongs to that hub (for example Trial Balance lights Accounts Hub).
4. Gateway key hints on the sidebar now show the hub keys (I, R, S, F, N, Y).
5. Hindi and Kannada added for the new labels. A test proves nothing became unreachable.

## Reachability counts (pasted from the test output)
`REACHABILITY COUNTS {"before":38,"oneStep":7,"twoSteps":31,"notReachable":0}`
Full tables (BEFORE and AFTER): docs/REACHABILITY.md. The BEFORE list was produced by running the old sidebar, Gateway menu and Go To builders and clicking every entry.

## Self-audit
| Requirement | Status | Evidence |
|---|---|---|
| docs/REACHABILITY.md BEFORE list written before changing code | DONE | generated from the real old code |
| New sidebar structure | DONE (code) | sidebarNavItems.ts, test "has Home and the six hubs, in order" |
| Entity-type and feature rules kept | DONE (code) | Stock hidden when Stock off (test); partner sections stay inside Tax hub (hub rule, unchanged); GST sections still lock in the hub |
| Collapse behaviour, translation keys, theme tokens | DONE | SidebarNav.tsx only passes `tr`; no colours added |
| Shortcut hints mapped to new entries | DONE | sidebarShortcutHints.ts |
| Reachability test: each old screen in 2 steps or fewer | DONE | counts above, 0 not reachable |
| AFTER table in docs/REACHABILITY.md | DONE | |
| Tours, spotlight, command palette, e2e untouched | DONE | see hand-off |
| Click-tested in the running app | NOT DONE | no Electron window here; use the click steps |

## Files touched and why
New: src/components/hub/hubReach.ts (hub list and "which hub owns this screen"); src/i18n/phrases/hi_phase3c.ts, kn_phase3c.ts; tests/sidebarReachability.test.ts; docs/REACHABILITY.md.
Changed:
- src/components/layout/sidebarNavItems.ts: the new 7 entries. SidebarNav.tsx: passes the translator `tr` (one line).
- src/components/layout/sidebarShortcutHints.ts: hub key hints; old ids kept for the old test (3D removes them).
- src/components/hub/hubTypes.ts, openTabOnPick.ts, HubOpenTabPane.tsx, adminHubRenderer.tsx: an "own tab" section can carry extra data (needed so Cash Book, Bank Book and the other reports open the right report).
- src/components/hub/accountsHubConfig.ts, taxHubConfig.ts, dataHubConfig.ts: the placed screens.
- src/i18n/phrases/index.ts: wires the new phrase files. docs/DECISIONS.md: decision note.
- tests/adminHubConfigs.test.ts, tests/adminHubScreen.test.tsx: section lists and counts updated for the new sections. tests/stockHubEntryPoints.test.ts: sidebar id `stock` is now `stockHub`.

## Click test (8 steps)
1. Open a company. Expect the left bar to show only Home, Sales Hub, Purchase Hub, Stock Hub, Accounts Hub, Tax and Compliance Hub, Data and Settings.
2. Click each hub. Expect one tab per hub, with the list on the left; the clicked sidebar entry is highlighted.
3. Accounts Hub: click Cash Book, then Bank Book. Expect two separate tabs, each showing its own report (not Day Book). Also check Masters, Ratio Analysis, Cost Centre Summary.
4. Inside the Trial Balance tab, expect Accounts Hub highlighted in the sidebar.
5. Tax and Compliance Hub: click Due Dates Calendar. Expect its own tab.
6. Data and Settings: click Edit Log, Year-End Closing, System Check. Expect each opens in its own tab.
7. Switch Stock off in Features. Expect Stock Hub to disappear from the sidebar. Switch it on; it returns.
8. On Home, expect small key hints beside each hub (I, R, S, F, N, Y). Choose Hindi or Kannada: expect translated names. In a company without School Fees on, School / Trust DCB shows "Turn on in Features".

## Command output
- `npm run typecheck`: no errors.
- `npx vitest run` on the 9 sidebar and hub test files: 116 passed, 2 failed. Both failures are in tests/sidebarShortcutHints.test.tsx and were failing before this phase (the old test lists `gw_z`, which is not a real shortcut; and it expects sidebar buttons out of the Tab order, but they have tabIndex 0). 3D decides what to do with them.
- Not run (I run them on my PC per your rules): full suite, build, lint, e2e.

## NOT DONE and Carry-over
- Company Features (`features`) is not a hub section; it was not in the BEFORE list (reachable by F11 and Gateway). Easy to add to Data and Settings if you want it.
- Exception Reports (`exceptionReports`) is not enabled in the release scope, so it stays hidden.
- Not click-tested in the app.

## Possible conflict (your decision)
tests/wording.test.ts bans the word "Hub" in titles (noted in 3A and 3B). The sidebar shows "Sales Hub" etc. I did not run that test. Rename the hubs or relax that test.

## Remove these
None.

## UNVERIFIED rules
None (no tax or GST rules touched).

## Files the NEXT session (3D) needs from this one
This CHANGES.md; docs/REACHABILITY.md; src/components/layout/sidebarNavItems.ts and sidebarShortcutHints.ts.
Old sidebar ids removed (3D must update every reference): sales, purchase, scanBill, voiceAssistant, receipt, daybook, masters, bs, pnl, tb, ledger, outstanding, fixedAssetsSchedule, yearEndPack, reconciliationWorkbench, gst, banking, tax, partners, backup, migration, plugins, settings.
Renamed: stock is now stockHub. New ids: salesHub, purchaseHub, accountsHub, taxHub, dataHub. Unchanged: home.
Likely places to check (found by search, not yet edited): src/content/tourRegistry.ts, src/content/dailySpotlightTips.ts, src/content/help/helpTopicsCore.ts, src/shortcuts/focusZoneRegistry.ts, e2e files.

## Commit message
Phase 3C: sidebar reduced to Home and six hubs; eight unhoused screens placed in hubs; reachability test (38 of 38)
