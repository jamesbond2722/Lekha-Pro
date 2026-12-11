# Part G: ITC at Purchase Entry, Capital Goods Choice, Separate Fixed-Asset Schedule Module, Dual Depreciation & Year-End Suggested Entries

> **Statutory Honesty Notice:** All statutory rates, thresholds, section numbers, and useful-life tables recorded in this specification reflect existing code (`src/shared/gstItcRules.ts`, `src/shared/incomeTaxActMap.ts`, `src/components/tax/FixedAssetsRegisterSection.tsx`) and carry the status **"needs CA confirmation"**. Any legal context referenced from general accounting knowledge is explicitly marked **[UNVERIFIED, from AI memory]** and must be confirmed by a practicing Chartered Accountant before production statutory packs are published.

---

## 1. Executive Summary & Architectural Principles

1. **Purchase-Entry ITC Check (`G2`):** Regular eligible purchases proceed with zero modal interruption (showing only a quiet green status chip). Blocked credit (Section 17(5) CGST Act) or doubtful ITC triggers **one consolidated check dialog** at save time (`Ctrl+A`) offering `[Treat GST as expense/cost, no ITC]` (default), `[Claim ITC, an exception applies]` (with mandatory statutory exception selection and audit note), or `[Go back and change ledger]`, plus `"Remember this choice for this ledger"`.
2. **Capital Goods Choice (`G3`):** Purchasing a ledger under Fixed Assets offers a neutral side-by-side comparison between **Option A: Take ITC** (asset cost = taxable value; depreciation excludes GST per Section 16(3) CGST Act) and **Option B: Capitalise the GST** (asset cost = taxable + GST; depreciation applies to full cost). When ITC is blocked or the company is unregistered/composition, GST is capitalised automatically with a plain-English notice.
3. **Separate Read-Only Fixed Asset & Depreciation Schedule Module (`G4A`):** Reuses feature key `fixed_assets` (`electron/templates/features.json`) and reads fixed-asset ledgers exclusively through `electron/engine/fixedAssets/fixedAssetSource.ts` using `classifyBalanceSheetBucket` (`FIXED_ASSET_LINES` in `bsBucketClassifier.ts`). It maintains its own working tables (`046_fixed_assets_schedule_and_yearend.sql`) and **never modifies `ledgers`, `vouchers`, `voucher_entries`, or `ledger_fy_opening`**. Its total reconciles to `₹0.00` difference against the Balance Sheet Fixed Assets line at all times.
4. **Dual Depreciation & ITR Return Layout (`G4`):** Computes **Income-Tax depreciation** block-wise (with 180-day half-rate rule and rates fetched from the Statutory Master register) alongside **Books depreciation** (SLM or WDV pro-rata by days, rounded half-up once per asset/block), and renders an **ITR Return Schedule View** matching the filing column structure.
5. **Year-End Check & One-Click Depreciation Entry (`G4B`, `G9`):** Integrates into `YearEndClosingWizard.tsx` via `YearEndSuggestedEntriesStep.tsx` and `suggestionEngine.ts`. Compares expected depreciation against booked depreciation (`Done`, `Partly booked`, `Not booked`, `Over-booked`, `Not applicable`) and posts the balanced Journal entry through `postVoucher` in a single transaction with duplicate-post protection.

---

## 2. Purchase-Entry ITC Check (`G2`)

### 2.1 Concept & Origin
- **Concept:** *ITC eligibility classification and blocked-credit expensing on inward supplies.*
- **Origin:** `src/shared/gstItcRules.ts` (`detectItcEligibilityWarnings`) and `src/shared/gstItcPostingHelper.ts` (`buildPurchaseItcEntries`), extended with ledger-level `itc_nature` metadata.

