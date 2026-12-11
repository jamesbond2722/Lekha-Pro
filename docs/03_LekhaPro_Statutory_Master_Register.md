# LekhaPro — Statutory Master Register (Website Team & CA Reference)

> **Purpose:** Master linkage register for the owner's website publishing team and Chartered Accountant.
> Every key listed below can be updated in a single signed `.lekhapack` JSON file downloaded from the LekhaPro website and uploaded into **Gateway -> Statutory Updates**.
>
> **Statutory Honesty Notice:** All current values below record **exactly what the LekhaPro codebase currently contains** (with verified `file:line` citations). Every legal rate, limit, section citation, and due date is marked **"needs CA confirmation"** and must be verified by a qualified Chartered Accountant before publishing an official `.lekhapack` update.

---

## 1. Goods and Services Tax (GST) Core Rules (`domain: "GST"`)

| Key | Plain-English Name | Current Code Value & Location | Unit | Legal Source | Screens / Reports Fed | Typical Change Frequency |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `gst.rate.slabs_percent` | Standard GST Rate Slabs | `[0, 0.25, 3, 5, 12, 18, 28, 40]` (`src/shared/gstSlabs.ts:14`) — **HARD-CODED, must move to the register** | JSON array (`%`) | CGST/IGST Rate Notifications *(needs CA confirmation)* | Item Master, Voucher Grid, Charges, Scan/Chatbot Review, GST Returns | GST Council meetings |
| `gst.rule86b.monthly_taxable_paise` | Rule 86B Monthly Taxable Threshold (1% Cash Pay Rule) | `500000000` (`₹50,00,000` / ₹50 Lakh) (`src/shared/gstApplicability.ts:72`) — **HARD-CODED, must move to the register** | `paise` | Rule 86B, CGST Rules *(needs CA confirmation)* | GSTR-3B Set-Off Engine (`gstSetOffRule86B.ts`), GST Returns | Annual / Notifications |
| `gst.b2cl.interstate_limit_paise` | B2C Large Inter-State Invoice Limit | `25000000` (`₹2,50,000` / ₹2.5 Lakh) (`src/shared/gstApplicability.ts:75`) — **HARD-CODED, must move to the register** | `paise` | GSTR-1 Table 5 Rules *(needs CA confirmation)* | GSTR-1 Engine (`gstr1Engine.ts`), GST JSON Export | Notifications |
| `gst.hsn.six_digit_turnover_paise` | 6-Digit HSN Mandatory Turnover Limit | `5000000000` (`₹5,00,00,000` / ₹5 Crore) (`src/shared/gstApplicability.ts:73`) — **HARD-CODED, must move to the register** | `paise` | Notification 78/2020-CT *(needs CA confirmation)* | GSTR-1 Table 12, e-Invoice Engine, Ready-to-File Check | Notifications |

---

## 2. e-Invoice & e-Way Bill Thresholds (`domain: "EINVOICE_EWAY"`)

| Key | Plain-English Name | Current Code Value & Location | Unit | Legal Source | Screens / Reports Fed | Typical Change Frequency |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `gst.einvoice.turnover_limit_paise` | e-Invoice (IRN) Aggregate Turnover Limit | `5000000000` (`₹5,00,00,000` / ₹5 Crore) (`src/shared/gstApplicability.ts:69`) — **HARD-CODED, must move to the register** | `paise` | Rule 48(4), CGST Rules *(needs CA confirmation)* | Voucher Dispatch, e-Invoice JSON Export (`ewayAndEinvoiceEngine.ts`), GST Cockpit | Notifications |
| `gst.eway.interstate_limit_paise` | Inter-State e-Way Bill Consignment Limit | `5000000` (`₹50,000`) (`src/shared/gstApplicability.ts:70`) — **HARD-CODED, must move to the register** | `paise` | Rule 138(1), CGST Rules *(needs CA confirmation)* | Sales Voucher, e-Way Bill JSON Export (`ewayAndEinvoiceEngine.ts`) | Notifications |
| `gst.eway.intrastate_limit_paise` | Intra-State e-Way Bill Consignment Limit | `10000000` (`₹1,00,000`) (`src/shared/gstApplicability.ts:71`) — **HARD-CODED, must move to the register** | `paise` | State SGST Rule 138 *(needs CA confirmation)* | Sales Voucher, e-Way Bill JSON Export | State Notifications |

