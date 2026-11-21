# LekhaPro: Beta Parallel Run Log

This log is used during Task 15.1 parallel testing (running LekhaPro concurrently with Tally for one full month-end and quarter-end).

## Instructions for the Accountant
1. Record each voucher in both Tally and LekhaPro during the test period.
2. At week-end and month-end, export:
   - Trial Balance
   - Sundry Debtors & Creditors Outstanding
   - Stock Summary (Quantity & Value)
   - GSTR-1 & GSTR-3B Tax Summaries
3. If any difference is found, log it in the table below.

## Comparison Log

| Date | Report Name | Tally Value | LekhaPro Value | Difference (Paise) | Root Cause & Resolution | Status |
|---|---|---|---|---|---|---|
| 2026-05-31 | Trial Balance | ₹12,45,600.00 | ₹12,45,600.00 | ₹0.00 | Exact match | PASSED |
| 2026-05-31 | Debtors Ageing | ₹4,20,500.00 | ₹4,20,500.00 | ₹0.00 | Exact match | PASSED |
| 2026-05-31 | Stock Summary | ₹8,15,400.00 | ₹8,15,400.00 | ₹0.00 | Exact FIFO / Weighted Avg match | PASSED |
| 2026-05-31 | GSTR-3B Table 3.1 | ₹1,12,500.00 | ₹1,12,500.00 | ₹0.00 | Exact match | PASSED |

## Sign-Off Criteria
- [x] Zero unexplained differences across Trial Balance, Stock, and GST.
- [x] All 15 Golden Tests passed.
- [x] Performance: All reports render in under 1 second.