### 2.2 Eligibility Rules & Company Status Gate
- **Company Registration Gate:** Check `company_gst_registrations.registration_type` (`electron/migrations/043_gst_applicability_and_cockpit.sql` and `electron/engine/gst/applicabilityFacts.ts`). If the company is `unregistered` or `composition`, suppress all ITC dialogs and capitalise/expense GST into the asset or expense ledger automatically.
- **Ledger ITC Nature Attribute:** Each expense/asset ledger carries `itc_nature`:
  - `eligible_inputs` | `eligible_services` | `eligible_capital_goods` | `ineligible_17_5` | `non_business` | `exempt_use` | `common_credit` | `ask_every_time`
- **All Entry Routes Unified:** Manual Purchase voucher, Duplicate/Alter, Recurring voucher, Debit Note (reverses ITC proportionately to original purchase), Scan Bill, AI Chatbot JSON import, Voice draft, Spreadsheet import, and Legacy XML import must route through `detectItcEligibilityWarnings` + `buildPurchaseItcEntries`.

### 2.3 Keyboard-First Dialog Specification
- **Keys (registered in `src/shortcuts/shortcutMap.ts`):**
  - `Enter`: Accept recommended choice (`Treat GST as expense/cost, no ITC`).
  - `Space`: Toggle `"Remember this choice for this ledger"`.
  - `Tab` / `Shift+Tab`: Move across affected lines when multiple lines have warnings.
  - `Esc`: Return focus to the offending line in `VoucherView` without saving.
- **Themes & Languages:** Uses semantic tokens (`--surface`, `--warning-soft`, `--accent`, `--fg`, `--line`) across all 5 themes (`ledger-light`, `paper`, `midnight`, `graphite`, `high-contrast`) and `t()` / `tr()` entries for English (`en`), Hindi (`hi` — *"draft, owner to review"*), and Kannada (`kn` — *"draft, owner to review"*).

---

## 3. Capital Goods Choice (`G3`)

- **Trigger:** Any purchase voucher line debiting a ledger whose `fs_line_code` resolves to `FIXED_ASSET_LINES` (`BS.A.NC.PPE`, `BS.A.NC.INT`, `BS.A.NC.CWIP`, `SCH3.BS.A.PPE`, `TR.BS.A.FIX`, `SOC.BS.A.FIX`).
- **Neutral Comparison Arithmetic (Integer Paise):**
  - Option A (Take ITC): `assetCostPaise = taxablePaise`; `itcClaimedPaise = cgstPaise + sgstPaise + igstPaise`; IT depreciation base = `taxablePaise`.
  - Option B (Capitalise GST): `assetCostPaise = taxablePaise + cgstPaise + sgstPaise + igstPaise`; `itcClaimedPaise = 0`; IT depreciation base = `assetCostPaise`; extra Year-1 tax depreciation = `Math.round((gstPaise * effectiveRateBp) / 10000)`.
- **Disposal & Rule 43 / Sec 18(6) Link:** Selling or scrapping an asset with `itc_claimed_paise > 0` triggers the existing `computeRule43` / Section 18(6) reversal check in `electron/engine/gst/itcReversalRule4243Engine.ts` (higher of remaining useful-life ITC over 60 months or GST on transaction value — *needs CA confirmation*).

---

## 4. Separate Read-Only Fixed Asset & Depreciation Schedule Module (`G4A`)

### 4.1 Hard Read-Only Boundary
- `electron/engine/fixedAssets/fixedAssetSource.ts` executes **only `SELECT` statements** against core tables (`ledgers`, `account_groups`, `ledger_fy_opening`, `vouchers`, `voucher_entries`, `financial_years`).
- All module configuration, mappings, optional sub-asset splits, saved snapshots, and run logs live exclusively in the five `046` tables:
  1. `fixed_asset_ledger_map`
  2. `fixed_asset_items`
  3. `fixed_asset_depreciation_runs`
  4. `fixed_asset_snapshots`
  5. `yearend_suggestion_runs`
- The **only** write path into core accounting books is `depreciationSuggestionProvider.ts` -> `suggestionEngine.ts` -> `postVoucher.ts`.

