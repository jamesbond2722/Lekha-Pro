# LekhaPro Phase 2: Hub framework and Stock Hub

Needs Phase 1 applied first (it is). Apply this zip over the project, then run the checks at the bottom.

## What changed (plain English)
1. New reusable Hub screen: a list of sections on the left, the chosen screen on the right, in one tab.
2. New Stock Hub with 11 sections (Stock Summary, Godowns, Batches, Bill of Materials, Stock Journal, Physical Stock, Delivery Note, Receipt Note, Rejections In and Out, Price Lists, Reorder Levels). Movement Analysis has a slot that stays hidden until Phase 9 adds that screen.
3. The sidebar Stock entry, Gateway key S and Go To ("Stock Hub") all open it. It remembers your last section and supports deep links.
4. Sections whose company feature is off are greyed with "Turn on in Features".
5. Hindi and Kannada text added for the new labels.

## Self-audit
| Requirement | Status | Evidence |
|---|---|---|
| 1 Config-driven HubScreen, files under 300 lines | DONE | src/components/hub/ (largest file 176 lines); adding an entry is one line in stockHubConfig.ts |
| 2 Own tab, last section remembered in SQLite settings, not localStorage | DONE | useHubSection.ts; test "saves the chosen section ... never touches localStorage" and "restores the remembered section" |
| 3 Keyboard: Up/Down, Enter, Esc, Tab; keys in registry, no clash | DONE (code) | hubShortcutDefinitions.ts; test "works from the keyboard"; clash detector returns [] in stockHubEngine.test.ts. Not click-tested |
| 4 Deep link `openTab('stockHub', title, { section })` | DONE | test "opens a deep-linked section" |
| 5 All listed sections open a real screen; Movement Analysis only when it exists | DONE (code) | Stock Summary and Warehouse tabs are the existing screens; 5 voucher sections use VoucherTypeRegisterSection; Movement Analysis hidden (test) |
| 6 Honours release scope and feature switches | DONE | engine tests (hidden / locked / loading) and screen test (locked pane, turn-on with audit entry, error case) |
| 7 Sidebar, Gateway, Go To reach it; AppView and per-tab ErrorBoundary | DONE | stockHubEntryPoints.test.ts; router case in GatewayViewRouter.tsx (router already wraps every view in an ErrorBoundary; the hub adds one more around the content pane) |
| 8 Translation keys, theme tokens, tests | DONE | hi_phase2.ts, kn_phase2.ts, theme classes only (bg-app, bg-surface, border-line, text-fg, bg-accent). 35 new tests |

## Files touched and why
New: src/components/hub/ (hubTypes.ts, hubEngine.ts, stockHubConfig.ts, useHubSection.ts, turnOnFeature.ts, HubLockedPane.tsx, HubScreen.tsx, StockHubView.tsx, VoucherTypeRegisterSection.tsx), src/shortcuts/hubShortcutDefinitions.ts, src/i18n/phrases/hi_phase2.ts, kn_phase2.ts, tests/stockHubEngine.test.ts, stockHubScreen.test.tsx, stockHubEntryPoints.test.ts.
Changed:
- AdvancedInventoryView.tsx: two optional props (`forcedTab`, `embedded`) so the hub can show one tab without its own title bar. With no props it behaves exactly as before.
- src/types/index.ts, config/releaseScope.ts, labels.ts: new `stockHub` view.
- GatewayViewRouter.tsx: route. sidebarNavItems.ts: Stock entry. gatewayReportHotkeySpecs.ts: key S. goToOptions.ts: Go To entry.
- i18n/types.ts, dictionaries/enKnHi.ts: sidebar label. phrases/index.ts: wires the new phrase files.
- shortcutDefinitions.ts: registers the two hub keys. docs/DECISIONS.md: decision note.
- Two files were already over 300 lines (src/types/index.ts, goToOptions.ts); I added one line or one entry each and did not split them (out of scope).

## Click test (8 steps)
1. Open a company with Inventory on. Click Stock in the sidebar. Expect: one "Stock Hub" tab, list on the left, Stock Summary on the right.
2. Click Godowns, Batches, Bill of Materials, Physical Stock, Price Lists, Reorder Levels. Each shows the matching warehouse screen without its own title bar.
3. Click Stock Journal. Expect: a list of stock journals (newest first) and a "Stock Journal" New button. Press Enter on a row: the voucher opens. Cancelled ones are struck through.
4. Do the same for Delivery Note, Receipt Note, Rejections In and Out.
5. Close the tab, open it again from Gateway (press S) or Go To "Stock Hub". Expect: it opens on the section you used last.
6. Keyboard: with the list focused press Down, Enter (content gets focus), Shift+Tab (back to list), Tab (to content), Esc inside content (back to list), Alt+Shift+L / Alt+Shift+C.
7. Switch Inventory off in Features (F11), open the hub from Gateway. Expect: grey sections and a "Turn on in Features" button; clicking it turns Inventory on and the section loads.
8. Switch language to Hindi or Kannada. Expect: list labels and the voucher list headings translated.

## Command output
`npm run typecheck`: no errors (tsc for app and electron).
`npx vitest run` on the 3 new test files: 3 files, 35 tests passed.
I also ran the existing tests for areas I touched (sidebar, Gateway, shortcuts, translations, inventory UI, orders UI): 5 fail. The same 5 fail on the original project with Phase 1 applied and none of my changes, so they are not caused by Phase 2:
- sidebarShortcutHints: "maps every sidebar shortcut id" (gw_z) and "keeps all buttons out of Tab order"
- phase16GatewayHotkeysParity: expects 26 Gateway items, finds 19
- phase13InventoryUi: VoucherStockGrid button name
- phase19OrdersPriceBomUi: "Order or quote voucher type" label

## NOT DONE and Carry-over
- Movement Analysis: slot only, hidden until Phase 9 adds the screen.
- Not in the hub list because you did not ask for them: Valuation and Analytics, Ageing/Margin/Godowns reports, Orders and Quotes. They are still reachable through Go To (the old Warehouse screen is unchanged).
- Voucher sections show a simple list. Date and party filters stay in the Day Book.
- Not click-tested in the running app (no desktop runtime here): use the 8 steps above.
- Full test suite, build, lint, e2e not run (you run these on your PC).
- Hindi and Kannada wording is machine-assisted; a native speaker should review.

## Remove these
None.

## UNVERIFIED rules
None (no tax or GST rules touched).

## Files later phases need from this one
Phase 3: src/components/hub/ (HubScreen.tsx, hubTypes.ts, hubEngine.ts, stockHubConfig.ts as the pattern, StockHubView.tsx), the `stockHub` AppView, this CHANGES.md.
Phase 9: the same, plus `movementAnalysis` must be added to releaseScope.ts to make its slot appear.

## Commit message
Phase 2: reusable Hub screen and Stock Hub (sidebar, Gateway S, Go To), remembers last section
