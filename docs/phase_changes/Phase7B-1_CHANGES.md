# LekhaPro Phase 7B-1 Changes — E-Way Bill Portal Result Import & Part-B Vehicle Update

## What changed (plain English)
1. Added Migration `057_eway_part_b_and_import_history.sql` (`PRAGMA user_version = 57`) creating `eway_part_b_updates` to store Part-B vehicle update history safely alongside existing company data.
2. Built the E-Way Bill portal result parser (`ewayResultParser.ts`), NIC error code mapper (`ewayErrorCodes.ts`), and importer (`ewayResultImporter.ts`) supporting JSON, CSV, and Excel (`.xlsx`) downloads — handling full/partial success, duplicates, wrong-company GSTINs, unknown documents, and corrupt/empty files.
3. Built the Part-B vehicle update engine (`ewayPartBEngine.ts`) to validate new vehicle details, generate NIC Part-B update JSON, update the voucher's active vehicle, and log history + `audit_log`.
4. Split E-Way IPC handlers into `electron/db/queries/ewayDomainHandlers.ts` so `gstDomainRouter.ts` stays well under 300 lines, and added **Import Portal Result** and **Part-B Vehicle** modals to **E-Way Bill Center**.
5. Added Vitest tests (`tests/phase7b1EwayImportAndPartB.test.ts`) covering all import cases, Part-B validation/history, and backup/restore preservation.

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| Result import (JSON/CSV/XLSX) storing EWB no, date & validity + error mapping | DONE (code) | `ewayResultParser.ts`, `ewayResultImporter.ts`, `ewayErrorCodes.ts` |
| Handles partial success, wrong company, duplicates, corrupt & empty files | DONE (code) | `ewayResultImporter.ts`, `tests/phase7b1EwayImportAndPartB.test.ts` |
| Part-B vehicle update JSON, validation, voucher update & history | DONE (code) | `ewayPartBEngine.ts`, `EwayPartBModal.tsx`, `057_eway_part_b_and_import_history.sql` |
| Migration 057, audit_log, backup & restore coverage | DONE (code) | `tests/phase7b1EwayImportAndPartB.test.ts` |
| All created/modified files <= 300 lines, semantic tokens only, zero `localStorage` | DONE | Verified by automated script before zipping |
| `npm run typecheck` & Vitest execution | NOT RUN IN SANDBOX | Python-only sandbox; run commands below on PC |

## Files touched and why
- `electron/migrations/057_eway_part_b_and_import_history.sql` (new): Creates `eway_part_b_updates` (`PRAGMA user_version = 57`).
- `electron/engine/gst/ewayErrorCodes.ts`, `ewayResultParser.ts`, `ewayResultImporter.ts` (new): Portal result parsing, error mapping & audit-logged import.
- `electron/engine/gst/ewayPartBEngine.ts` (new): Part-B vehicle update validation, JSON generation & history engine.
- `electron/db/queries/ewayDomainHandlers.ts` (new) & `gstDomainRouter.ts` (updated): Routes E-Way queries cleanly while keeping `gstDomainRouter.ts` well under 300 lines.
- `src/services/ewayCenterService.ts` (updated): Exposes `importPortalResult`, `generatePartBUpdate`, and `listPartBHistory`.
- `src/components/gst/EwayResultImportButton.tsx`, `EwayPartBModal.tsx` (new), `EwayCenterView.tsx`, `EwayCenterTable.tsx` (updated): Adds Import Portal Result button & Part-B Vehicle Update modal.
- `docs/EWAY_RULES.md` (updated): Documents Part-B & result import schema with `UNVERIFIED` live-sample markers.
- `tests/phase7b1EwayImportAndPartB.test.ts` (new): Vitest tests for Phase 7B-1.

## Click steps on your PC
1. Apply `LekhaPro_Phase7A-2_changes.zip` and `LekhaPro_Phase7A-3_changes.zip` first (if not already applied), then extract `LekhaPro_Phase7B-1_changes.zip` into your LekhaPro project root.
2. Run `npm run typecheck` and `npx vitest run --reporter=dot tests/phase7b1EwayImportAndPartB.test.ts`.
3. Press **Alt+W** to open **E-Way Bill Center** and click **Import Portal Result** to upload a JSON/CSV/XLSX result file — confirm imported rows move to **Active** / **Expiring soon** / **Expired** and rejected rows move to **Problems** with plain-English fixes.
4. On an Active E-Way Bill row, click **Part-B Vehicle**, enter a new vehicle number (e.g. `KA16CD9876`), place of change, state code, and reason, then click **Generate Part-B JSON**.
5. Confirm the validated `EWB_PartB_*.json` downloads and re-opening **Part-B Vehicle** lists the previous vehicle update in history.

## Command outputs
- Not executed in this environment (Python-only sandbox without Node/Vitest). Run on your PC:
  - `npm run typecheck`
  - `npx vitest run --reporter=dot tests/phase7b1EwayImportAndPartB.test.ts`

## NOT DONE and Carry-over
- **Carry-over to Phase 7B-2:** Expiry tracker with IST countdown reminders on Center & Dashboard widget, print E-Way Bill number & validity on voucher view/print, and expiry maths tests across midnight/time zones.

## Remove these
- None.

## UNVERIFIED rules
- Portal result column names and Part-B JSON field variants are marked `UNVERIFIED` in `docs/EWAY_RULES.md` because no live NIC portal result file was uploaded in this session.

## Files the NEXT session (Phase 7B-2) will need from this one
- `electron/migrations/056_eway_center_and_history.sql`, `057_eway_part_b_and_import_history.sql`
- `electron/engine/gst/ewayCenterQueue.ts`, `src/components/gst/EwayCenterView.tsx`, `CHANGES.md`

## Suggested one-line commit message
```bash
git commit -m "feat(7b-1): add E-Way portal result importer and Part-B vehicle update JSON with history"
```