### 4.2 Automatic Balance Sheet Fetch & `₹0.00` Reconciliation Invariant
- Uses `classifyBalanceSheetBucket` (`electron/engine/reports/bsBucketClassifier.ts`) and `resolveGroupLineCode` (`electron/engine/statementMapping.ts`) so the exact same ledgers included in `balanceSheetReport.ts` (`assets.fixedAssetsPaise`) populate the schedule.
- **Opening Balance:** Reads `ledger_fy_opening` for the target `fyId` when present, falling back to `ledgers.opening_balance_paise` (matching `yearEndClosing.ts` and `trialBalanceReport.ts`).
- **Additions:** Every non-cancelled, non-optional debit (`ve.type = 'Dr'`) to a fixed-asset ledger within `[fy.start_date, fy.end_date]`, with `put_to_use_date` defaulting to `v.date` (overridable in `fixed_asset_items` without editing the voucher).
- **Deductions:** Every non-cancelled, non-optional credit (`ve.type = 'Cr'`) to a fixed-asset ledger within `[fy.start_date, fy.end_date]` (excluding depreciation run vouchers tracked in `fixed_asset_depreciation_runs` when credited directly to the asset ledger, which are separated into the `bookedDepreciationPaise` column so pre-depreciation closing balance reconciles cleanly).
- **Reconciliation Invariant:** `scheduleClosingBeforeCurrentRunPaise === balanceSheetFixedAssetsPaise` (`differencePaise === 0`).

### 4.3 Menu & Navigation Placement (`G4A.5`)
| Location | Label | Target |
|---|---|---|
| Gateway ▸ Accounts | **Fixed Assets & Depreciation** | `FixedAssetScheduleView` |
| Gateway ▸ Reports | **Fixed Asset Schedule (Books)** & **Depreciation Schedule (Income Tax)** | `FixedAssetScheduleView` (preset basis) |
| Tax Center (`TaxCenterView.tsx`) | **Depreciation (Income Tax)** | Embedded summary + link to `FixedAssetScheduleView` |
| Balance Sheet | **Fixed Assets** row drill-down | `FixedAssetScheduleView` |
| Year-End Closing Wizard | **2. Year-End Entries** step + Pre-Check | `YearEndSuggestedEntriesStep` |

---

## 5. Dual Depreciation Engines & Rounding Rule (`G4`, `RC-30`)

### 5.1 Proposed Depreciation Rounding Rule (for `docs/DECISIONS.md`)
- **Rule:** Compute depreciation in integer paise using half-up integer division **once per asset (Books) or once per block-tier (Income Tax)** — never per day:
  `roundHalfUpDiv(numerator, denominator) = Math.floor((numerator * 2 + denominator) / (2 * denominator))` (for non-negative values).
- **Verification on Part G Example 5:** Cost `₹1,20,000` (`12,000,000` paise), residual `5%` (`600,000` paise), depreciable base `11,400,000` paise, life `5` years, put to use `01-Oct` (`182` days inclusive through `31-Mar` in a `365`-day year):
  `11,400,000 * 182 / (5 * 365) = 2,074,800,000 / 1,825 = 1,136,876.7123...` -> **`1,136,877` paise (`₹11,368.77`)**.

### 5.2 Income-Tax Block Engine (`itDepreciationEngine.ts`)
- Reads block rates in basis points (`rateBp`) from Statutory Master (`getStatutoryValue('it.dep.block.<code_or_name>.rate_bp', fyEndDate)`) with fallback to mapped ledger `it_rate_bp`.
- **180-Day Rule:** Additions with `putToUseDate` having **180 days or more** up to `fy.end_date` (inclusive, i.e., `putToUseDate <= Oct 3` in a non-leap FY ending `Mar 31`, `daysUsed >= 180`) receive full `rateBp`. Additions with `daysUsed < 180` receive `Math.floor(rateBp / 2)`.
- **Deletions Order:**
  1. `netFullBase = openingWdvPaise + additionsFullPaise - deletionsPaise`.
  2. If `netFullBase < 0`, `excessDeletions = Math.abs(netFullBase)`, `netFullBase = 0`, and `halfBase = Math.max(0, additionsHalfPaise - excessDeletions)`.
  3. If `deletionsPaise > openingWdvPaise + additionsFullPaise + additionsHalfPaise`, flag `shortTermCapitalGainPaise` (Section 50 — *needs CA confirmation*).