---

## 3. Input Tax Credit (ITC) & Reversal Rules (`domain: "ITC"`)

| Key | Plain-English Name | Current Code Value & Location | Unit | Legal Source | Screens / Reports Fed | Typical Change Frequency |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `gst.itc.rule37_unpaid_days` | Supplier Payment Time Limit (Rule 37) | `180` days (`src/shared/gstApplicability.ts:74`) — **HARD-CODED, must move to the register** | `days` | Sec 16(2) Proviso & Rule 37 *(needs CA confirmation)* | ITC Reversal Engine (`itcReversalRule3737AEngine.ts`), Ready-to-File | Finance Act |
| `gst.itc.capital_goods_life_months` | Capital Goods Useful Life for Rule 43 | `60` months (5 years) (`electron/engine/gst/itcReversalRule4243Engine.ts`) — **HARD-CODED, must move to the register** | `months` | Rule 43(1)(c), CGST Rules *(needs CA confirmation)* | Capital Goods Choice Dialog, Fixed Asset ITC Tracker | Rarely |
| `gst.itc.blocked_categories_json` | Blocked Credit Categories & Exceptions | `17_5_FA_CSR`, `16_2_A_UNREGISTERED`, `17_5_E_COMPOSITION`, `17_5_G_PERSONAL`, `17_5_H_FREE_SAMPLES`, `17_5_A_MOTOR_VEHICLE` (`<=13` seats), `17_5_AB_FOB_HCL` (`src/shared/gstItcRules.ts:27-140`) — **HARD-CODED, must move to the register** | `json` | Sec 17(5) CGST Act *(needs CA confirmation)* | Purchase Entry ITC Check Dialog, Ledger ITC Nature, Blocked ITC Register, GSTR-3B Table 4(D) | Annual Finance Act |

---

## 4. TDS & TCS Sections (`domain: "TDS_TCS"`)

| Key | Plain-English Name | Current Code Value & Location | Unit | Legal Source | Screens / Reports Fed | Typical Change Frequency |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `tds.section.194C` | TDS on Contractors (`194C` / `393(1)`) | Co `200` bp (2%), Ind `100` bp (1%), No-PAN `2000` bp (20%), Single `₹30,000`, Annual `₹1,00,000` (`src/shared/tdsTcsCatalogData.ts:28-36`) — **HARD-CODED, must move to the register** | `json` (`bp` / `paise`) | Sec 194C (1961 Act) / Sec 393(1) (2025 Act) *(needs CA confirmation)* | Voucher TDS Guard, TDS Register, Form 26Q, Challan 281 | Annual Union Budget |
| `tds.section.194J_PROF` | TDS on Professional Fees (`194J(b)`) | Rate `1000` bp (10%), No-PAN `2000` bp (20%), Annual `₹50,000` from `2025-04-01` (`₹30,000` prior) (`src/shared/tdsTcsCatalogData.ts:51-61`) — **HARD-CODED, must move to the register** | `json` (`bp` / `paise`) | Sec 194J(b) / Sec 393(1) *(needs CA confirmation)* | Voucher TDS Guard, TDS Register, Form 26Q | Annual Union Budget |
| `tds.section.194I` | TDS on Rent Land/Building (`194-I(b)`) | Rate `1000` bp (10%), No-PAN `2000` bp (20%), Annual `₹6,00,000` from `2025-04-01` (`₹2,40,000` prior) (`src/shared/tdsTcsCatalogData.ts:74-83`) — **HARD-CODED, must move to the register** | `json` (`bp` / `paise`) | Sec 194-I(b) / Sec 393(1) *(needs CA confirmation)* | Voucher TDS Guard, TDS Register, Form 26Q | Annual Union Budget |
| `tds.section.194H` | TDS on Commission/Brokerage (`194H`) | Rate `200` bp (2%), Annual `₹20,000` from `2025-04-01` (`₹15,000` prior) (`src/shared/tdsTcsCatalogData.ts:63-72`) — **HARD-CODED, must move to the register** | `json` (`bp` / `paise`) | Sec 194H / Sec 393(1) *(needs CA confirmation)* | Voucher TDS Guard, Form 26Q | Annual Union Budget |
| `tds.section.194Q` | TDS on Purchase of Goods (`194Q`) | Rate `10` bp (0.1%), No-PAN `500` bp (5%), Annual `₹50,00,000` (`deductOnExcess: true`, turnover `> ₹10 Cr`) (`src/shared/tdsTcsCatalogData.ts:106-115`) — **HARD-CODED, must move to the register** | `json` (`bp` / `paise`) | Sec 194Q / Sec 393(1) *(needs CA confirmation)* | Purchase Voucher TDS Guard, Form 26Q | Annual Union Budget |

