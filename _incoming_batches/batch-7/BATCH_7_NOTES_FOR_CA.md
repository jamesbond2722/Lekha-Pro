# Batch 7 â€” CA decision note: Rule 43 month-60 remainder

## Background

Rule 43 requires a 60-month reversal schedule for capital-goods ITC used for
common purposes. Each month's reversal `Tm` is computed as `Tc Ã— E/F`, where
`Tc = totalItc / 60` and `E/F` is the exempt-turnover ratio for the period.

Because `Tc` is an integer (rounded), summing 60 months of `Tm` will usually
not exactly equal `totalItc`. Two statutory interpretations exist:

### Option A â€” spec_literal (current default, Batch 3 behaviour)

- Months 1â€“59: `Tm = Tc Ã— E/F` (rounded per month).
- Month 60: `Tm = totalItc âˆ’ Î£(months 1â€“59)` â€” forces the sum to equal `totalItc`.
- **Pros:** No drift survives past month 60. Books reconcile cleanly at end of life.
- **Cons:** Month 60 can receive a larger reversal than other months. If the
  accountant under-paid in earlier months, month 60 corrects it all at once.

### Option B â€” non_forced (Batch 7 addition, requires CA approval)

- Months 1â€“60: `Tm = Tc Ã— E/F` (identical formula every month).
- After month 60: a separate **post-month-60 correction entry** is booked for
  the residual `totalItc âˆ’ Î£(months 1â€“60)`.
- **Pros:** No month gets an outsized reversal. The month-60 amount is
  predictable.
- **Cons:** Correction lands in month 61 (or the period following), which may
  cross FY boundaries. Statutory acceptance of the deferred correction is not
  universally agreed among practitioners.

## What the code does

- `computeRule43SpecLiteral` implements Option A.
- `computeRule43NonForced` implements Option B.
- `computeRule43ByMode` dispatches based on `input.month60Mode` (default:
  `'spec_literal'`).

## What the CA must decide

1. **Which mode** should the company default to? Set company pref
   `rule43Month60Mode` to `'spec_literal'` (Option A) or `'non_forced'`
   (Option B).

2. **Is the `non_forced` correction acceptable** under your interpretation of
   Rule 43(1)(c)? If yes, we will wire the correction posting into the
   ITC Reversal Journal flow. If no, leave it as a warning-only path (current
   implementation: `computeRule43NonForced` emits a `RULE_43_POST_MONTH60_CORRECTION`
   warning but does not auto-post a correction entry).

3. **Rounding direction:** the current code uses `Math.round(Tc Ã— E/F)` for
   each month. If you prefer `Math.floor` (conservative, under-reverses) or
   `Math.ceil` (aggressive, over-reverses), please confirm.

4. **Month-60 remainder sign:** in `spec_literal` mode, if
   `Î£(priorTm) > totalItc` (over-reversed in earlier months), month 60
   `month60RemainderPaise = max(0, totalItc âˆ’ priorTmSum)` becomes zero and
   the over-reversal is **not clawed back** â€” it stays as a permanent
   under-reversal. Is that acceptable, or should we emit a negative remainder
   (a credit adjustment)?

## Worked example

Capital good: `totalItc = 600000` paise, `E/F = 0.33` (33% exempt).

- `Tc = 600000 / 60 = 10000` paise
- `Tm per month = round(10000 Ã— 0.33) = 3300` paise
- `Î£(months 1â€“59) = 59 Ã— 3300 = 194700` paise
- `Î£(months 1â€“60) = 60 Ã— 3300 = 198000` paise

**Option A (spec_literal):**
- Months 1â€“59: 3300 each
- Month 60: `600000 âˆ’ 194700 = 405300` paise
- **Total: 600000** âœ“

**Option B (non_forced):**
- Months 1â€“60: 3300 each
- Month 60 cumulative: 198000
- **Post-month-60 correction: `600000 âˆ’ 198000 = 402000` paise** (huge, but deferred)
- **Total: 600000** âœ“ but with 402000 paise landing in month 61

The 402000 correction in Option B is dramatically large because `E/F = 0.33`
means most of the ITC never gets reversed through regular monthly entries â€”
it's only reversed as a month-60 lump-sum in Option A, or a month-61
correction in Option B. **Neither is "wrong" in the sense of the arithmetic
total** â€” they differ only in *when* the residual is booked.

## Recommendation

For most traders at 5%â€“10% exempt turnover, `E/F` is small and the month-60
remainder is close to `Tc`. In that range, **Option A and Option B produce
nearly identical monthly figures** and the CA decision is cosmetic.

For taxpayers with large exempt turnover (â‰¥ 30%), the difference is material
and **Option A is more defensible in a GST audit** because it avoids a
post-month-60 correction that auditors may argue is time-barred or improperly
deferred.

**Default recommendation:** keep `spec_literal` (Option A) unless your CA
specifically prefers the post-60 correction.

## Action items

- [ ] CA reviews the worked example above.
- [ ] CA confirms `rule43Month60Mode` for the company.
- [ ] CA confirms rounding direction (`Math.round` vs `Math.floor` vs `Math.ceil`).
- [ ] CA confirms treatment of over-reversed cases (current: silently ignored; alternative: emit negative remainder).
- [ ] Once confirmed, wire the preferred mode into the ITC Reversal Journal flow in the UI.

Batch 7 leaves `computeRule43NonForced` available but **does not auto-post**
corrections â€” a warning is emitted, the accountant decides.