### 5.3 ITR Return Schedule View (`G4.7`)
- Mirrors ITR-3 / ITR-5 / ITR-6 Schedule DPM / DOA / DEP columns in exact filing order:
  1. Block & Rate (%)
  2. Opening WDV (`Col 3`)
  3. Additions >= 180 days (`Col 4`)
  4. Deletions on Col 3 + Col 4 (`Col 5`)
  5. Net Full-Rate Base (`Col 6 = Col 3 + Col 4 - Col 5`)
  6. Additions < 180 days (`Col 7`)
  7. Deletions on Col 7 (`Col 8`)
  8. Net Half-Rate Base (`Col 9 = Col 7 - Col 8`)
  9. Full-Rate Depreciation (`Col 10`)
  10. Half-Rate Depreciation (`Col 11`)
  11. Total Depreciation Allowable (`Col 15 = Col 10 + Col 11`)
  12. Closing WDV (`Col 16 = Col 6 + Col 9 - Col 15`)

---

## 6. Year-End Check & Suggested Entries Framework (`G4B`, `G9`)

### 6.1 General Suggested-Entries Framework (`suggestionEngine.ts`)
- Contract:
  ```ts
  export interface SuggestedEntry {
    id: string;
    providerId: string;
    title: string;
    whyInPlainEnglish: string;
    sourceModule: string;
    status: 'not_needed' | 'suggested' | 'posted' | 'dismissed';
    severity: 'info' | 'warning';
    basis: 'books' | 'income_tax' | 'statutory';
    amountPaise: number;
    voucherDate: string;
    narration: string;
    referenceKey: string;
    proposedLines: Array<{ ledgerId: string; ledgerName: string; type: 'Dr' | 'Cr'; amountPaise: number }>;
    postedVoucherId?: string;
    postedVoucherNumber?: string;
    linkToScreen?: string;
  }
  ```
- **G9 Candidate Ranking (Release 1 vs Later):**
  1. **Depreciation (`G4B`) — Release 1 (Included in Phase 6B).**
  2. Provision for Income Tax (`incomeTaxComputationEngine.ts`) — Release 2.
  3. Partner Interest & Remuneration (`profitAllocation.ts`) — Release 2 (already has dedicated wizard; surface reminder in closing checklist).
  4. Round-off & Suspense Clean-up (`yearEndPreChecks.ts`) — Release 2.
  5. Outstanding / Prepaid Expenses & Accrued Interest — Release 3.
  6. Bad Debts / Provision for Doubtful Debts & GST/TDS Set-off — Release 3.
  7. Informational Compliance Checks (MSME 45-day overdue, Sec 40A(3) cash limit, unpaid statutory dues) — surfaced in "Ready to file?".

### 6.2 Depreciation Suggestion Provider (`depreciationSuggestionProvider.ts`)
- Compares `expectedPaise` (for chosen basis `books` or `income_tax`) against `alreadyBookedPaise` (from `fixed_asset_depreciation_runs` + debits to `PL.IV.DEP` ledgers in the FY):
  - `|expectedPaise - alreadyBookedPaise| <= tolerancePaise` (default `100` paise = `₹1.00`): status `'not_needed'` (`Done`).
  - `alreadyBookedPaise === 0 && expectedPaise > 0`: status `'suggested'` (`Not booked`) for `expectedPaise`.
  - `alreadyBookedPaise > 0 && alreadyBookedPaise < expectedPaise`: status `'suggested'` (`Partly booked` top-up) for `expectedPaise - alreadyBookedPaise`.
  - `alreadyBookedPaise > expectedPaise + tolerancePaise`: status `'suggested'` (`Over-booked` reversal) for `alreadyBookedPaise - expectedPaise`.
