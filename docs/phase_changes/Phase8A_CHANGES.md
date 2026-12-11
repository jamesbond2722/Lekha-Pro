# LekhaPro Phase 8A Changes — Period Buckets Calculation Engine

## What changed (plain English)
1. Built the offline Period Buckets engine (`periodBucketDates.ts`, `periodBucketsEngine.ts`, `stockPeriodBucketsEngine.ts`) supporting Daily, Weekly (configurable Monday/Sunday start), Fortnightly, Monthly, Quarterly, Half-Yearly, and Yearly buckets across the April–March Indian Financial Year.
2. Implemented period bucket calculations for Ledgers (opening, debit, credit, closing Dr/Cr in integer paise), Stock Items (opening, inward, outward, closing in thousandths `qty_milli` and integer paise), and Voucher Type totals (Sales, Purchase, etc.).
3. Excluded cancelled and optional vouchers and rolled opening/closing balances forward so back-dated entries and leap years tie to the exact paisa with `generateFullLedgerStatement`.
4. Registered `period_buckets` in `electron/engine/reports/defs/period_buckets.json` and wired `case 'period_buckets'` in `reportExecutionEngine.ts`.
5. Added `tests/phase8aPeriodBuckets.test.ts` covering all 7 granularities, leap day (`2024-02-29`), FY boundary (`31-Mar` vs `01-Apr`), back-dated/cancelled/optional vouchers, registry execution, and a 100,000-voucher benchmark.

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| 7 period granularities (Daily to Yearly, FY Apr–Mar, weekStart setting) | DONE (code) | `electron/engine/reports/periodBucketDates.ts`, `resolveSettingsPeriodContext()` |
| Ledger, Stock Item & Sales/Purchase period buckets in integer paise & `qty_milli` | DONE (code) | `electron/engine/reports/periodBucketsEngine.ts`, `stockPeriodBucketsEngine.ts` |
| Bucket sums equal `generateFullLedgerStatement` | DONE (code) | `tests/phase8aPeriodBuckets.test.ts` ("matches generateFullLedgerStatement totals...") |
| Registered in report definition registry | DONE (code) | `electron/engine/reports/defs/period_buckets.json`, `reportExecutionEngine.ts` |
| All files under 300 lines, zero new libraries | DONE | Verified line counts: all files <= 265 lines |
| Typecheck & Vitest execution | NOT RUN IN SANDBOX | Sandbox has no Node/Vitest runtime; run commands below on PC |

## Files touched and why
- `electron/engine/reports/periodBucketDates.ts` (new): pure UTC date & Indian FY bucket boundary helpers.
- `electron/engine/reports/periodBucketsEngine.ts` (new): SQLite aggregation engine for ledger & voucher-type period buckets + registry dispatcher.
- `electron/engine/reports/stockPeriodBucketsEngine.ts` (new): SQLite aggregation engine for stock item period buckets (`qty_milli` & paise).
- `electron/engine/reports/defs/period_buckets.json` (new): declarative report definition loaded by `reportDefRegistry.ts`.
- `electron/engine/reports/reportExecutionEngine.ts` (updated): routes `source: "period_buckets"` to `executePeriodBucketsReport`.
- `tests/phase8aPeriodBuckets.test.ts` (new): unit tests + 100,000-voucher benchmark.

## Verification steps on your PC (no screens in 8A; screens come in 8B)
1. Extract `LekhaPro_Phase8A_changes.zip` into your LekhaPro project root.
2. Run `npm run typecheck`.
3. Run `npx vitest run --reporter=dot tests/phase8aPeriodBuckets.test.ts` and paste the `[Benchmark 8A]` timing line when starting Phase 8B.

## Command outputs
- Not executed in this environment (Python-only sandbox without Node/Vitest). Run the two commands above on your PC.

## NOT DONE and Carry-over
- **Carry-over to Phase 8B:** Reusable "Change View" control (`Daily / Weekly / Fortnightly / Monthly / Quarterly / Half-Yearly / Yearly` + voucher-type filter + related reports) and clickable SVG chart wired into Ledger Monthly Summary.
- **Note on Phase 4A-1 (E-Invoice):** Requires one portal-accepted e-invoice JSON sample from you whenever you want to start Track A (`4A-1` → `7B-2`).

## Remove these
- None.

## UNVERIFIED rules
- None (pure calendar/FY bucket arithmetic and double-entry sum invariants).

## Files the NEXT session (Phase 8B) will need from this one
- `electron/engine/reports/periodBucketDates.ts` (`PeriodGranularity`, `WeekStartDay`, `DateBucketDef`)
- `electron/engine/reports/periodBucketsEngine.ts` (`generateLedgerPeriodBuckets`, `generateStockItemPeriodBuckets`, `generateVoucherTypePeriodBuckets`, `LedgerPeriodBucketsResult`, `LedgerPeriodBucketRow`)
- `electron/engine/reports/stockPeriodBucketsEngine.ts` (`StockPeriodBucketRow`, `StockPeriodBucketsResult`)
- `electron/engine/reports/defs/period_buckets.json` (report id `'period_buckets'`)
- `CHANGES.md` (this file)

## Suggested one-line commit message
```bash
git commit -m "feat(8a): add period buckets engine (daily to yearly) and register period_buckets report"
```
