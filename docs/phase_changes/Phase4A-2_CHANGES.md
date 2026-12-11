# LekhaPro Phase 4A-2 Changes — PIN Code, City & Missing Details Audit

## What changed (plain English)
1. Added Migration `051_pin_code_and_city_fields.sql` (`PRAGMA user_version = 51`) adding `city` and `pincode` columns to both `settings` (company) and `ledgers` (parties) without altering existing rows.
2. Created `src/shared/pinCodeValidator.ts` validating strictly 6-digit Indian PIN codes (`110001–999998`, or `999999` for exports under State `96`), matching PIN prefixes to Indian state codes, verifying GSTIN state-code prefixes, and scanning Company + Party masters for missing e-Invoice fields without ever guessing or auto-filling values.
3. Added **City / Location (`Loc`)** and **6-Digit PIN Code (`Pin`)** fields with validation to `CompanyForm.tsx`, `CreateLedgerForm.tsx`, `LedgerExtendedFields.tsx`, and `useLedgerFormState.ts`, and wired full SQLite persistence across `companyQueries.ts`, `ledgerQueries.ts`, `dbMasterSync.ts`, and `storageMasterMapper.ts` (preserving values across `.lekhabak` backup & restore).
4. Updated Tally XML and CSV/Excel party import (`tallyXmlParser.ts`, `tallyImportHelpers.ts`, `spreadsheetTemplates.ts`, `spreadsheetImportParser.ts`) to import `city` and `pincode` when present while remaining backward-compatible when omitted.
5. Built `EinvoiceMissingDetailsCard.tsx` inside **Settings → Tax & GST**, listing every Company/Party record missing required e-Invoice fields with an **Open** button that opens the exact Company Profile modal or Party Ledger editor.

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| Migration 051 adds `city` & `pincode` to `settings` and `ledgers` without data loss | DONE (code) | `electron/migrations/051_pin_code_and_city_fields.sql` |
| 6-digit PIN validation + State/GSTIN prefix check + Export `999999` rule | DONE (code) | `src/shared/pinCodeValidator.ts` |
| Company & Party forms + SQLite queries + Backup & Restore | DONE (code) | `CompanyForm.tsx`, `LedgerExtendedFields.tsx`, `companyQueries.ts`, `ledgerQueries.ts` |
| CSV/Excel & Tally XML import with and without new columns | DONE (code) | `tallyXmlParser.ts`, `tallyImportHelpers.ts`, `spreadsheetImportParser.ts` |
| "Fix missing details" list with direct Open button; zero auto-fill/guessing | DONE (code) | `src/components/gst/EinvoiceMissingDetailsCard.tsx` |
| All files under 300 lines, semantic theme tokens only, zero new libraries | DONE | Verified line counts (all <= 298 lines) and 0 hard-coded colours |
| Typecheck & Vitest execution | NOT RUN IN SANDBOX | Python-only sandbox has no Node/Vitest; run commands below on PC |

## Files touched and why
- `electron/migrations/051_pin_code_and_city_fields.sql` (new): schema upgrade (`user_version = 51`) for `city` and `pincode`.
- `src/shared/pinCodeValidator.ts` (new): 6-digit PIN & state/GSTIN validator + missing-details scanner.
- `src/types/companyAndLedgerTypes.ts` (new) & `src/types/index.ts` (split/updated): keeps type definitions under 300 lines with `city` and `pinCode`.
- `electron/db/types.ts`, `companyQueries.ts`, `ledgerQueries.ts`: persists `city` and `pincode` in SQLite.
- `src/context/dbMasterSync.ts` (new), `src/context/dbSync.ts` (split/updated), `src/services/storageMasterMapper.ts`: syncs `city` and `pinCode` between UI state and SQLite.
- `src/components/modals/CompanyForm.tsx`, `CreateLedgerForm.tsx`, `LedgerExtendedFields.tsx`, `useLedgerFormState.ts`: UI inputs and validation for City & 6-digit PIN.
- `src/shared/tallyImportTypes.ts`, `src/services/tallyXmlParser.ts`, `electron/engine/tallyImportHelpers.ts`, `src/services/spreadsheetTemplates.ts`, `src/services/spreadsheetImportParser.ts`: Tally XML and CSV/Excel import support.
- `src/components/gst/EinvoiceMissingDetailsCard.tsx` (new) & `src/components/settings/SettingsTaxGstPanel.tsx` (updated): "Fix missing details" audit list.
- `tests/phase4a2PinAndMissingDetails.test.ts` (new): unit, migration, backup/restore, and import tests.

## Click steps on your PC
1. Extract `LekhaPro_Phase4A-2_changes.zip` into your LekhaPro project root.
2. Open **Settings → Tax & GST** and inspect **e-Invoice Master Readiness — Fix Missing Details**.
3. Click **Open** on the Company row (or any incomplete Party row) → expand **More Details** if needed → enter **City / Location** and **6-Digit PIN Code** → save and confirm the row disappears from the incomplete list.
4. Try entering a mismatched PIN (e.g., `400001` for Karnataka `29`) and confirm validation blocks saving with a clear message.

## Command outputs
- Not executed in this environment (Python-only sandbox without Node/Vitest). Run on your PC:
  ```powershell
  npm run typecheck
  npx vitest run --reporter=dot tests/phase4a2PinAndMissingDetails.test.ts
  ```

## NOT DONE and Carry-over
- **Carry-over to Phase 4B-1:** Readiness checker engine (with fix-it links) and Form GST INV-01 v1.1 payload builder (with golden tests across B2B intra/inter-state, multi-rate, discount, round-off, export, SEZ, credit note, RCM, and 100-line invoices, plus zero placeholders).

## Remove these
- None.

## UNVERIFIED rules
- None.

## Files the NEXT session (Phase 4B-1) will need from this one
- `electron/migrations/051_pin_code_and_city_fields.sql` (confirms `settings.city`, `settings.pincode`, `ledgers.city`, `ledgers.pincode` columns)
- `src/shared/pinCodeValidator.ts` (`validateIndianPinCode`, `validateGstinAndStateMatch`)
- `docs/EINVOICE_RULES.md` & `docs/samples/einvoice_inv01_v1_1_sample.json` (from Phase 4A-1)
- `electron/engine/gst/einvoiceApplicabilityAdvisor.ts` (from Phase 4A-1)
- `CHANGES.md` (this file)

## Suggested one-line commit message
```bash
git commit -m "feat(4a-2): add 6-digit PIN code & city fields, migration 051, import/backup support, and fix-missing-details list"
```
