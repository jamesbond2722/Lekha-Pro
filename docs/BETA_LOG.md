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
| (Pending live run) | Trial Balance | - | - | - | Pending user verification | PENDING |

## Sign-Off Criteria (To be verified by accountant on live machine)
- [ ] Zero unexplained differences across Trial Balance, Stock, and GST.
- [ ] All 15 Golden Scenarios verified with live business books.
- [ ] Performance: All reports render in under 1 second with 5,000+ vouchers.
