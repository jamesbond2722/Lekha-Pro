# LekhaPro Phase 3D: Tours, hints and e2e updated for the new sidebar

Needs Phases 1, 2, 3A, 3B and 3C applied first. Apply this zip over the project.

## What changed (plain English)
1. The sidebar now carries tour anchors (`data-tour-anchor`) on the left bar, on each of its entries and on the New Sale button, so tour steps can point at real elements.
2. Four tour steps now describe and point at the new hubs: Gateway and Sidebar, Reports (Accounts Hub), GST (Tax and Compliance Hub), Scan Bill and Voice (Purchase Hub, Data and Settings).
3. The sidebar hint table lost all old ids; only Home and the six hubs remain. The old hint test now checks the new ids.
4. One e2e step that clicked the old sidebar "Day Book" button now presses Gateway key D.
5. New guard test fails if a tour step points at a sidebar entry that does not exist, or the hint table has a stale id.

## Self-audit
| Requirement | Status | Evidence |
|---|---|---|
| Every removed or renamed id updated in shortcut hints | DONE | sidebarShortcutHints.ts; test "no stale ids" |
| Tour and spotlight steps point at elements that exist | DONE for sidebar steps | tests/tourSidebarAnchors.test.tsx renders the sidebar and checks each anchor |
| Onboarding text, command palette, Go To, shortcut help | NOTHING TO CHANGE | searched: no reference to a removed sidebar id (command palette and Go To use screen names, not sidebar ids) |
| e2e tests | DONE (code) | tallyParityAndPrint.spec.ts; other e2e files open screens by key or Go To |
| Test that fails on a bad tour anchor | DONE | tourSidebarAnchors.test.tsx |
| No reference to a removed id remains | DONE | search for old hint ids and old tour anchors in src, tests, e2e: 0 hits, except one deliberate "must be undefined" check in the hint test |
| e2e actually run | NOT DONE | needs your PC |

## Files touched and why
New: tests/tourSidebarAnchors.test.tsx.
Changed: src/components/layout/SidebarNav.tsx (anchor attributes only); src/content/tourRegistry.ts (4 steps: text and anchor); src/components/layout/sidebarShortcutHints.ts (old ids removed); tests/sidebarShortcutHints.test.tsx (new ids); e2e/tallyParityAndPrint.spec.ts (one step).

## Click test (6 steps)
1. Start the tour (Help, or F1 then restart). Step 3 should mention Home and six hubs.
2. Step 6 should say Accounts Hub; step 8 (GST on) Tax and Compliance Hub; step 9 Purchase Hub and Data and Settings.
3. On Home, expect key hints beside each hub (I, R, S, F, N, Y).
4. Press D on Home: Day Book opens in its own tab.
5. Turn GST off: tour step 8 is skipped, as before.
6. Run the e2e suite on your PC; tallyParityAndPrint is the one I changed.

## Command output
- `npm run typecheck`: no errors.
- vitest on 7 files (tour anchors, hint test, reachability, stock hub entry points, admin hub configs and screens, phase 7A tour test): 60 passed, 3 failed. All 3 were failing before this phase:
  - tests/sidebarShortcutHints.test.tsx "out of Tab order": the buttons use tabIndex 0 on purpose for the focus-zone keys. The old test is out of date. (The other old failure, `gw_z`, is now fixed because the "migration" id is gone.)
  - tests/phase7aChatbotVoiceTourAndHelp.test.ts, two tests (Voice VO1/VO2, Help topic id "howto_scan_chatbot" vs "help_scan_and_chatbot"). I re-ran it with the ORIGINAL tourRegistry.ts: same 2 failures.
- Not run: full suite, build, lint, e2e.

## NOT DONE and Carry-over
- The other tour anchors (top bar brand, Home, main workspace, search, backup light, help button) are not attached to any element anywhere in the app, and the tour card does not highlight any element today (it only records the anchor). Outside this phase; I did not change them.
- The four edited tour texts have no Hindi or Kannada text (the old texts had none either).
- Stale test to decide: the Tab-order assertion above (update it to the focus-zone behaviour or delete it).

## Possible conflict
tests/wording.test.ts and the word "Hub" (from 3A to 3C): still your decision.

## Remove these
None.

## UNVERIFIED rules
None.

## Files the NEXT session needs from this one
Next in order is 8A (period buckets). It needs only Phase 1; upload this CHANGES.md only if you want the history.

## Commit message
Phase 3D: tour, hints and e2e follow the new hub sidebar; guard test for sidebar anchors