---

## 5. Income Tax Slabs, Rebate & Cess (`domain: "INCOME_TAX"`)

| Key | Plain-English Name | Current Code Value & Location | Unit | Legal Source | Screens / Reports Fed | Typical Change Frequency |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `tax.it.prop_new_2025_slabs` | Individual/Proprietor New Regime Slabs (FY 2025-26+) | `0-4L: 0%`, `4-8L: 5%`, `8-12L: 10%`, `12-16L: 15%`, `16-20L: 20%`, `20-24L: 25%`, `>24L: 30%`; Sec 87A limit `₹12,00,000`, max rebate `₹60,000`, cess `400` bp (4%) (`electron/migrations/031_income_tax_slabs_rules.sql:34-44`) — **Move to register** | `json` | Finance Act 2025 / IT Act *(needs CA confirmation)* | Tax Center Computation, Advance Tax Estimator | Annual Union Budget |
| `tax.it.partnership_flat_bp` | Partnership Firm / LLP Flat Tax Rate | `3000` bp (30%) + `400` bp (4%) cess (`electron/migrations/031_income_tax_slabs_rules.sql:58-68`) — **Move to register** | `basis_points` | IT Act First Schedule *(needs CA confirmation)* | Tax Center Computation, Partners' Tax Summary | Annual Union Budget |
| `tax.it.company_115baa_bp` | Domestic Company Concessional Rate (Sec 115BAA) | `2200` bp (22%) (`2500` bp standard) + `400` bp (4%) cess (`electron/migrations/031_income_tax_slabs_rules.sql:70-92`) — **Move to register** | `basis_points` | Sec 115BAA, Income-tax Act *(needs CA confirmation)* | Tax Center Computation, Provision for Tax Suggestion | Annual Union Budget |

---

## 6. Fixed Assets & Depreciation (`domain: "DEPRECIATION"`)

