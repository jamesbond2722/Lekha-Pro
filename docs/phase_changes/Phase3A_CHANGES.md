# LekhaPro Phase 3A: Sales Hub and Purchase Hub

Needs Phase 1 and Phase 2 applied first. Apply this zip over the project.

## What changed (plain English)
1. New Sales Hub: Sales Invoice, Quotation, Sales Order, Delivery Note, Credit Note, Receipt, Customers Outstanding, Sales Register, in one tab.
2. New Purchase Hub: Purchase Bill, Scan Bill (AI), Purchase Order, Receipt Note, Debit Note, Payment, Suppliers Outstanding, Purchase Register.
3. Open them with Gateway key I (Sales) or R (Purchase), or Go To "Sales Hub" / "Purchase Hub". The sidebar is not changed (that is 3C).
4. Sections whose feature is off are greyed with "Turn on in Features". The last section is remembered per hub.
5. Hindi and Kannada labels added.

## Self-audit
| Requirement | Status | Evidence |
|---|---|---|
| Two configs in the style of stockHubConfig.ts | DONE | salesHubConfig.ts, purchaseHubConfig.ts |
| Two view components, AppViews salesHub and purchaseHub | DONE (code) | SalesHubView.tsx, PurchaseHubView.tsx, types, router cases |
| Release-scope entries, Go To entries | DONE (code) | releaseScope.ts, goToOptions.ts, goToEntityOptions.ts |
| Hindi and Kannada labels | DONE | hi_phase3a.ts, kn_phase3a.ts; test compares both files and every label |
| Every entry opens a real screen, no dead links | DONE (code) | tradeHubRenderer.tsx shows an error screen for an unwired target; tests |
| Bills Outstanding pre-filtered | DONE | initialTab prop: Receivables (Sales), Payables (Purchase) |
| Honour release scope and feature switches | DONE (code) | resolveHubEntries tests; screen tests for locked sections |
| Last section remembered in SQLite settings | DONE (code) | keys hub.lastSection.salesHub / purchaseHub; no localStorage test |
| Tests | WRITTEN, NOT RUN | tradeHubConfigs.test.ts, tradeHubScreen.test.tsx |
| E-Invoice Center entry | NOT DONE | left for 3E as instructed |

## Files touched and why
New: src/components/hub/ salesHubConfig.ts, purchaseHubConfig.ts, SalesHubView.tsx, PurchaseHubView.tsx, tradeHubRenderer.tsx; src/i18n/phrases/hi_phase3a.ts, kn_phase3a.ts; tests/tradeHubConfigs.test.ts, tradeHubScreen.test.tsx.
Changed:
- hubTypes.ts: two new target kinds (billsOutstanding, dayBookType) and a "return to list" event. HubScreen.tsx: listens to that event. StockHubView.tsx: one line so it still compiles with the new kinds.
- BillsOutstandingView.tsx, DayBookView.tsx: optional props (initialTab / initialVoucherType, embedded). Without them they behave as before. Both were already over 300 lines; I added a few lines and did not split them.
- types/index.ts, labels.ts, releaseScope.ts, GatewayViewRouter.tsx: the two new views.
- goToOptions.ts, goToEntityOptions.ts: Go To entries and release-scope mapping.
- gatewayReportHotkeySpecs.ts: Gateway keys I and R.
- phrases/index.ts: wires the new phrase files. docs/DECISIONS.md: decision note.

## Click test (8 steps)
1. Press I on the Gateway (or Go To "Sales Hub"). Expect one "Sales Hub" tab, list on the left, Sales Invoice list on the right.
2. Click each section. Voucher sections list only that type, newest first; Enter opens a voucher; the New button creates one.
3. Click Customers Outstanding. Expect Bills Outstanding on the Receivables tab.
4. Click Sales Register. Expect the Day Book already showing Sales only.
5. Press R (or Go To "Purchase Hub"). Check Purchase Bill, Scan Bill (AI), Suppliers Outstanding (Payables tab), Purchase Register (Day Book on Purchase).
6. In Day Book or Bills Outstanding inside a hub press the Back button or Esc. Expect focus to return to the hub list, and the tab stays open.
7. Close and reopen a hub. Expect it to open on the section you used last.
8. Turn Sales Orders (or Inventory) off in Features. Expect that section greyed with "Turn on in Features"; clicking it turns it on.

## Command output
NOT RUN. No network in the build session, so dependencies could not be installed: `npm run typecheck` and vitest were not run. A limited `tsc` with the global compiler caught one real error (StockHubView.tsx), which is fixed; the remaining errors it printed come from the missing dependencies in untouched code. Please run on your PC: `npm run typecheck` and `npx vitest run tests/tradeHubConfigs.test.ts tests/tradeHubScreen.test.tsx tests/stockHubEngine.test.ts tests/stockHubScreen.test.tsx tests/stockHubEntryPoints.test.ts`.

## NOT DONE and Carry-over
- E-Invoice Center entry in the Sales Hub (3E).
- Sales Register and Purchase Register are the Day Book filtered by type, not a separate register screen with tax columns.
- Inside a hub, Day Book and Bills Outstanding keep their own keys only partly: the hub does not register the report key scope, so some report shortcuts may not work there. Mouse works. Check in click step 6.
- Not click-tested. Full suite, build, lint, e2e not run.
- Gateway icons: the existing icon map looks up by id but is keyed by action name, so all Gateway report items already show the same default icon. Not changed.

## Possible conflict (your decision)
tests/wording.test.ts bans the word "Hub" in Gateway titles, screen titles and the release screen list. "Stock Hub" from Phase 2 already trips it, and "Sales Hub" and "Purchase Hub" add more. I followed the prompt names. Either rename the hubs or relax that test.

## Remove these
None.

## UNVERIFIED rules
None (no tax or GST rules touched).

## Files the NEXT session (3B) needs from this one
src/components/hub/ (all files, including tradeHubRenderer.tsx and the two configs as the pattern), the AppViews salesHub and purchaseHub, this CHANGES.md.

## Commit message
Phase 3A: Sales Hub and Purchase Hub (Gateway I and R, Go To), Bills Outstanding and Day Book open pre-filtered
