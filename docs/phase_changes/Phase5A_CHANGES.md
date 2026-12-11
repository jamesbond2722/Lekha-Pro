# LekhaPro Phase 5A Changes — e-Invoice Center (Prepare, Bulk Export & History)

## What changed (plain English)
1. Added Migration `052_einvoice_center_and_history.sql` (`PRAGMA user_version = 52`) adding `einvoice_status`, `einvoice_problem_code`, `einvoice_problem_msg`, `einvoice_exported_at`, and `einvoice_export_batch_id` on `vouchers`, creating `einvoice_export_history` (with full JSON payload storage for offline re-downloads), and seeding configurable bulk upload limits (`EINVOICE_BULK_MAX_BYTES`, `EINVOICE_BULK_MAX_INVOICES`) in `gst_thresholds`.
2. Updated `docs/EINVOICE_RULES.md` with the NIC e-Invoice portal bulk upload limits (~2 MB / 1,000 invoices, marked `UNVERIFIED` across all IRP mirrors and made configurable in `gst_thresholds`).
3. Built `electron/engine/gst/einvoiceCenterQueue.ts` and `electron/engine/gst/einvoiceCenterEngine.ts` (`listEinvoiceCenterItems`, `bulkExportEinvoiceCenter`, `splitPayloadsByPortalLimits`, `listEinvoiceExportHistory`, `redownloadEinvoiceExport`, `undoEinvoiceWaitingStatus`, `markEinvoiceProblemStatus`) — blocking export if any selected invoice fails readiness or schema validation, splitting large batches into multiple files automatically, and logging every export/undo/re-download in `audit_log`.
4. Built `src/components/gst/EinvoiceCenterView.tsx`, `src/components/gst/EinvoiceCenterTable.tsx`, and `src/components/gst/EinvoiceExportHistoryModal.tsx` with 4 workflow tabs (`To upload`, `Waiting for portal result`, `Done`, `Problems`), days-left-to-report countdown, expandable readiness fix-it panels, bulk export, manual Undo, manual Problem flagging, and Export History re-download.
5. Registered `einvoiceCenter` in `AppView`, `SCREEN_TITLES`, `VIEW_SCOPE`, `GatewayViewRouter.tsx`, `taxHubConfig.ts`, `salesHubConfig.ts`, `goToEntityOptions.ts`, Hindi/Kannada dictionaries, and global shortcut **`Alt+N`** (`phase1ShortcutDefinitions.ts` + `KeyboardManager.tsx`).

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| "e-Invoice Center" reachable from Tax & Sales Hubs, Go To, and registered shortcut (`Alt+N`) | DONE (code) | `taxHubConfig.ts`, `salesHubConfig.ts`, `goToEntityOptions.ts`, `phase1ShortcutDefinitions.ts` |
| Tabs (`To upload`, `Waiting for portal result`, `Done`, `Problems`) with real data & clear empty states | DONE (code) | `src/components/gst/EinvoiceCenterView.tsx` (242 lines), `EinvoiceCenterTable.tsx` (154 lines) |
| Bulk export splits files by portal byte & invoice limits, blocks invalid invoices, saves history + re-download + Undo | DONE (code) | `einvoiceCenterQueue.ts` (146 lines), `einvoiceCenterEngine.ts` (226 lines) |
| Migration 052 + `audit_log` + Backup & Restore preservation | DONE (code) | `052_einvoice_center_and_history.sql`, `tests/phase5aEinvoiceCenter.test.tsx` |
| All files under 300 lines, semantic tokens only, zero new libraries | DONE | Verified line counts across all 23 files (max 242 lines) and 0 hard-coded colours |
| Typecheck & Vitest execution | NOT RUN IN SANDBOX | Python-only sandbox has no Node/Vitest; run commands below on PC |

