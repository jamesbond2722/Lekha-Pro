# LekhaPro Phase 7A-2 Changes — Transport Details, Part-A JSON, Readiness Checker, Validator & E-Invoice Link

## What changed (plain English)
1. Added Migration `055_eway_part_a_transport_details.sql` (`PRAGMA user_version = 55`) to store full E-Way Bill transport fields (transporter name, mode, vehicle type, transport doc no/date, sub-supply & transaction type) on vouchers without breaking existing company databases.
2. Built strict offline validators (`ewayTransportValidator.ts`) for Indian vehicle numbers, 15-character GSTIN/NIC Transporter IDs, explicit user-typed distance in km (no silent default), and IST (`Asia/Kolkata`) date formatting.
3. Built the E-Way Bill Part-A readiness checker (`ewayReadinessChecker.ts`), NIC `EWB-01` JSON payload builder (`ewayPayloadBuilder.ts`), schema validator (`ewayJsonValidator.ts`), and SQLite loader (`ewayDbLoader.ts`) so invalid JSON can never be exported.
4. Linked saved transport details automatically into Form GST INV-01 `EwbDtls` (`einvoiceDbLoader.ts`) so users enter transport details once for both E-Invoice and E-Way Bill.
5. Updated the voucher dispatch panel (`VoucherEwayTransportFields.tsx` + `VoucherDispatchSection.tsx`) and GST IPC/service layer with audit-logged save & export actions plus Vitest tests (`tests/phase7a2EwayPartAAndLink.test.ts`).

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| Transport details (no silent default distance) + vehicle/transporter validation | DONE (code) | `src/shared/ewayTransportValidator.ts`, `VoucherEwayTransportFields.tsx`, `055_eway_part_a_transport_details.sql` |
| Part-A NIC EWB-01 JSON builder (integer paise/qtyMilli inside engine) | DONE (code) | `electron/engine/gst/ewayPayloadBuilder.ts`, `electron/engine/gst/ewayDbLoader.ts` |
| Readiness checker with fix-it links + JSON validator blocking bad downloads | DONE (code) | `electron/engine/gst/ewayReadinessChecker.ts`, `electron/engine/gst/ewayJsonValidator.ts` |
| E-Invoice `EwbDtls` link (enter transport once) | DONE (code) | `electron/engine/gst/einvoiceDbLoader.ts` |
| Audit log on transport save & E-Way export + backup/restore coverage | DONE (code) | `electron/engine/gst/ewayAndEinvoiceEngine.ts` (full SQLite online backup covers new columns) |
| All created/modified files <= 300 lines, semantic tokens only, zero `localStorage` | DONE | Verified by automated script before zipping |
| `npm run typecheck` & Vitest execution | NOT RUN IN SANDBOX | Python-only sandbox without Node/Vitest; run commands below on PC |

