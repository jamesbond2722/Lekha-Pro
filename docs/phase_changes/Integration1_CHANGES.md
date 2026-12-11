# LekhaPro Integration-1 — Combined Overlay (Phases 7A-2 through 10B) & Static Audit

## What changed (plain English)
1. Merged all 10 phase zips (`7A-2`, `7A-3`, `7B-1`, `7B-2`, `8B`, `8C`, `9A`, `9B`, `10A`, `10B`) cleanly onto `LekhaPro_Phase1_to_7A1_Complete.zip` into one ready-to-extract overlay zip (`LekhaPro_Phase7A2_to_10B_Combined_Overlay.zip`).
2. Fixed four real cross-phase integration bugs caught during static audit:
   - Added `ledgerMonthlySummary`, `partyItemAnalysis`, and `movementAnalysis` to `src/config/releaseScope.ts` (so `GatewayLayout` allows rendering all three screens and unlocks the Stock Hub slot).
   - Wired `case 'party_item_analysis':` and `case 'stock_movement_analysis':` in `electron/engine/reports/reportExecutionEngine.ts`.
   - Wired the **Analyse** button cleanly into `LedgerStatementView.tsx` (`extraControls`).
   - Fixed `LedgerMonthlySummaryView.tsx`, `PeriodBucketsPanel.tsx`, `PartyItemAnalysisView.tsx`, and `MovementAnalysisView.tsx` to read `res.metadata.raw` (matching `reportExecutionEngine.ts`'s return shape).
3. Verified all 57 migrations (`001` through `057`) are strictly sequential with zero gaps and zero duplicates.
4. Verified all 96 touched code/doc files have zero broken relative imports, every `.ts`/`.tsx`/`.sql` file is `<= 300` lines, zero raw hex/Tailwind colours, and zero `localStorage` usage.

## Static Audit Summary
| Check | Result |
|---|---|
| Migrations `001`..`057` sequential (gaps / duplicates) | **PASS** (57 migrations, 0 gaps, 0 duplicates) |
| Cross-phase preservation across 19 multi-touched files | **PASS** (all markers verified after 4 Integration-1 fixes) |
| Broken relative imports across all 96 touched files | **PASS** (0 broken imports) |
| File length `<= 300` lines on all `.ts`/`.tsx`/`.sql` files | **PASS** (0 violations) |
| Semantic theme tokens only & zero `localStorage` | **PASS** (0 violations) |
| Local PC test/build/lint/check run | **PENDING — REQUIRED FOR INTEGRATION-2** |

## Steps to Run Integration-2 on Your PC
1. Extract `LekhaPro_Phase7A2_to_10B_Combined_Overlay.zip` directly into your `LekhaPro_Phase1_to_7A1_Complete` project root (overwriting updated files — no need to extract the 10 individual zips separately).
2. Run these 4 commands on your PC:
   - `npm run typecheck`
   - `npm run test`
   - `npm run build`
   - `npm run lint` and `npm run check`
3. Paste any failing lines (along with your pre-phase baseline failures, if any) in your next message to run **Integration-2** (fixing any new failures and verifying all end-to-end journeys).

## Suggested one-line commit message
```bash
git commit -m "chore(integration-1): merge phases 7a-2 to 10b overlay and fix releaseScope, report router, and metadata.raw wiring"
```