| Key | Plain-English Name | Current Code Value & Location | Unit | Legal Source | Screens / Reports Fed | Typical Change Frequency |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `tax.dep.block.computers_software_bp` | IT Block: Computers & Software | `4000` bp (40%) (`src/components/tax/FixedAssetsRegisterSection.tsx:19`) — **HARD-CODED, must move to the register** | `basis_points` | Rule 5 & Appendix I, IT Rules (`Sec 32` / `Sec 33`) *(needs CA confirmation)* | Fixed Asset Schedule, IT Return Schedule View, Tax Computation | Finance Act / Rules |
| `tax.dep.block.plant_machinery_bp` | IT Block: Plant & Machinery (General) | `1500` bp (15%) (`src/components/tax/FixedAssetsRegisterSection.tsx:20`) — **HARD-CODED, must move to the register** | `basis_points` | Appendix I, IT Rules *(needs CA confirmation)* | Fixed Asset Schedule, IT Return Schedule View, Tax Computation | Finance Act / Rules |
| `tax.dep.block.furniture_fixtures_bp` | IT Block: Furniture & Fittings | `1000` bp (10%) (`src/components/tax/FixedAssetsRegisterSection.tsx:21`) — **HARD-CODED, must move to the register** | `basis_points` | Appendix I, IT Rules *(needs CA confirmation)* | Fixed Asset Schedule, IT Return Schedule View | Finance Act / Rules |
| `tax.dep.block.buildings_office_bp` | IT Block: Non-Residential Buildings | `1000` bp (10%) (`src/components/tax/FixedAssetsRegisterSection.tsx:22`) — **HARD-CODED, must move to the register** | `basis_points` | Appendix I, IT Rules *(needs CA confirmation)* | Fixed Asset Schedule, IT Return Schedule View | Finance Act / Rules |
| `tax.dep.block.intangibles_bp` | IT Block: Intangible Assets | `2500` bp (25%) (`src/components/tax/FixedAssetsRegisterSection.tsx:23`) — **HARD-CODED, must move to the register** | `basis_points` | Appendix I, IT Rules *(needs CA confirmation)* | Fixed Asset Schedule, IT Return Schedule View | Finance Act / Rules |
| `tax.dep.half_year_put_to_use_days` | 180-Day Put-to-Use Threshold | `180` days (`electron/engine/tax/incomeTaxComputationEngine.ts:84,94`) — **HARD-CODED, must move to the register** | `days` | Sec 32(1) Second Proviso *(needs CA confirmation)* | Fixed Asset Schedule, IT Depreciation Engine | Rarely |
| `books.dep.schedule2_lives_json` | Companies Act Schedule II Useful Lives & Residual Cap | Residual value cap `500` bp (5%); indicative lives: Computers `3` yrs, Servers `6` yrs, Furniture `10` yrs, Vehicles `8` yrs, Plant `15` yrs, Buildings `30` yrs `[UNVERIFIED, from AI memory]` — **NEW REGISTER ENTRY** | `json` | Schedule II, Companies Act 2013 *(needs CA confirmation)* | Books Depreciation Engine, Schedule III Balance Sheet Note | MCA Notifications |

---

## 7. Statutory Due Dates (`domain: "DUE_DATES"`)

| Key | Plain-English Name | Current Code Value & Location | Unit | Legal Source | Screens / Reports Fed | Typical Change Frequency |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `due.tds.challan281_day` | Monthly TDS/TCS Deposit Day | `7`th of following month (`electron/engine/tax/complianceEngine.ts:50`) — **HARD-CODED, must move to the register** | `integer` (day) | Rule 30, IT Rules *(needs CA confirmation)* | Compliance Calendar, Home Needs Attention | Notifications / Extensions |
| `due.gst.gstr1_monthly_day` | Monthly GSTR-1 Filing Day | `11`th of following month (`electron/engine/tax/complianceEngine.ts:51`) — **HARD-CODED, must move to the register** | `integer` (day) | Sec 37, CGST Act *(needs CA confirmation)* | Compliance Calendar, Ready-to-File | Notifications / Extensions |
| `due.gst.gstr3b_monthly_day` | Monthly GSTR-3B Filing Day | `20`th of following month (`electron/engine/tax/complianceEngine.ts:52`) — **HARD-CODED, must move to the register** | `integer` (day) | Sec 39, CGST Act *(needs CA confirmation)* | Compliance Calendar, Ready-to-File | Notifications / Extensions |
| `due.tax.advance_tax_schedule_json` | Quarterly Advance Tax Dates & Cumulative % | `Q1: 06-15 (15%)`, `Q2: 09-15 (45%)`, `Q3: 12-15 (75%)`, `Q4: 03-15 (100%)` (`electron/engine/tax/complianceEngine.ts:57-63`) — **HARD-CODED, must move to the register** | `json` | Sec 211 (1961 Act) / Sec 403-405 (2025 Act) *(needs CA confirmation)* | Advance Tax Estimator, Compliance Calendar | Rarely |