## Files touched and why
- `electron/migrations/055_eway_part_a_transport_details.sql` (new): Adds transport & EWB Part-A columns to `vouchers` (`PRAGMA user_version = 55`).
- `src/shared/ewayTransportValidator.ts` (new): Validates Indian vehicle numbers, Transporter ID/GSTIN, explicit distance (1–4000 km), and IST `DD/MM/YYYY` dates.
- `electron/engine/gst/ewayTypes.ts` (new): TypeScript interfaces for NIC EWB-01 Part-A payload & readiness checker.
- `electron/engine/gst/ewayReadinessChecker.ts` (new): Checks all mandatory fields, totals tie-out, and transport rules with fix-it links.
- `electron/engine/gst/ewayPayloadBuilder.ts` (new): Builds official NIC EWB-01 v1.0.1118 Part-A JSON from integer paise & `qtyMilli`.
- `electron/engine/gst/ewayJsonValidator.ts` (new): Validates E-Way Bill JSON before any download is allowed.
- `electron/engine/gst/ewayDbLoader.ts` (new): Loads voucher/party/item/transport rows from SQLite with zero placeholders.
- `electron/engine/gst/ewayAndEinvoiceEngine.ts` (updated): Wires `checkVoucherEwayReadiness`, `exportSingleEwayJson`, `saveVoucherEwayTransport` (with `audit_log`), and placeholder-free `generateEwayBillJson`.
- `electron/engine/gst/einvoiceDbLoader.ts` (updated): Populates `ewayTransport` (`EwbDtls`) automatically from voucher transport columns.
- `electron/db/queries/gstDomainRouter.ts` & `src/services/gstService.ts` (updated): Exposes `gst:checkEwayReadiness`, `gst:validateEwayJson`, `gst:exportEwayJson`, and `gst:saveEwayTransport`.
- `electron/engine/types.ts`, `electron/engine/vouchers/voucherInserters.ts`, `src/types/index.ts`, `src/services/storageVoucherMapper.ts` (updated): Persists and loads new transport columns on vouchers.
- `src/components/vouchers/VoucherEwayTransportFields.tsx` (new) & `src/components/vouchers/VoucherDispatchSection.tsx` (updated): Visible transport form with inline validation, Save button, and verified E-Way JSON export.
- `docs/EWAY_RULES.md` (updated): Documents NIC EWB-01 Part-A fields & `UNVERIFIED` portal schema notes.
- `tests/phase7a2EwayPartAAndLink.test.ts` (new): Vitest tests for validators, golden cases, cancelled vouchers, E-Invoice `EwbDtls` link, and migration 055.

## Click steps on your PC
1. Extract `LekhaPro_Phase7A-2_changes.zip` into your LekhaPro project root (overwriting updated files).
2. Run `npm run typecheck` and `npx vitest run --reporter=dot tests/phase7a2EwayPartAAndLink.test.ts`.
3. Open a saved GST Sales invoice and click **Transport / E-Way (Show)**.
4. Leave Distance blank and click **Export E-Way JSON** — confirm export is blocked with a clear plain-English error (no 50 km default).
5. Enter a valid Vehicle No (e.g. `KA16AB4567`), Distance (e.g. `120`), and Transporter Name, then click **Save**.
6. Click **Export E-Way JSON** — confirm a valid `EWayBill_<No>.json` downloads and check the Audit Log for `eway_transport` and `eway_export` entries.
7. Click **Export E-Invoice JSON** on the same invoice — confirm the `EwbDtls` block is automatically filled with the same Vehicle No and Distance.

## Command outputs
- Not executed in this environment (Python-only sandbox without Node/npm/Vitest). Run on your PC:
  - `npm run typecheck`
  - `npx vitest run --reporter=dot tests/phase7a2EwayPartAAndLink.test.ts`

## NOT DONE and Carry-over
- **Carry-over to Phase 7A-3:** E-Way Bill Center screen (`To generate`, `Active`, `Expiring soon`, `Expired`, `Problems`), visible E-Way readiness status chip on voucher dispatch, bulk E-Way JSON export with limit splitting, and E-Way export history.

## Remove these
- None.

## UNVERIFIED rules
- NIC Form `EWB-01` bulk JSON version (`1.0.1118`) and optional field edge variants are marked `UNVERIFIED` in `docs/EWAY_RULES.md` because no live portal-accepted E-Way Bill sample JSON was uploaded in this session.

## Files the NEXT session (Phase 7A-3) will need from this one
- `electron/migrations/055_eway_part_a_transport_details.sql`
- `electron/engine/gst/ewayTypes.ts`, `ewayDbLoader.ts`, `ewayReadinessChecker.ts`, `ewayPayloadBuilder.ts`, `ewayJsonValidator.ts`, `ewayAndEinvoiceEngine.ts`
- `src/components/vouchers/VoucherDispatchSection.tsx`, `VoucherEwayTransportFields.tsx`
- `CHANGES.md`

## Suggested one-line commit message
```bash
git commit -m "feat(7a-2): add E-Way Bill transport details, Part-A JSON builder/validator, and E-Invoice EwbDtls link"
```