- **Duplicate-Post Lock:** Before calling `postVoucher`, checks `yearend_suggestion_runs` / `fixed_asset_depreciation_runs` for an active (`is_reversed = 0`) run matching `(fy_id, basis)`. Refuses duplicate posting with a clear plain-English error. Cancelling the posted voucher via `cancelVoucher` allows a clean re-post.

---

## 7. Statutory Master Keys for Part G (`G6`)

| Key | Description | Current Code Value | Unit | Legal Ref (Needs CA Confirmation) |
|---|---|---|---|---|
| `it.dep.block.buildings_residential.rate_bp` | Residential Buildings Block Rate | `500` (5%) | basis_points | Sec 32 (1961) / Sec 33 (2025) |
| `it.dep.block.buildings_general.rate_bp` | Office / Factory Buildings Block Rate | `1000` (10%) | basis_points | Sec 32 (1961) / Sec 33 (2025) |
| `it.dep.block.furniture.rate_bp` | Furniture & Fittings Block Rate | `1000` (10%) | basis_points | Sec 32 (1961) / Sec 33 (2025) |
| `it.dep.block.plant_machinery.rate_bp` | Plant & Machinery General Block Rate | `1500` (15%) | basis_points | Sec 32 (1961) / Sec 33 (2025) |
| `it.dep.block.motor_cars.rate_bp` | Motor Cars (Non-commercial) Block Rate | `1500` (15%) | basis_points | Sec 32 (1961) / Sec 33 (2025) |
| `it.dep.block.computers_software.rate_bp` | Computers & Computer Software Block Rate | `4000` (40%) | basis_points | Sec 32 (1961) / Sec 33 (2025) |
| `it.dep.block.intangibles.rate_bp` | Intangible Assets Block Rate | `2500` (25%) | basis_points | Sec 32 (1961) / Sec 33 (2025) |
| `it.dep.half_rate_days_threshold` | Minimum Days Put to Use for Full Rate | `180` | days | Proviso to Sec 32(1) |
| `it.dep.cash_acquisition_limit_paise` | Max Single-Day Cash Payment for Asset Cost | `1000000` (`₹10,000`) | paise | Sec 43(1) second proviso |
| `co.dep.schedule2.residual_max_bp` | Schedule II Max Residual Value Cap | `500` (5%) | basis_points | Companies Act 2013 Sch II |
| `gst.itc.capital_goods_life_months` | Rule 43 / Sec 18(6) Capital Goods Life | `60` | months | CGST Rule 43 / Sec 18(6) |

---

## 8. Owner Decisions & Recommendations (`G8`)

| Question | Recommended Default | Reversibility |
|---|---|---|
| Default action for blocked ITC (Sec 17(5)) | Expense/capitalise GST into the line ledger (`no ITC`), allow exception override with reason, and offer `"Remember for this ledger"` | Per-ledger setting + per-voucher override |
| Default for eligible capital goods | **Option A: Take ITC** (with side-by-side Option B comparison shown) | User picks Option A or B in dialog |
| Default books depreciation for non-companies | Same rate & WDV method as Income-Tax block | Editable per ledger/asset in Schedule |
| Default books depreciation for companies | Companies Act 2013 Schedule II useful life (SLM, 5% residual) | Editable per ledger/asset in Schedule |
| Year-end depreciation posting basis | User's Books Schedule if configured, else Income-Tax Schedule | Switchable in Year-End Entries step |
| Credit target for year-end depreciation entry | `Accumulated Depreciation` ledger for Companies (`PVT_LTD`, `ONE_PERSON_COMPANY`, `SECTION_8`); direct asset ledger or `Accumulated Depreciation` for Firms/Proprietors | Company setting in Schedule |
| Year-end reminder start date & tolerance | Reminder from `01-Mar`; `"Done"` tolerance = `₹1.00` (`100` paise); dated on FY end date (`31-Mar`) | Configurable in module settings |
| Depreciation rounding rule | Half-up integer paise, rounded once per asset (Books) or once per block-tier (IT) | Recorded in `docs/DECISIONS.md` |

