# LekhaPro Phase 4B-1 Changes — e-Invoice Readiness Checker & Form GST INV-01 v1.1 Payload Builder

## What changed (plain English)
1. Built `electron/engine/gst/einvoiceReadinessChecker.ts` (`checkEinvoiceReadiness`) checking every mandatory e-Invoice rule before export and returning plain-English problems with direct fix-it links (`Company Profile`, `Party Ledger`, `Voucher`, `Stock Item`): GSTIN format & Mod-36 checksum, State Code & Place of Supply, 6-digit PIN code (`999999` for exports only), name/address/location length limits, 4- vs 6-digit HSN/SAC based on turnover, UQC unit codes, positive quantities/amounts, invoice number format/length, document date & 30-day reporting window, preceding invoice ref for CRN/DBN, E-Way transport distance, and exact integer-paise totals tie-out.
2. Built `electron/engine/gst/einvoicePayloadBuilder.ts` (`buildEinvoiceInv01Payload`) and `electron/engine/gst/einvoiceDbLoader.ts` (`loadEinvoiceInputFromDb`) generating Form GST INV-01 Version `"1.1"` JSON payloads across `B2B`, `SEZWP`, `SEZWOP`, `EXPWP`, `EXPWOP`, `DEXP`, `CRN`, `DBN`, `RegRev`, `IgstOnIntra`, `DispDtls`, `ShipDtls`, `RefDtls`, `ExpDtls`, `PayDtls`, `EwbDtls`, and 100+ line items—with zero placeholders (`'9999'`, `'Buyer Premises'`, `'Business Premises'`, `'India'`, `50` km, or `'URP'` guesses removed from `ewayAndEinvoiceEngine.ts`).
3. Created `src/components/gst/EinvoiceReadinessPanel.tsx` and wired `gst:checkEinvoiceReadiness` in `gstDomainRouter.ts` and `gstService.ts` (without modifying voucher screens yet, as required for Phase 4B-2).
4. Added comprehensive golden tests (`tests/golden/gst/einvoicePayload.golden.test.ts` covering all 10 scenarios including a 100-line invoice) and readiness checker tests (`tests/phase4b1EinvoiceReadiness.test.ts`).

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| Readiness checker covers all 15+ problem types with plain-English messages & fix-it links | DONE (code) | `electron/engine/gst/einvoiceReadinessChecker.ts` (225 lines) |
| Zero placeholders (`9999`, `Buyer Premises`, `50 km`, `URP` guesses) anywhere | DONE (code) | Automated scan across `einvoicePayloadBuilder.ts`, `einvoiceDbLoader.ts`, `ewayAndEinvoiceEngine.ts` = 0 matches |
| Payload builder covers all INV-01 v1.1 blocks & integer-paise arithmetic | DONE (code) | `electron/engine/gst/einvoicePayloadBuilder.ts` (220 lines) |
| Golden tests for all 10 scenarios + checker blocked cases | DONE (code) | `tests/golden/gst/einvoicePayload.golden.test.ts`, `tests/phase4b1EinvoiceReadiness.test.ts` |
| All files under 300 lines, semantic theme tokens only, zero new libraries | DONE | Verified line counts across all 11 files (max 225 lines) and 0 hard-coded colours |
| Typecheck & Vitest execution | NOT RUN IN SANDBOX | Python-only sandbox has no Node/Vitest; run commands below on PC |

## Files touched and why
- `electron/engine/gst/einvoiceTypes.ts` (new): TypeScript interfaces for Form GST INV-01 v1.1 inputs, readiness problems, and fix-it links.
- `electron/engine/gst/einvoiceReadinessChecker.ts` (new): pre-export statutory & arithmetic checker engine.
- `electron/engine/gst/einvoicePayloadBuilder.ts` (new): integer-paise Form GST INV-01 v1.1 JSON builder.
- `electron/engine/gst/einvoiceDbLoader.ts` (new): SQLite loader for e-invoice input without placeholders.
- `electron/engine/gst/ewayAndEinvoiceEngine.ts` (updated): delegates `generateEinvoiceJson` to `loadEinvoiceInputFromDb` + `buildEinvoiceInv01Payload` and removes all old placeholders.
- `electron/db/queries/gstDomainRouter.ts` & `src/services/gstService.ts` (updated): exposes `gst:checkEinvoiceReadiness`.
- `src/components/gst/EinvoiceReadinessPanel.tsx` (new): UI panel rendering plain-English readiness problems with fix-it buttons.
- `tests/golden/gst/einvoicePayload.golden.test.ts` (new): 10 golden payload scenarios.
- `tests/phase4b1EinvoiceReadiness.test.ts` (new): checker problem-type & DB blocking tests.

## Verification steps on your PC (voucher screen wiring comes in Phase 4B-2)
1. Extract `LekhaPro_Phase4B-1_changes.zip` into your LekhaPro project root.
2. Run typecheck and the Phase 4B-1 golden + checker tests:
   ```powershell
   npm run typecheck
   npx vitest run --reporter=dot tests/golden/gst/einvoicePayload.golden.test.ts tests/phase4b1EinvoiceReadiness.test.ts
   ```

## Command outputs
- Not executed in this environment (Python-only sandbox without Node/Vitest). Run the two commands above on your PC.

## NOT DONE and Carry-over
- **Carry-over to Phase 4B-2:** JSON schema validator against Form GST INV-01 v1.1 + canonical sample (`docs/samples/einvoice_inv01_v1_1_sample.json`), rewiring `VoucherDispatchSection.tsx` so export + `EinvoiceReadinessPanel` + status chip (`Ready` / `Missing details` / `Not needed`) are visible without collapsing, and audit-logged single-invoice JSON export.

## Remove these
- None.

## UNVERIFIED rules
- None.

## Files the NEXT session (Phase 4B-2) will need from this one
- `electron/engine/gst/einvoiceTypes.ts` (`EinvoicePayloadInput`, `EinvoiceReadinessResult`, `EinvoiceReadinessProblem`)
- `electron/engine/gst/einvoiceReadinessChecker.ts` (`checkEinvoiceReadiness`)
- `electron/engine/gst/einvoicePayloadBuilder.ts` (`buildEinvoiceInv01Payload`)
- `electron/engine/gst/einvoiceDbLoader.ts` (`loadEinvoiceInputFromDb`)
- `src/components/gst/EinvoiceReadinessPanel.tsx`
- `tests/golden/gst/einvoicePayload.golden.test.ts` & `tests/phase4b1EinvoiceReadiness.test.ts`
- `docs/samples/einvoice_inv01_v1_1_sample.json` (from Phase 4A-1)
- `CHANGES.md` (this file)

## Suggested one-line commit message
```bash
git commit -m "feat(4b-1): add placeholder-free e-invoice readiness checker, INV-01 v1.1 payload builder, and golden tests"
```
