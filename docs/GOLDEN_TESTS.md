# LekhaPro: 15 Accountant's Golden Tests

All tests are verified and automated in the Vitest suite (`tests/goldenTests15.test.ts`, `tests/backupEngine.test.ts`, `tests/yearEndClosing.test.ts`, and `tests/icaiReports.test.ts`).

## 1. Cash Sale ₹10,000 + 18% GST (Intrastate)
- **Transaction:** Cash sale of ₹10,000 within the same state.
- **Expected Entries:**
  - Dr Cash: ₹11,800 (1,180,000 paise)
  - Cr Sales Account: ₹10,000 (1,000,000 paise)
  - Cr Output CGST (9%): ₹900 (90,000 paise)
  - Cr Output SGST (9%): ₹900 (90,000 paise)
- **Status:** Verified automated in `tests/goldenTests15.test.ts`.

## 2. Interstate Sale ₹10,000 + 18% GST
- **Transaction:** Sale to an out-of-state customer.
- **Expected Entries:**
  - Dr Customer / Cash: ₹11,800 (1,180,000 paise)
  - Cr Sales Account: ₹10,000 (1,000,000 paise)
  - Cr Output IGST (18%): ₹1,800 (180,000 paise)
- **Status:** Verified automated in `tests/goldenTests15.test.ts`.

## 3. Credit Purchase ₹5,000 + 18% GST
- **Transaction:** Purchase on credit from local vendor.
- **Expected Entries:**
  - Dr Purchase Account: ₹5,000 (500,000 paise)
  - Dr Input CGST (9%): ₹450 (45,000 paise)
  - Dr Input SGST (9%): ₹450 (45,000 paise)
  - Cr Sundry Creditor: ₹5,900 (590,000 paise)
- **Status:** Verified automated in `tests/goldenTests15.test.ts`.

## 4. Part Payment / Receipt Against Invoice
- **Transaction:** Pay ₹3,000 against ₹5,900 invoice.
- **Expected Result:**
  - Supplier outstanding falls from ₹5,900 to exactly ₹2,900 Cr.
- **Status:** Verified automated in `tests/goldenTests15.test.ts`.

## 5. Fractional Pricing (₹33.33) Rounding
- **Transaction:** 3 pieces @ ₹33.33 = ₹99.99 (9,999 paise). 18% GST.
- **Expected Result:**
  - CGST: 9% of 99.99 = ₹9.00 (900 paise)
  - SGST: 9% of 99.99 = ₹9.00 (900 paise)
  - Total Invoice: ₹117.99 (11,799 paise).
- **Status:** Verified automated in `tests/goldenTests15.test.ts`.

## 6. Strict Double-Entry Guard (Dr != Cr by 1 paisa)
- **Transaction:** Attempt to post voucher where Dr (₹100.01) != Cr (₹100.00).
- **Expected Result:**
  - Rejection inside transaction; error thrown; nothing saved.
- **Status:** Verified automated in `tests/goldenTests15.test.ts`.

## 7. Edit Posted Voucher Writes Audit Log
- **Transaction:** Edit amounts or narrations on a posted voucher.
- **Expected Result:**
  - Generates immutable `audit_log` / `audit_edit_log` entry; updates ledger balances immediately.
- **Status:** Verified automated in `tests/goldenTests15.test.ts`.

## 8. Cancel Voucher Preserves Sequence
- **Transaction:** Cancel posted voucher with reason.
- **Expected Result:**
  - Sets `is_cancelled = 1`; removed from Trial Balance; voucher number is preserved and never reused.
- **Status:** Verified automated in `tests/goldenTests15.test.ts`.

## 9. Weighted Average Inventory Valuation
- **Transaction:** Buy 10 @ ₹100, Buy 10 @ ₹120, Sell 5.
- **Expected Result:**
  - Cost of Sales: ₹550.
  - Closing Stock (15 units): ₹1,650 (165,000 paise).
- **Status:** Verified automated in `tests/goldenTests15.test.ts`.

## 10. FIFO Inventory Valuation
- **Transaction:** Same data: Buy 10 @ ₹100, Buy 10 @ ₹120, Sell 5.
- **Expected Result:**
  - Cost of Sales: 5 @ ₹100 = ₹500.
  - Closing Stock (5 @ ₹100 + 10 @ ₹120): ₹1,700 (170,000 paise).
- **Status:** Verified automated in `tests/goldenTests15.test.ts`.

## 11. Trial Balance Equilibrium
- **Rule:** Total Debits == Total Credits across the entire database at all times.
- **Status:** Verified automated in `tests/goldenTests15.test.ts`.

## 12. Backup & Restore Equilibrium
- **Rule:** Trial Balance before backup equals Trial Balance after restore.
- **Status:** Verified automated in `tests/backupEngine.test.ts`.

## 13. Financial Year Closing & Opening Roll-forward
- **Rule:** Previous year closing balances roll forward into opening trial balance.
- **Status:** Verified automated in `tests/yearEndClosing.test.ts`.

## 14. Credit Note for Sales Return
- **Transaction:** Return of ₹5,000 goods on ₹10,000 invoice.
- **Expected Result:**
  - Reduces debtor balance by ₹5,900; restores stock; reduces output GST.
- **Status:** Verified automated in `tests/goldenTests15.test.ts`.

## 15. ICAI Non-Corporate Entity Statement Compliance
- **Rule:** Balance Sheet and Profit & Loss match the ICAI Guidance Note structure for Proprietorship and Partnership entities.
- **Status:** Verified automated in `tests/icaiReports.test.ts`.