## Files touched and why
- `docs/EINVOICE_RULES.md` (updated): documents NIC portal bulk JSON upload size & count limits (`UNVERIFIED` across all IRPs, configurable).
- `electron/migrations/052_einvoice_center_and_history.sql` (new): schema upgrade (`user_version = 52`) for voucher e-invoice tracking columns, `einvoice_export_history` table, and bulk limit seeds.
- `electron/engine/gst/einvoiceCenterQueue.ts` & `electron/engine/gst/einvoiceCenterEngine.ts` (new): queue query, bulk export with limit splitting, export history, re-download, undo, and problem flagging.
- `electron/db/queries/gstDomainRouter.ts` & `src/services/gstService.ts` (updated): exposes `gst:listEinvoiceCenter`, `gst:bulkExportEinvoice`, `gst:listEinvoiceExportHistory`, `gst:redownloadEinvoiceExport`, `gst:undoEinvoiceWaiting`, `gst:markEinvoiceProblem`.
- `src/components/gst/EinvoiceCenterView.tsx`, `EinvoiceCenterTable.tsx`, `EinvoiceExportHistoryModal.tsx` (new): full keyboard + mouse UI for the e-Invoice Center.
- `src/types/index.ts`, `src/labels.ts`, `src/config/releaseScope.ts`, `src/components/layout/GatewayViewRouter.tsx`, `src/components/hub/taxHubConfig.ts`, `src/components/hub/salesHubConfig.ts`, `src/components/modals/goToEntityOptions.ts`, `src/shortcuts/phase1ShortcutDefinitions.ts`, `src/components/common/KeyboardManager.tsx`, `src/i18n/phrases/{hi_phase5a.ts,kn_phase5a.ts,index.ts}`: routing, hub entries, shortcut `Alt+N`, and translations.
- `tests/phase5aEinvoiceCenter.test.tsx` (new): tests migration 052, splitting, blocking, history, re-download, undo, backup/restore, and UI tabs.

## Click steps on your PC
1. Extract `LekhaPro_Phase5A_changes.zip` into your LekhaPro project root.
2. Press **`Alt+N`** (or open **Tax and Compliance Hub → e-Invoice Center** or **Sales Hub → e-Invoice Center**).
3. In **To upload**, select two or more `Ready` invoices (using mouse or `Space`) and click **Export Bulk JSON** → save the `.json` file and verify those invoices move to **Waiting for portal result**.
4. Click **Export History** → verify the batch is listed with user, timestamp, and invoice count, and click **Re-download**.
5. On **Waiting for portal result**, click **Undo** on an invoice to move it back to **To upload**.

## Command outputs
- Not executed in this environment (Python-only sandbox without Node/Vitest). Run on your PC:
  ```powershell
  npm run typecheck
  npx vitest run --reporter=dot tests/phase5aEinvoiceCenter.test.tsx
  ```

## NOT DONE and Carry-over
- **Carry-over to Phase 5B:** Importing the portal result file (`Done` tab population, storing IRN, Ack No, Ack Date, and signed QR text on vouchers, mapping portal error codes to plain-English fixes, locking IRN-generated vouchers, and 24-hour IRN cancellation).

## Remove these
- None.

## UNVERIFIED rules
- NIC IRP bulk JSON upload limits (`EINVOICE_BULK_MAX_BYTES = 2,000,000` bytes and `EINVOICE_BULK_MAX_INVOICES = 1,000` invoices) are marked `UNVERIFIED` across all 6 IRP portals in `docs/EINVOICE_RULES.md` and made configurable in `gst_thresholds`.

## Files the NEXT session (Phase 5B) will need from this one
- `electron/migrations/052_einvoice_center_and_history.sql` (defines `einvoice_export_history` table and `vouchers.einvoice_status`, `einvoice_problem_code`, `einvoice_problem_msg`, `einvoice_exported_at`, `einvoice_export_batch_id` columns)
- `electron/engine/gst/einvoiceCenterQueue.ts` & `electron/engine/gst/einvoiceCenterEngine.ts` (`listEinvoiceCenterItems`, `EinvoiceCenterRow`, `EinvoiceCenterTab`)
- `src/components/gst/EinvoiceCenterView.tsx` & `EinvoiceCenterTable.tsx`
- `electron/db/queries/gstDomainRouter.ts` & `src/services/gstService.ts`
- `CHANGES.md` (this file)

## Suggested one-line commit message
```bash
git commit -m "feat(5a): add e-Invoice Center screen, bulk JSON export with portal limit splitting, history, and undo"
```
