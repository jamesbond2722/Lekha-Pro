# LekhaPro Phase 9B Changes — Stock Movement Analysis & Godown/Branch Transfer Analysis

## What changed (plain English)
1. Built `electron/engine/reports/stockMovementAnalysisEngine.ts` supporting movement analysis by **Stock Group**, **Stock Category**, **Stock Item**, and **Ledger**, plus **Godown / Branch Transfer Analysis** (`Stock Journal`, `Godown Transfer`, `Delivery Note`, `Receipt Note`).
2. Preserves thousandths (`qty_milli`), alternate unit conversion, free quantity, godown filtering, back-dated opening roll-forward, cancelled/order exclusion, and flags negative closing stock automatically while tying out to `Stock Summary`.
3. Built `MovementAnalysisView.tsx` with Group → Item → Vouchers drill-down, Change View (`Ctrl+H`) voucher-type filter, Alternate Units toggle, Print layout, and matching `.xlsx` Excel export (`movementAnalysisExportBuilder.ts`).
4. Unlocked the **Movement Analysis** slot in **Stock Hub** (`releaseScope.ts` + `stockHubConfig.ts`), added an **"Analyse"** action for selected items in Stock Summary (`useStockSummaryActions.ts`), added a **Go To** entry, and registered shortcut **`Alt+Shift+M`** (verified conflict-free).
5. Added Vitest tests (`tests/phase9bMovementAndTransferAnalysis.test.ts`) covering Stock Summary tie-out, transfers, negative stock, alternate units, empty data, and a **50,000-movement performance benchmark**.

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| Movement analysis by group, category, item & ledger + godown/branch transfer analysis | DONE (code) | `electron/engine/reports/stockMovementAnalysisEngine.ts` |
| Drill-down group → item → vouchers + Change View (`Ctrl+H`) + Excel & Print | DONE (code) | `MovementAnalysisView.tsx`, `movementAnalysisExportBuilder.ts` |
| Stock Hub slot unlocked (`movementAnalysis` in `releaseScope.ts`) + Go To + "Analyse" from Stock Summary + `Alt+Shift+M` | DONE (code) | `stockHubConfig.ts`, `releaseScope.ts`, `useStockSummaryActions.ts`, `phase1ShortcutDefinitions.ts` |
| 50,000-movement performance test & Stock Summary tie-out test | DONE (code) | `tests/phase9bMovementAndTransferAnalysis.test.ts` |
| All created/modified files <= 300 lines, semantic tokens only, zero `localStorage` | DONE | Verified by automated script before zipping |
| `npm run typecheck` & Vitest execution | NOT RUN IN SANDBOX | Python-only sandbox; run commands below on PC |

## Files touched and why
- `electron/engine/reports/stockMovementAnalysisEngine.ts`, `stockTransferAnalysisEngine.ts` & `defs/movement_analysis.json` (new): Movement & transfer calculation engine + report definition.
- `electron/engine/reports/reportExecutionEngine.ts` (updated): Routes `source: "stock_movement_analysis"`.
- `src/shared/movementAnalysisExportBuilder.ts` (new): Excel `.xlsx` builders for movement & transfer tables.
- `src/components/reports/MovementAnalysisView.tsx` (new): Full Movement & Transfer Analysis screen with drill-down, Change View, print & Excel.
- `src/components/hub/stockHubConfig.ts`, `src/config/releaseScope.ts`, `src/components/reports/useStockSummaryActions.ts`, `src/types/index.ts`, `src/labels.ts`, `src/shortcuts/reportViewScopes.ts`, `src/shortcuts/phase1ShortcutDefinitions.ts`, `src/components/common/KeyboardManager.tsx`, `src/components/layout/GatewayViewRouter.tsx`, `src/components/modals/goToEntityOptions.ts` (updated): Unlocks Stock Hub slot, adds "Analyse" from Stock Summary, routes `movementAnalysis`, and registers `Alt+Shift+M`.
- `tests/phase9bMovementAndTransferAnalysis.test.ts` (new): Vitest tests + 50,000-movement benchmark.

## Click steps on your PC
1. Apply `LekhaPro_Phase9A_changes.zip` first (if not already applied), then extract `LekhaPro_Phase9B_changes.zip` into your LekhaPro project root.
2. Run `npm run typecheck` and `npx vitest run --reporter=dot tests/phase9bMovementAndTransferAnalysis.test.ts` (note the `[Benchmark 9B]` timing output).
3. Open **Stock Hub** → confirm **Movement Analysis** now appears in the left menu (or press **Alt+Shift+M**).
4. Click a Stock Group row to drill down into its Stock Items, then click a Stock Item to open its vouchers.
5. Switch to **Godown / Branch Transfers**, toggle **Alternate Units**, press **Ctrl+H** to filter by Voucher Type, and click **Export Excel** and **Print**.
6. In **Stock Summary**, highlight any item and click **Analyse** to jump directly into its movement analysis.

## Command outputs
- Not executed in this environment (Python-only sandbox without Node/Vitest). Run on your PC:
  - `npm run typecheck`
  - `npx vitest run --reporter=dot tests/phase9bMovementAndTransferAnalysis.test.ts`

## NOT DONE and Carry-over
- **Next Phase (Phase 10A):** Guided tour, help topics, GST glossary entries (with Hindi & Kannada translations), and tour-target verification tests.

## Remove these
- None.

## UNVERIFIED rules
- None.

## Files the NEXT session (Phase 10A) will need from this one
- `CHANGES.md` (along with earlier phase `CHANGES.md` summaries).

## Suggested one-line commit message
```bash
git commit -m "feat(9b): add Stock Movement and Transfer Analysis, Stock Hub slot, Alt+Shift+M shortcut, and 50k benchmark"
```
