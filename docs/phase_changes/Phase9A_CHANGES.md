# LekhaPro Phase 9A Changes — Party-Item Analysis with Margin

## What changed (plain English)
1. Built `electron/engine/reports/partyItemAnalysisEngine.ts` to compute per-item Purchases, Sales, Returns (in their own column), Effective Rates (including free quantity dilution using `docs/DECISIONS.md` integer-paisa rounding), Last Purchase vs Current Sales Rate, Alternate Unit conversion, and Margin (₹ and %) for either a single Party Ledger or an Account Group (including nested sub-groups).
2. Registered `party_item_analysis` in `electron/engine/reports/defs/party_item_analysis.json` and `reportExecutionEngine.ts`.
3. Built `PartyItemAnalysisView.tsx` with Phase 8B's **Change View (`Ctrl+H`)** voucher-type filter, sticky scrollable table with Grand Totals, Print layout, and matching `.xlsx` Excel export (`partyItemExportBuilder.ts`).
4. Wired all entry points: **Accounts Hub**, **Go To**, **"Analyse"** button inside **Ledger Vouchers**, and registered shortcut **`Alt+Y`** (verified conflict-free).
5. Added Vitest tests (`tests/phase9aPartyItemAnalysis.test.ts`) covering margin maths, returns, free quantity, unit conversion, cancelled exclusion, group recursion, empty data, and Excel tie-out.

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| Party & Group item analysis (purchase/sales qty, eff. rate, value, margin, last vs current rate, returns) | DONE (code) | `electron/engine/reports/partyItemAnalysisEngine.ts` |
| Effective rate & margin in integer paise (`docs/DECISIONS.md` rounding) | DONE (code) | `partyItemAnalysisEngine.ts`, `tests/phase9aPartyItemAnalysis.test.ts` |
| Change View (`Ctrl+H`), sticky scroll with Grand Totals, Excel export & Print | DONE (code) | `PartyItemAnalysisView.tsx`, `partyItemExportBuilder.ts` |
| Entry points: Accounts Hub, Go To, "Analyse" from Ledger Vouchers, shortcut `Alt+Y` | DONE (code) | `accountsHubConfig.ts`, `goToEntityOptions.ts`, `LedgerStatementView.tsx`, `phase1ShortcutDefinitions.ts` |
| All created/modified files <= 300 lines, semantic tokens only, zero `localStorage` | DONE | Verified by automated script before zipping |
| `npm run typecheck` & Vitest execution | NOT RUN IN SANDBOX | Python-only sandbox; run commands below on PC |

## Files touched and why
- `electron/engine/reports/partyItemAnalysisEngine.ts` & `defs/party_item_analysis.json` (new): Party/group item margin calculation engine & declarative report definition.
- `electron/engine/reports/reportExecutionEngine.ts` (updated): Routes `source: "party_item_analysis"`.
- `src/shared/partyItemExportBuilder.ts` (new): `.xlsx` export matching screen Grand Totals.
- `src/components/reports/PartyItemAnalysisView.tsx` (new): Full Party-Item Analysis screen with Change View, alternate unit toggle, print & Excel export.
- `src/components/reports/LedgerStatementView.tsx` (updated): Adds **Analyse** button to jump straight into Party-Item Analysis for the open ledger.
- `src/types/index.ts`, `src/config/releaseScope.ts`, `src/labels.ts`, `src/shortcuts/reportViewScopes.ts`, `src/shortcuts/phase1ShortcutDefinitions.ts`, `src/components/common/KeyboardManager.tsx`, `src/components/layout/GatewayViewRouter.tsx`, `src/components/modals/goToEntityOptions.ts`, `src/components/hub/accountsHubConfig.ts` (updated): Routes `partyItemAnalysis` and registers `Alt+Y`.
- `tests/phase9aPartyItemAnalysis.test.ts` (new): Vitest tests for Phase 9A.

## Click steps on your PC
1. Apply `LekhaPro_Phase8B_changes.zip` and `LekhaPro_Phase8C_changes.zip` first (if not already applied), then extract `LekhaPro_Phase9A_changes.zip` into your LekhaPro project root.
2. Run `npm run typecheck` and `npx vitest run --reporter=dot tests/phase9aPartyItemAnalysis.test.ts`.
3. Press **Alt+Y** (or open **Accounts Hub → Party-Item Analysis** or click **Analyse** inside any Ledger Statement).
4. Switch **Analyse By** between **Single Party / Ledger** and **Account Group** (e.g. Sundry Debtors), and toggle **Show Alternate Units**.
5. Press **Ctrl+H** to filter by Voucher Type, then click **Export Excel** and **Print** — confirm the Excel Grand Total matches the screen Grand Total to the exact paisa.

## Command outputs
- Not executed in this environment (Python-only sandbox without Node/Vitest). Run on your PC:
  - `npm run typecheck`
  - `npx vitest run --reporter=dot tests/phase9aPartyItemAnalysis.test.ts`

## NOT DONE and Carry-over
- **Next Phase (Phase 9B):** Stock movement analysis by group/category/item/ledger and godown/branch transfer analysis, drill-down, `movementAnalysis` Stock Hub slot, and 50,000-movement performance benchmark.

## Remove these
- None.

## UNVERIFIED rules
- None.

## Files the NEXT session (Phase 9B) will need from this one
- `electron/engine/reports/partyItemAnalysisEngine.ts`, `src/components/reports/PartyItemAnalysisView.tsx`, `src/shared/partyItemExportBuilder.ts`, and `CHANGES.md`.

## Suggested one-line commit message
```bash
git commit -m "feat(9a): add Party-Item Analysis with margin, returns, alternate units, Alt+Y shortcut, and Excel export"
```
