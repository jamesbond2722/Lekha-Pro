# LekhaPro: Architectural & Domain Decisions Log

This document records all agreed domain rules, technical decisions, and statutory configurations.

---

## 1. Monetary Storage
- **Decision:** All monetary amounts are stored strictly as 64-bit integer numbers of **Paise** (`paise: number`).
- **Example:** ₹100.50 is stored as `10050`. ₹1,42,485.00 is stored as `14248500`.
- **Reason:** Completely prevents IEEE 754 floating-point rounding errors and drift.

## 2. Quantity Storage
- **Decision:** All stock quantities are stored as integer thousandths (`qty_milli: number`).
- **Example:** 2.500 kg is stored as `2500`. 1 piece is stored as `1000`.
- **Reason:** Eliminates fractional stock quantity drift while allowing up to 3 decimal places.

## 3. GST Calculation & Rounding Rule
- **Decision:**
  - Intra-State: Taxable amount * (GST Rate / 2) rounded to nearest paisa for CGST, and same for SGST.
  - Inter-State: Taxable amount * GST Rate rounded to nearest paisa for IGST.
  - Slabs: 0%, 5%, 12%, 18%, 28% (configurable with effective dates).

## 4. Double-Entry Integrity Rule
- **Decision:** Every voucher posting requires strict equation `SUM(Debit Paise) === SUM(Credit Paise)`.
- If difference !== 0, voucher saving is strictly rejected at the engine level.

## 5. Storage & Isolation
- **Decision:** SQLite database file per company (`Documents/LekhaPro/companies/<name>.lekha`).
- Central app settings and user logins in `app.db`.

## 6. Partnership Profit Allocation & Rounding Rule
- **Decision:** Distributable profit is allocated to partners strictly using integer basis points (`profit_share_bp`, where 10000 = 100.00%).
- Each partner's share in paise = `Math.floor((distributableProfitPaise * profit_share_bp) / 10000)`.
- If the sum of allocated shares leaves a remainder (`distributableProfitPaise - sum(shares)`), the remainder paisa (positive or negative) is allocated to the partner with the largest profit share (`profit_share_bp`). If multiple partners tie for largest, it is given to the first partner.
- **Tax Limits:** Section 40(b) tax limits on remuneration and interest are statutory tax computation items, not book entries. The posting engine records actual deed terms and agreed interest/remuneration.