---

## 9. 17-Layer Impact Map (`L1`–`L17`) & Completion Checks

| File | Line(s) | Layer | Role with Concept | Decision | Reason |
|---|---|---|---|---|---|
| `src/components/fixedAssets/FixedAssetScheduleView.tsx` | 1–215 | L1 | Schedule & ITR Return Schedule UI | CHANGE (NEW) | Primary screen for read-only schedule & return view |
| `src/components/fixedAssets/AssetLedgerMappingModal.tsx` | 1–180 | L1 | Keyboard-first ledger mapping modal | CHANGE (NEW) | Maps fixed-asset ledgers to IT blocks & books classes |
| `src/components/modals/YearEndSuggestedEntriesStep.tsx` | 1–155 | L1 | Year-end suggested entries step | CHANGE (NEW) | Displays Dr/Cr preview & one-click `[Post this entry]` |
| `src/components/modals/YearEndClosingWizard.tsx` | 1–185 | L1 | Year-end closing wizard shell | CHANGE | Integrates Step 2 (`YearEndSuggestedEntriesStep`) under 300 lines |
| `src/components/tax/TaxCenterView.tsx` | 210–255 | L1 | Tax Center tabs | VERIFY | Links to Fixed Assets & Depreciation schedule |
| `src/shared/incomeTaxActMap.ts` | 1–55 | L2 | Dual 1961 / 2025 section labels (`Sec 32` / `Sec 33`) | KEEP | Reused directly by schedule & ITR view |
| `src/shortcuts/shortcutMap.ts` | 1–95 | L3 | Central shortcut registry | VERIFY | Register schedule & mapping modal keys |
| `electron/preload.cjs` & `electron/db/queries/taxDomainRouter.ts` | 1–120 | L4 | IPC query bridge for schedule & year-end suggestions | VERIFY | Exposes `fixedAssets:*` & `fy:suggestions` handlers |
| `electron/engine/fixedAssets/fixedAssetSource.ts` | 1–225 | L5 | Read-only Balance Sheet auto-fetch engine | CHANGE (NEW) | Single read-only boundary (`FIXED_ASSET_LINES`) |
| `electron/engine/fixedAssets/itDepreciationEngine.ts` | 1–175 | L5 | Block-wise Income-Tax depreciation engine | CHANGE (NEW) | 180-day rule + Statutory Master lookup |
| `electron/engine/fixedAssets/booksDepreciationEngine.ts` | 1–135 | L5 | Asset/class SLM & WDV pro-rata daily engine | CHANGE (NEW) | Single half-up integer paise rounding |
| `electron/engine/yearEnd/suggestionEngine.ts` | 1–165 | L5 | General year-end suggested-entries engine | CHANGE (NEW) | Atomic `postVoucher` execution & dismissal audit |
| `electron/engine/yearEnd/depreciationSuggestionProvider.ts` | 1–245 | L5 | Depreciation year-end check & entry builder | CHANGE (NEW) | Detects Done/Partly/Not/Over-booked & prevents double post |
| `electron/engine/reports/bsBucketClassifier.ts` | 43–52 | L5 | `FIXED_ASSET_LINES` & `classifyBalanceSheetBucket` | KEEP | Single source of truth for Balance Sheet fixed assets |
| `electron/engine/postVoucher.ts` | 18–260 | L5 | Single voucher posting transaction gateway | KEEP | Used by `suggestionEngine.ts` for all year-end postings |
| `electron/migrations/046_fixed_assets_schedule_and_yearend.sql` | 1–85 | L6 | Separate module working tables | CHANGE (NEW) | Additive SQLite tables (`INTEGER` / `TEXT` only) |
| `electron/templates/features.json` | 192–200 | L6 | `fixed_assets` feature manifest | KEEP | Reuses existing `fixed_assets` feature key |
| `electron/engine/reports/balanceSheetReport.ts` | 160–215 | L7 | Balance Sheet Fixed Assets total | KEEP | Reconciled to `₹0.00` delta by `fixedAssetSource.ts` |
| `src/utils/xlsxWriter.ts` & `registerExportBuilders.ts` | 1–196 | L8 | Excel/CSV export of Schedule & ITR Return layout | VERIFY | Uses typed columns (`money`, `date`, `text`) |
| `electron/engine/printDefaultsEngine.ts` | 1–95 | L9 | Print template defaults for schedules | VERIFY | Prints Books & ITR Depreciation Schedules |
| `electron/engine/tallyImportEngine.ts` | 1–290 | L10 | Legacy opening balance & voucher import | KEEP | Imported fixed-asset ledgers auto-appear in schedule |
| `electron/engine/audit/withAudit.ts` | 1–85 | L11 | Tamper-evident hash-chained edit log | KEEP | Preserves `editLog:verifyChain` on run/dismiss/post |
| `electron/engine/searchIndex.ts` | 1–135 | L12 | FTS5 global search & Go-To | VERIFY | Indexes Fixed Assets & Depreciation screen |
| `src/i18n/LanguageContext.tsx` | 1–105 | L13 | `en`, `hi`, `kn` translations | VERIFY | All new UI strings wrapped in `t()`/`tr()` |
| `src/theme/themes.css` | 1–75 | L14 | 5 semantic themes | KEEP | All new views use semantic tokens only |
| `electron/engine/plugin/pluginValidator.ts` | 1–280 | L15 | Add-on manifest compatibility | KEEP | Aligns with `fixed_assets` module boundary |
| `tests/phase6bFixedAssetsAndYearEnd.test.ts` | 1–215 | L16 | Vitest integer-paise & boundary test suite | CHANGE (NEW) | Covers Part G `G7` examples 4–12 |
| `docs/10_ITC_CapitalGoods_FixedAssets_Depreciation.md` | 1–245 | L17 | Part G design & statutory specification | CHANGE (NEW) | Complete architecture & Impact Map |