---

## 8. Cash Limits, MSME & Software Settings (`domain: "MCA_OTHER"` & `"APP_CONFIG"`)

| Key | Plain-English Name | Current Code Value & Location | Unit | Legal Source | Screens / Reports Fed | Typical Change Frequency |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `law.cash.expense_limit_40a3_paise` | Disallowance Limit for Cash Expense Payment | `1000000` (`₹10,000` standard; `₹35,000` transporter) `[UNVERIFIED, from AI memory]` (`cashControlEngine.ts:120` has `20000000` cash-in-hand alert) — **Move to register** | `paise` | Sec 40A(3), Income-tax Act *(needs CA confirmation)* | Voucher Control Checks, Fixed Asset Cost Cap, Rule Data Scan | Finance Act |
| `law.msme.payment_due_days` | MSME Supplier Payment Statutory Window | `45` days (with written agreement; `15` days without) `[UNVERIFIED, from AI memory]` — **NEW REGISTER ENTRY** | `days` | Sec 15 MSMED Act & Sec 43B(h) IT Act *(needs CA confirmation)* | Year-End Information Checks (`G9`), Bills Outstanding | Rarely |
| `app.guidance.daily_tips_bundle_json` | Remote Daily Feature Tips & What's New | `[]` (`0` remote tips bundled) — **NEW REGISTER ENTRY** | `json` | LekhaPro Product Updates | Daily Feature Spotlight (`F2`), Help Center What's New (`F3`) | Every Pack Release |

---

## 9. Sample `.lekhapack` Delta Entry (For Website Publishing Pipeline)

```json
{
  "header": {
    "packId": "lekhapro-stat-2026-04-01",
    "schemaVersion": "1.0",
    "packVersion": "2026.04.1",
    "publisher": "LekhaPro Statutory Desk",
    "releaseDate": "2026-04-01",
    "appliesFrom": "2026-04-01",
    "minAppVersion": "1.0.0",
    "releaseNotes": {
      "en": "FY 2026-27 baseline statutory rules, Income-Tax Act 2025 dual section mappings, and depreciation block rates.",
      "hi": "वित्तीय वर्ष 2026-27 के वैधानिक नियम और मूल्यह्रास दरें (draft, owner to review)।",
      "kn": "2026-27 ಹಣಕಾಸು ವರ್ಷದ ಶಾಸನಬದ್ಧ ನಿಯಮಗಳು ಮತ್ತು ಸವಕಳಿ ದರಗಳು (draft, owner to review)."
    }
  },
  "entries": [
    {
      "key": "tax.dep.block.plant_machinery_bp",
      "domain": "DEPRECIATION",
      "label": "Income-Tax Depreciation Block: Plant & Machinery",
      "valueType": "basis_points",
      "valueRaw": "1500",
      "unit": "basis_points",
      "legalReference": "Rule 5 & Appendix I, Income-tax Rules (Sec 32 / Sec 33 — needs CA confirmation)",
      "effectiveFrom": "2026-04-01",
      "effectiveTo": null,
      "sourceNote": "Baseline seed value; confirm with CA",
      "linkedTargets": [
        "Fixed Asset Schedule",
        "Income Tax Computation",
        "ITR Return Schedule View",
        "Year-End Closing"
      ]
    }
  ],
  "sha256Digest": "<64-char-hex-sha256-of-canonical-header-and-entries>",
  "signatureBase64": "<base64-ed25519-signature>"
}
```
