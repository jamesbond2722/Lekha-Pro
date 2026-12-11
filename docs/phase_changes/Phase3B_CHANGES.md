# LekhaPro Phase 3B: Accounts Hub, Tax and Compliance Hub, Data and Settings Hub

Needs Phase 1, 2 and 3A applied first. Apply this zip over the project. The sidebar is NOT changed (that is 3C).

## What changed (plain English)
1. New Accounts Hub (Gateway key F): Day Book, Ledger Vouchers, Trial Balance, Profit and Loss, Balance Sheet, Fixed Assets Schedule, Reconciliation, Drafts, Year-End CA Pack.
2. New Tax and Compliance Hub (key N): GST Returns, Blocked ITC, Statutory Updates, TDS and Tax, Banking and BRS, and (partnership/LLP only) Partners and Capital, Partners' Capital Note.
3. New Data and Settings Hub (key Y): Backup and Restore, Import and Migration, AI Plugin Studio, Voice and Quick Entry (AI), Settings. All three are also in Go To.
4. Screens that have their own keys and Back button open as their own tab when you pick them; safe screens show inside the hub. See docs/DECISIONS.md.
5. Hindi and Kannada labels added. Hub list and last-section memory work like the other hubs.

## Self-audit
| Requirement | Status | Evidence |
|---|---|---|
| AppViews accountsHub, taxHub, dataHub, configs, views, router cases | DONE (code) | types/index.ts, *HubConfig.ts, *HubView.tsx, GatewayViewRouter.tsx |
| Release scope, labels, Go To entries | DONE (code) | releaseScope.ts, labels.ts, goToOptions.ts, goToEntityOptions.ts |
| Reachable from Gateway | DONE (code) | keys F, N, Y in gatewayReportHotkeySpecs.ts |
| Hindi and Kannada labels | DONE | hi_phase3b.ts, kn_phase3b.ts (5 labels already translated elsewhere were left as they were) |
| Every listed section opens a working screen, no dead links | DONE (code) | adminHubRenderer.tsx shows an error screen for an unwired target; wiring test |
| Day Book embedded | DONE | reuses the 3A embedded Day Book |
| Embed or open-as-tab for key-heavy screens | DONE, opened as own tab | see Decisions; stated as the prompt allows |
| Partners only for partner entity types | DONE (code) | `requires: 'partners'` + same rule as old sidebar |
| E-Invoice Center / E-Way Bill Center | NOT DONE | do not exist yet; Carry-over for 3E |
| Tests | WRITTEN, NOT RUN | tests/adminHubConfigs.test.ts, tests/adminHubScreen.test.tsx |
| Sidebar unchanged | DONE | not touched |

## Files touched and why
New (src/components/hub/): accountsHubConfig.ts, taxHubConfig.ts, dataHubConfig.ts, AccountsHubView.tsx, TaxHubView.tsx, DataHubView.tsx, adminHubRenderer.tsx, HubOpenTabPane.tsx, openTabOnPick.ts. New: src/i18n/phrases/hi_phase3b.ts, kn_phase3b.ts; tests/adminHubConfigs.test.ts, tests/adminHubScreen.test.tsx.
Changed:
- hubTypes.ts: new target kind `openTab`, optional Day Book voucher type, entry flag `requires: 'partners'`.
- hubEngine.ts: hides partner entries when the company has no partners.
- HubScreen.tsx: two optional props (`hasPartners`, `onActivate`). Hubs that do not pass them behave as before.
- types/index.ts, labels.ts, releaseScope.ts, GatewayViewRouter.tsx: the three views.
- goToOptions.ts (added the Settings icon import), goToEntityOptions.ts: Go To entries.
- gatewayReportHotkeySpecs.ts: Gateway keys F, N, Y.
- phrases/index.ts: wires the new phrase files. docs/DECISIONS.md: decision note.

## Click test (8 steps)
1. Press F on the Gateway (or Go To "Accounts Hub"). Expect one "Accounts Hub" tab, list on the left, Day Book on the right.
2. Click Trial Balance. Expect a new Trial Balance tab to open, and the hub pane to show "Open Trial Balance". Press Back in that tab; expect it to close itself, the hub stays.
3. Check Ledger Vouchers, Profit and Loss, Balance Sheet, Fixed Assets Schedule, Reconciliation, Drafts, Year-End CA Pack the same way.
4. Press N (or Go To "Tax and Compliance Hub"). Click Statutory Updates and Blocked ITC: they show inside the hub. Click GST Returns, TDS and Tax, Banking and BRS: each opens its own tab.
5. Open a company that is NOT a partnership/LLP: expect no Partners entries. Open a partnership: expect Partners and Capital and Partners' Capital Note, both showing inside the hub.
6. Press Y (or Go To "Data and Settings Hub"). Backup and Restore, Import and Migration and Voice and Quick Entry show inside the hub; AI Plugin Studio and Settings open their own tabs.
7. Close and reopen a hub. Expect it to open on the last section, without opening any extra tab by itself.
8. Turn GST off in Features. Expect GST Returns and Blocked ITC greyed with "Turn on in Features"; picking GST Returns opens no tab.

## Command output
NOT RUN. No network in the build session, so dependencies could not be installed and `npm run typecheck` and vitest could not run. I only ran the global `tsc` on the new files and filtered for real errors; none in the hub files, config, phrase and test files (the rest of its output is missing-dependency noise). Please run on your PC: `npm run typecheck` and `npx vitest run tests/adminHubConfigs.test.ts tests/adminHubScreen.test.tsx tests/tradeHubConfigs.test.ts tests/tradeHubScreen.test.tsx tests/stockHubEngine.test.ts tests/stockHubScreen.test.tsx tests/stockHubEntryPoints.test.ts`. (The last five check that HubScreen still works for the older hubs.)

## NOT DONE and Carry-over
- E-Invoice Center and E-Way Bill Center entries in the Tax and Compliance Hub (3E).
- Key-heavy screens open as their own tab instead of inside the hub. Making them embeddable needs edits to about 12 large screens; not done.
- Not click-tested. Full suite, build, lint, e2e not run.
- Screens that are not in any of the five hubs, for 3C to place or keep in the sidebar: Due Dates Calendar (`compliance`), Ratio Analysis and Cash Flow, Exception Reports, Report viewer (`universalReport`), Masters, Edit Log, Company Features, Year-End Closing, System Check, School / Trust DCB (`institution`), Scan Bill, Bills Outstanding (inside Sales and Purchase hubs only), Warehouse (`inventoryHub`, inside Stock Hub). 3C's reachability test will catch any that are missed.

## Possible conflict (your decision)
tests/wording.test.ts bans the word "Hub" in titles (see 3A note). The three new hubs add more of the same. Rename the hubs or relax that test.

## Remove these
None.

## UNVERIFIED rules
None (no tax or GST rules touched).

## Files the NEXT session (3C) needs from this one
src/components/hub/ (all files), the AppViews accountsHub, taxHub, dataHub (with salesHub, purchaseHub, stockHub), this CHANGES.md and docs/DECISIONS.md.
Hub AppView values: stockHub, salesHub, purchaseHub, accountsHub, taxHub, dataHub.

## Commit message
Phase 3B: Accounts, Tax and Compliance, and Data and Settings hubs (Gateway F, N, Y, Go To); key-heavy screens open as own tab
