# LekhaPro Phase 4B-2 Changes — e-Invoice JSON Validator, Status Chip & Visible Voucher Export

## What changed (plain English)
1. Built `electron/engine/gst/einvoiceJsonValidator.ts` (`validateEinvoiceInv01Json`) validating Form GST INV-01 Version `"1.1"` JSON payloads against the verified schema and canonical sample (`docs/samples/einvoice_inv01_v1_1_sample.json`): root version `"1.1"`, `TranDtls`, `DocDtls` (`Typ`, `No` format/length, `Dt` `DD/MM/YYYY`), `SellerDtls` & `BuyerDtls` (Mod-36 GSTIN checksum, state-prefix match, 6-digit integer `Pin`, `URP`/`96`/`999999` export rules), `ItemList` types & formats, and `ValDtls` arithmetic tie-out.
2. Added `exportSingleEinvoiceJson` in `electron/engine/gst/ewayAndEinvoiceEngine.ts` and exposed `gst:exportEinvoiceJson` + `gst:validateEinvoiceJson` in `gstDomainRouter.ts` and `gstService.ts`. Export runs through the engine only, blocks if either `checkEinvoiceReadiness` or `validateEinvoiceInv01Json` fails, and records an `audit_log` row (`entity_type = 'einvoice_export'`).
3. Rewired `src/components/vouchers/VoucherDispatchSection.tsx` (with `src/components/vouchers/voucherEinvoiceHelper.ts`) so the e-Invoice **status chip** (`Ready`, `Missing details` with visible `<EinvoiceReadinessPanel>` + clickable fix links, or `Not needed` with advisor reason) and **Export E-Invoice JSON** button are always visible without expanding a collapsed box.
4. Added `tests/phase4b2EinvoiceValidatorAndVoucher.test.tsx` testing the validator against the canonical sample and broken variants (missing field, wrong type, wrong length, wrong enum, bad totals), audit-logged single-invoice export, and all 3 status chip states on `VoucherDispatchSection`.

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| JSON validator accepts canonical sample & rejects broken variants (missing, type, length, enum, totals) | DONE (code) | `electron/engine/gst/einvoiceJsonValidator.ts` (175 lines), `tests/phase4b2EinvoiceValidatorAndVoucher.test.tsx` |
| Invalid JSON never offered for download | DONE (code) | `generateEinvoiceJson` + `exportSingleEinvoiceJson` throw on error; `VoucherDispatchSection` disables Export when `!isReady` |
| Voucher screen shows visible status chip (`Ready`, `Missing details` + fix link, `Not needed` + reason) and visible Export button | DONE (code) | `src/components/vouchers/VoucherDispatchSection.tsx` (220 lines) |
| Single-invoice JSON export through engine with `audit_log` | DONE (code) | `exportSingleEinvoiceJson` in `ewayAndEinvoiceEngine.ts` (222 lines) |
| All files under 300 lines, semantic theme tokens only, zero new libraries | DONE | Verified line counts across all 8 files (max 236 lines) and 0 hard-coded colours |
| Typecheck & Vitest execution | NOT RUN IN SANDBOX | Python-only sandbox has no Node/Vitest; run commands below on PC |

## Files touched and why
- `electron/engine/gst/einvoiceJsonValidator.ts` (new): schema & arithmetic validator for Form GST INV-01 v1.1 JSON.
- `electron/engine/gst/ewayAndEinvoiceEngine.ts` (updated): enforces `validateEinvoiceInv01Json` inside `generateEinvoiceJson` and adds audit-logged `exportSingleEinvoiceJson`.
- `electron/db/queries/gstDomainRouter.ts` & `src/services/gstService.ts` (updated): exposes `gst:exportEinvoiceJson` and `gst:validateEinvoiceJson`.
- `src/components/vouchers/voucherEinvoiceHelper.ts` (new): maps live voucher form state to advisor & readiness inputs without placeholders.
- `src/components/vouchers/VoucherDispatchSection.tsx` (updated): renders always-visible e-Invoice status chip, readiness checklist with fix links, and verified JSON export button.
- `tests/phase4b2EinvoiceValidatorAndVoucher.test.tsx` (new): validator, DB audit-logged export, and voucher chip/readiness UI tests.

## Click steps on your PC
1. Extract `LekhaPro_Phase4B-2_changes.zip` into your LekhaPro project root.
2. Open **Sales Voucher (F8)** for an unregistered B2C customer → verify the e-Invoice bar immediately shows **`Not needed`** with the B2C exclusion reason.
3. Switch the customer to a registered B2B party missing a 6-digit PIN → verify the chip changes to **`Missing details`**, the readiness checklist appears with an **Open Party Ledger** fix button, and **Export E-Invoice JSON** is disabled.
4. Click **Open Party Ledger**, enter the 6-digit PIN, and save the Sales invoice → verify the chip turns **`Ready`**, click **Export E-Invoice JSON**, save the `.json` file, and confirm an `einvoice_export` entry appears in **Audit / Edit Log**.

## Command outputs
- Not executed in this environment (Python-only sandbox without Node/Vitest). Run on your PC:
  ```powershell
  npm run typecheck
  npx vitest run --reporter=dot tests/phase4b2EinvoiceValidatorAndVoucher.test.tsx
  ```

## NOT DONE and Carry-over
- **Carry-over to Phase 5A:** E-Invoice Center screen (`To upload`, `Waiting for portal result`, `Done`, `Problems` tabs), bulk multi-invoice JSON export respecting NIC portal bulk upload size/count limits, export history table with re-download, and manual "Waiting for portal result" undo.

## Remove these
- None.

## UNVERIFIED rules
- None.

## Files the NEXT session (Phase 5A) will need from this one
- `electron/engine/gst/einvoiceJsonValidator.ts` (`validateEinvoiceInv01Json`, `Inv01ValidationResult`)
- `electron/engine/gst/ewayAndEinvoiceEngine.ts` (`generateEinvoiceJson`, `exportSingleEinvoiceJson`)
- `electron/db/queries/gstDomainRouter.ts` & `src/services/gstService.ts`
- `src/components/vouchers/VoucherDispatchSection.tsx`
- `electron/engine/gst/einvoiceTypes.ts`, `einvoiceReadinessChecker.ts`, `einvoicePayloadBuilder.ts`, `einvoiceDbLoader.ts` (from Phase 4B-1)
- `docs/EINVOICE_RULES.md` & `docs/samples/einvoice_inv01_v1_1_sample.json` (from Phase 4A-1)
- `CHANGES.md` (this file)

## Suggested one-line commit message
```bash
git commit -m "feat(4b-2): add INV-01 v1.1 JSON validator, audit-logged single export, and visible voucher e-invoice status chip"
```