**Count:** 27 files across all 17 layers (`L1`–`L17`); every layer accounted for.

### Completion Check Commands
```bash
# 1. Verify fixedAssetSource never writes to core book tables
grep -rnE "INSERT INTO (ledgers|vouchers|voucher_entries|ledger_fy_opening)|UPDATE (ledgers|vouchers|voucher_entries|ledger_fy_opening)|DELETE FROM (ledgers|vouchers|voucher_entries|ledger_fy_opening)" electron/engine/fixedAssets/
# Expected: 0 matches

# 2. Verify all Phase 6B files are strictly under 300 lines
wc -l electron/migrations/046_fixed_assets_schedule_and_yearend.sql electron/engine/fixedAssets/*.ts electron/engine/yearEnd/*.ts src/components/fixedAssets/*.tsx src/components/modals/YearEndSuggestedEntriesStep.tsx src/components/modals/YearEndClosingWizard.tsx tests/phase6bFixedAssetsAndYearEnd.test.ts
# Expected: every file < 300 lines

# 3. Verify zero REAL/FLOAT/DOUBLE columns in migration 046
grep -inE "(REAL|FLOAT|DOUBLE)" electron/migrations/046_fixed_assets_schedule_and_yearend.sql
# Expected: 0 matches

# 4. Run Phase 6B targeted Vitest suite and TypeScript check
npx vitest run tests/phase6bFixedAssetsAndYearEnd.test.ts && npm run typecheck
```
