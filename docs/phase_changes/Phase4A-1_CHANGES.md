# LekhaPro Phase 4A-1 Changes — e-Invoice Rules Table & Applicability Advisor

## What changed (plain English)
1. Verified official Indian GST e-Invoicing rules (Notification 13/2020-CT, 10/2023-CT ₹5 Cr threshold, 61/2020-CT & 23/2021-CT exemptions, 30-day reporting cap for AATO >= ₹10 Cr, and Form GST INV-01 v1.1 schema) and documented them with sources and dates in `docs/EINVOICE_RULES.md` alongside a canonical v1.1 reference sample at `docs/samples/einvoice_inv01_v1_1_sample.json`.
2. Added Migration `050_einvoice_rules_and_exemptions.sql` (`PRAGMA user_version = 50`) adding `exempt_category` to `company_gst_registrations` and seeding dated e-Invoice thresholds/windows in `gst_thresholds`.
3. Updated `saveGstThreshold` to record an `audit_log` row on every rule edit, and built `EinvoiceRulesSection.tsx` + updated `GstSetupWizardModal.tsx` and `SettingsTaxGstPanel.tsx` so rules, exempt classes, and overrides can be viewed and edited in GST Setup.
4. Built `electron/engine/gst/einvoiceApplicabilityAdvisor.ts` returning `REQUIRED`, `NOT_REQUIRED` (with reason & rule ref), `OPTIONAL`, or `BLOCKED` (with actionable `missingItems`) across B2B, B2C, EXPWP, EXPWOP, SEZWP, SEZWOP, Deemed Exports, Composition, Exempt entity categories, Credit/Debit Notes, RCM, Cancelled vouchers, turnover thresholds, and user overrides.
5. Added `tests/phase4a1EinvoiceAdvisor.test.ts` testing migration 050, rule edits + audit logging, and every advisor scenario.

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| Verified rules documented in `docs/EINVOICE_RULES.md` with links & dates | DONE | `docs/EINVOICE_RULES.md` + `docs/samples/einvoice_inv01_v1_1_sample.json` |
| Editable dated rules table in SQLite + audit log on edit + migration 050 | DONE (code) | `050_einvoice_rules_and_exemptions.sql`, `applicabilityFacts.ts`, `EinvoiceRulesSection.tsx` |
| Applicability Advisor covers all 15+ cases (`REQUIRED`, `NOT_REQUIRED`, `OPTIONAL`, `BLOCKED`) | DONE (code) | `electron/engine/gst/einvoiceApplicabilityAdvisor.ts` |
| All files under 300 lines, semantic theme tokens only, zero new libraries | DONE | Verified line counts (all <= 275 lines) and zero raw palette/hex colours |
| Typecheck & Vitest execution | NOT RUN IN SANDBOX | Python-only sandbox has no Node/Vitest; run commands below on PC |

## Files touched and why
- `docs/EINVOICE_RULES.md` (new): verified CBIC/GSTN e-invoice rules, exemptions, reporting limits, and Form GST INV-01 v1.1 schema rules.
- `docs/samples/einvoice_inv01_v1_1_sample.json` (new): canonical Form GST INV-01 v1.1 reference JSON sample for phases 4B-1, 4B-2, and 5A.
- `electron/migrations/050_einvoice_rules_and_exemptions.sql` (new): schema upgrade (`user_version = 50`) for `exempt_category` and e-invoice rule seeds.
- `src/shared/gstApplicability.ts` (updated): adds `EinvoiceExemptCategory` and reporting/cancellation window threshold keys.
- `electron/engine/gst/applicabilityFacts.ts` (updated): wraps `saveGstThreshold` in `withAudit` and loads `exempt_category`.
- `electron/engine/gst/einvoiceApplicabilityAdvisor.ts` (new): pure + DB-backed applicability advisor engine.
- `electron/db/queries/gstDomainRouter.ts` & `src/services/gstService.ts` (updated): exposes `gst:adviseEinvoice` and saves `exempt_category` + `e_invoice_override`.
- `src/components/gst/EinvoiceRulesSection.tsx` (new), `GstSetupWizardModal.tsx` (updated), `SettingsTaxGstPanel.tsx` (updated): GST Setup UI to view/edit e-invoice rules, exempt class, and override.
- `tests/phase4a1EinvoiceAdvisor.test.ts` (new): full unit & migration test suite.

## Click steps on your PC
1. Extract `LekhaPro_Phase4A-1_changes.zip` into your LekhaPro project root.
2. Open **Settings → Tax & GST** (or **GST Returns → Setup Wizard**): verify the **e-Invoice Statutory Rules Table (Form GST INV-01 v1.1)** displays the seeded rules (`EINVOICE_TURNOVER_PAISE` ₹5,00,00,000, `EINVOICE_REPORTING_WINDOW_DAYS` 30 days, etc.).
3. Click **Edit** on a rule, save a change, and open **Audit / Edit Log** to verify an `ALTER` row was recorded for `gst_threshold`.

## Command outputs
- Not executed in this environment (Python-only sandbox without Node/Vitest). Run on your PC:
  ```powershell
  npm run typecheck
  npx vitest run --reporter=dot tests/phase4a1EinvoiceAdvisor.test.ts
  ```

## NOT DONE and Carry-over
- **Carry-over to Phase 4A-2:** Add 6-digit PIN code (and any remaining schema-required address fields) to Company Settings and Party Masters with migration `051`, backup/restore, CSV/XML import, and the "Fix missing details" list.

## Remove these
- None.

## UNVERIFIED rules
- Whether the 30-day IRP reporting cut-off (effective 1 April 2025 for AATO >= ₹10 Crore per GSTN Advisory dated 05-Nov-2024) has been extended to taxpayers with AATO between ₹5 Crore and ₹10 Crore is marked `UNVERIFIED` in `docs/EINVOICE_RULES.md` and made configurable via `EINVOICE_REPORTING_WINDOW_TURNOVER_PAISE` in `gst_thresholds`.

## Files the NEXT session (Phase 4A-2) will need from this one
- `docs/EINVOICE_RULES.md` (lists PIN and address field rules required by Form GST INV-01 v1.1)
- `docs/samples/einvoice_inv01_v1_1_sample.json`
- `electron/migrations/050_einvoice_rules_and_exemptions.sql` (confirms migration `050` is taken; 4A-2 will use `051`)
- `electron/engine/gst/einvoiceApplicabilityAdvisor.ts` (`evaluateEinvoiceApplicability`, `adviseEinvoiceForCompany`)
- `CHANGES.md` (this file)

## Suggested one-line commit message
```bash
git commit -m "feat(4a-1): add e-invoice dated rules table, EINVOICE_RULES.md, and applicability advisor"
```
