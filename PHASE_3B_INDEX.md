# Phase 3B Index — Movement/Group Analysis, Saved Views, Safe Custom Columns & Plugin Studio (`Phase_3B_TallyExtras_and_PluginStudio.zip`)

## Included Files (All Code Files Strictly < 300 Lines)
1. `PHASE_3B_INDEX.md` — Manifest and coding-agent verification commands for Phase 3B.
2. `electron/engine/reports/movementAnalysisEngine.ts` — Report-definition-driven engine for Party/Item Movement Analysis (`stock_group`, `stock_category`, `stock_item`, `ledger_group`, `ledger`, `transfer`), computing inward/outward `qty_milli`, effective rate in integer paise, and value in integer paise.
3. `electron/engine/reports/defs/party_item_movement.json` — Declarative report definition for Party & Item Movement Analysis.
4. `electron/engine/reports/defs/group_analysis.json` — Declarative report definition for Account Group Movement Analysis (e.g., Sundry Creditors / Sundry Debtors item-wise purchase & sales breakdown).
5. `electron/engine/reports/defs/ledger_analysis.json` — Declarative report definition for Party / Ledger Item-Wise Movement Analysis.
6. `electron/engine/reports/savedViewsEngine.ts` — SQLite persistence engine (using existing `report_views` table) for `Save View`, `Basis of Values`, `Change View`, and custom column definitions per company and report.
7. `src/shared/safeFormulaCatalog.ts` — Allowlisted, zero-`eval` formula catalog for `New / Alter Column` (operating strictly in integer paise, `qty_milli`, and basis points).
8. `src/components/reports/ReportAnalysisSidePanel.tsx` — Keyboard-first right-hand utility drawer providing `Basis of Values`, `Change View`, `Save View`, `New / Alter Column`, and 1-click `Exception Reports` launch (`F5`–`F10` parity).
9. `src/components/plugins/PluginAddonsTab.tsx` — Extracted Modular Add-ons & Updates view (`F8.1`) keeping `PluginsView.tsx` strictly < 300 lines.
10. `src/components/plugins/PluginsView.tsx` — Restructured LekhaPro Add-ons & Plugin Studio (`Installed` | `Available` | `Updates` | `Developer`), moving activity logs to Edit Log and removing duplicate titles (`V5`, `PG2`).
11. `electron/engine/plugin/pluginFailureGuard.ts` — Tracks consecutive plugin failures and auto-disables any plugin after 3 failures with a calm plain-English explanation (`F4.5` / `Section 5.13`).
12. `tests/phase3bTallyExtrasAndPlugins.test.ts` — Vitest suite verifying Movement & Group Analysis paise/qty maths, SQLite `Save View`, zero-`eval` custom column formulas, and 3-failure auto-disable plugin guard.

## Verification Commands for Coding Agent
- `npx vitest run tests/phase3bTallyExtrasAndPlugins.test.ts`
- `npm run check:colors`
- `npm run check:wording`
- `npm run typecheck`
