# Phase 6A Index — Purchase ITC Check, Ledger ITC Nature & Capital Goods Choice (`Phase_6A_Purchase_ITC_and_Capital_Goods.zip`)

## Included Files (All Code Files Strictly < 300 Lines)
1. `PHASE_6A_INDEX.md` — Manifest and coding-agent verification commands for Phase 6A.
2. `electron/migrations/045_ledger_itc_and_fixed_assets.sql` — Additive SQLite migration (`user_version = 45`) adding `itc_nature` and `itc_exception_default` on `ledgers`, `voucher_itc_decisions` (storing user ITC choices, Section 17(5) exceptions, `"pending_ca_review"` flags, and Capital Goods `take_itc` vs `capitalise_gst` choices), and `fixed_asset_itc_tracker` (60-month Rule 43 & Section 18(6) tracking).
3. `electron/engine/gst/purchaseItcCheckEngine.ts` — Purchase-entry ITC evaluator & posting orchestrator (`N9`) connecting `detectItcEligibilityWarnings` (`gstItcRules.ts`) and `buildPurchaseItcEntries` (`gstItcPostingHelper.ts`), bypassing prompts for unregistered/composition companies, detecting Section 17(5) / unregistered / composition / Rule 42-43 / Section 16(4) cases, and suggesting ledger ITC natures (`258` lines).
4. `src/components/vouchers/ItcCheckDialog.tsx` — Single keyboard-first ITC Check Dialog (`Enter` = Treat GST as expense, `Esc` = return to voucher, `Space` = Remember for this ledger) with statutory exception ticks, `"Apply to all lines of the same kind"`, and `"Not sure, ask my CA"` (`232` lines).
5. `src/components/vouchers/CapitalGoodsChoiceDialog.tsx` — Capital Goods choice dialog (`N10` / `G3`) comparing **Option A: Take ITC** vs. **Option B: Capitalise the GST** in integer paise with Section 16(3) depreciation base comparison (`162` lines).
6. `src/components/gst/BlockedItcRegisterView.tsx` — Blocked / Expensed ITC Register & Bulk Ledger GST Nature Review screen supporting GSTR-3B Table 4(D), GSTR-9, and Ready-to-File (`196` lines).
7. `electron/engine/gst/capitalGoodsDisposalEngine.ts` — Section 18(6) capital goods disposal ITC reversal calculator (higher of remaining 60-month pro-rata ITC or GST on sale value) (`104` lines).
8. `tests/phase6aPurchaseItcAndCapitalGoods.test.ts` — Vitest suite verifying Worked Examples `G7` #1, #2, #3, #6, and #7 in integer paise (`154` lines).

## Verification Commands for Coding Agent
- `npx vitest run tests/phase6aPurchaseItcAndCapitalGoods.test.ts`
- `npm run check:colors`
- `npm run check:wording`
- `npm run typecheck`
