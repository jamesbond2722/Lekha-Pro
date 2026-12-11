# LekhaPro Phase 7A-3 Changes — E-Way Bill Center, Bulk Export, History & Voucher Status Chips

## What changed (plain English)
1. Added Migration `056_eway_center_and_history.sql` (`PRAGMA user_version = 56`) to track E-Way Bill status/validity/problems on vouchers, store bulk export history (`eway_export_history`), and seed configurable bulk file-size and bill-count limits in `gst_thresholds`.
2. Built the E-Way Bill Center queue and bulk-export engine (`ewayCenterQueue.ts` & `ewayCenterEngine.ts`) that uses per-state thresholds from Phase 7A-1, blocks incomplete documents, splits bulk exports by portal limits, validates every file against NIC EWB-01 schema, and logs all actions to `audit_log`.
3. Built the E-Way Bill Center screen (`EwayCenterView.tsx`, `EwayCenterTable.tsx`, `EwayExportHistoryModal.tsx`) with five real tabs (`To generate`, `Active`, `Expiring soon`, `Expired`, `Problems`), manual mark-generated flow, and export re-download.
4. Wired `ewayCenter` into the Tax and Compliance Hub, Go To menu, and registered shortcut `Alt+W` (verified zero shortcut clashes).
5. Added an always-visible **E-Way Bill status chip** (`Ready`, `Missing details`, `Not needed` with reason) and readiness fix-it panel (`EwayReadinessPanel.tsx`) to `VoucherDispatchSection.tsx`, plus Vitest tests covering per-state thresholds, bulk splitting, tabs, and backup/restore.

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| E-Way Bill Center with 5 real tabs (`To generate`, `Active`, `Expiring soon`, `Expired`, `Problems`) | DONE (code) | `EwayCenterView.tsx`, `ewayCenterQueue.ts` |
| Reachable from Tax Hub, Go To & registered shortcut `Alt+W` | DONE (code) | `taxHubConfig.ts`, `goToEntityOptions.ts`, `phase1ShortcutDefinitions.ts`, `KeyboardManager.tsx` |
| Bulk export with limit splitting, schema validation & export history | DONE (code) | `ewayCenterEngine.ts`, `EwayExportHistoryModal.tsx` |
| Visible E-Way Bill status chip & fix-it panel on voucher dispatch | DONE (code) | `VoucherDispatchSection.tsx`, `EwayReadinessPanel.tsx`, `voucherEwayHelper.ts` |
| Migration 056, audit_log, backup & restore coverage | DONE (code) | `056_eway_center_and_history.sql`, `tests/phase7a3EwayCenterAndChips.test.ts` |
| All created/modified files <= 300 lines, semantic tokens only, zero `localStorage` | DONE | Verified by automated script before zipping |
| `npm run typecheck` & Vitest execution | NOT RUN IN SANDBOX | Python-only sandbox; run commands below on PC |

## Files touched and why
- `electron/migrations/056_eway_center_and_history.sql` (new): Adds E-Way status/validity/problem columns, `eway_export_history` table, and bulk limits (`PRAGMA user_version = 56`).
- `electron/engine/gst/ewayCenterQueue.ts` & `ewayCenterEngine.ts` (new): Queue classifier, bulk splitter, NIC validator gate, export history, manual mark & problem flagging with `audit_log`.
- `electron/db/queries/gstDomainRouter.ts` (updated) & `src/services/ewayCenterService.ts` (new): Wires E-Way Center IPC operations while keeping `gstService.ts` under 300 lines.
- `src/components/gst/EwayCenterView.tsx`, `EwayCenterTable.tsx`, `EwayExportHistoryModal.tsx`, `EwayReadinessPanel.tsx` (new): Full E-Way Bill Center UI & readiness panel.
- `src/components/vouchers/voucherEwayHelper.ts` (new) & `VoucherDispatchSection.tsx` (updated): Adds visible E-Way Bill status chip and readiness fix-it links on vouchers.
- `src/types/index.ts`, `src/services/storageVoucherMapper.ts`, `src/config/releaseScope.ts`, `src/labels.ts`, `src/shortcuts/phase1ShortcutDefinitions.ts`, `src/components/common/KeyboardManager.tsx`, `src/components/layout/GatewayViewRouter.tsx`, `src/components/modals/goToEntityOptions.ts`, `src/components/hub/taxHubConfig.ts` (updated): Routes `ewayCenter`, registers `Alt+W`, and adds Tax Hub & Go To entries.
- `tests/phase7a3EwayCenterAndChips.test.ts` (new): Vitest tests for Phase 7A-3.

## Click steps on your PC
1. Apply `LekhaPro_Phase7A-2_changes.zip` first (if not already applied), then extract `LekhaPro_Phase7A-3_changes.zip` into your LekhaPro project root.
2. Run `npm run typecheck` and `npx vitest run --reporter=dot tests/phase7a3EwayCenterAndChips.test.ts`.
3. Press **Alt+W** (or open **Tax and Compliance Hub -> E-Way Bill Center**) and confirm the 5 tabs load cleanly.
4. Open a GST Sales invoice above threshold — confirm the **E-Way Bill** status chip shows **Missing details** with fix-it links until transport details (including distance) are saved, then flips to **Ready**.
5. In **E-Way Bill Center -> To generate**, select one or more Ready bills and click **Bulk Export JSON** — confirm a valid `EWayBill_*.json` saves and appears under **Export History** with a working **Re-download** button.
6. Click **Mark Generated**, enter a 12-digit E-Way Bill number and expiry date, and confirm the row moves to **Active** / **Expiring soon** / **Expired** based on its validity date.

## Command outputs
- Not executed in this environment (Python-only sandbox without Node/Vitest). Run on your PC:
  - `npm run typecheck`
  - `npx vitest run --reporter=dot tests/phase7a3EwayCenterAndChips.test.ts`

## NOT DONE and Carry-over
- **Carry-over to Phase 7B-1:** E-Way portal result file import (parsing EWB no, date, validity, partial success & error codes) and Part-B vehicle update JSON + update history.

## Remove these
- None.

## UNVERIFIED rules
- `EWAY_BULK_MAX_BYTES` (2 MB) and `EWAY_BULK_MAX_BILLS` (250 bills) are marked `UNVERIFIED` and configurable in `gst_thresholds`.

## Files the NEXT session (Phase 7B-1) will need from this one
- `electron/migrations/056_eway_center_and_history.sql`
- `electron/engine/gst/ewayCenterQueue.ts`, `electron/engine/gst/ewayCenterEngine.ts`
- `src/components/gst/EwayCenterView.tsx`, `src/components/gst/EwayCenterTable.tsx`, `src/services/ewayCenterService.ts`
- `CHANGES.md`

## Suggested one-line commit message
```bash
git commit -m "feat(7a-3): add E-Way Bill Center, bulk export history, Alt+W shortcut, and voucher E-Way status chips"
```
