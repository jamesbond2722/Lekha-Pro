# LekhaPro Phase 5B Changes — e-Invoice Result Import, Portal Steps, IRN Locks & Cancellation

## What changed (plain English)
1. Built `einvoiceResultParser.ts`, `einvoiceErrorCodes.ts`, and `einvoiceResultImporter.ts` to import NIC IRP portal result files (`.json`, `.xlsx`, and `.csv`), matching vouchers by `(Invoice Number, Exact Date, Document Type)` so identical invoice numbers in different financial years never collide.
2. Handled partial success batches, duplicate rows, idempotent re-imports, mismatched invoice totals, unknown invoices, wrong company GSTINs, and corrupt/empty files—storing `irn`, `irn_ack_no`, `irn_ack_date`, and `irn_qr_code` on accepted vouchers (`Done` tab) and mapping NIC error codes (`2150`, `2172`, `2176`, `2230`, `2283`, `3028`, etc.) to plain-English fix instructions on `Problems` rows (while showing unknown codes verbatim).
3. Added `EinvoiceUploadStepsCard.tsx`, `EinvoiceResultImportButton.tsx`, `EinvoiceCenterBulkBar.tsx`, and the **Fix** button inside `EinvoiceCenterView.tsx` and `EinvoiceCenterTable.tsx`.
4. Built `einvoiceLockAndCancel.ts` + Migration `053_einvoice_irn_cancellation.sql` (`PRAGMA user_version = 53`) and extracted `postVoucherGstHelper.ts` so `postVoucher.ts` enforces IRN immutability locks on portal-reported fields while allowing 24-hour IRN cancellation (`cancelEinvoiceIrn`) with mandatory reason codes and `audit_log` entries (and linked Credit Note creation via `VoucherIrnLockBanner.tsx` in `VoucherDispatchSection.tsx`).
5. Added `tests/phase5bEinvoiceImportAndLocks.test.tsx` covering full/partial success, duplicates, same invoice number across two financial years, wrong company GSTIN, mismatched totals, corrupt/empty files, IRN locks, 24-hour cancellation window, and `.lekhabak` backup & restore.

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| Plain-English numbered portal upload steps verified from NIC help docs | DONE | `EinvoiceUploadStepsCard.tsx`, `docs/EINVOICE_RULES.md` Section 7 |
| Import JSON & Excel/CSV portal results; match by invoice no, date & doc type; handle partial, duplicates, totals, unknown, 2 FYs, wrong GSTIN, corrupt/empty | DONE (code) | `einvoiceResultParser.ts` (219 lines), `einvoiceResultImporter.ts` (239 lines) |
| Stores `irn`, `irn_ack_no`, `irn_ack_date`, and `irn_qr_code` on `vouchers`; maps portal error codes + Fix button on Problems | DONE (code) | `einvoiceErrorCodes.ts` (128 lines), `EinvoiceCenterTable.tsx` (146 lines) |
| Locks portal-reported fields after IRN; 24-hour IRN cancellation with reason & `audit_log`; never deletes posted vouchers | DONE (code) | `einvoiceLockAndCancel.ts` (214 lines), `postVoucher.ts` (228 lines), `VoucherIrnLockBanner.tsx` |
| All files under 300 lines, semantic tokens only, zero new libraries | DONE | Verified line counts across all 19 files (max 295 lines) and 0 hard-coded colours |
| Typecheck & Vitest execution | NOT RUN IN SANDBOX | Python-only sandbox has no Node/Vitest; run commands below on PC |

## Files touched and why
- `docs/EINVOICE_RULES.md` (updated): documents portal upload steps, result formats, and official NIC IRP error codes.
- `electron/migrations/053_einvoice_irn_cancellation.sql` (new): schema upgrade (`user_version = 53`) adding `irn_cancelled_at`, `irn_cancel_reason`, and `irn_cancel_code` to `vouchers`.
- `electron/engine/gst/einvoiceErrorCodes.ts` (new): NIC IRP error code to plain-English fix mapper.
- `electron/engine/gst/einvoiceResultParser.ts` (new): JSON / XLSX / CSV portal result & SignedQR JWT parser.
- `electron/engine/gst/einvoiceResultImporter.ts` (new): transactional portal result importer with `audit_log`.
- `electron/engine/gst/einvoiceLockAndCancel.ts` (new): IRN edit lock guard & 24-hour IRN cancellation engine.
- `electron/engine/vouchers/postVoucherGstHelper.ts` (new) & `electron/engine/postVoucher.ts` (split/updated): keeps `postVoucher.ts` at 228 lines while enforcing `assertEinvoiceNotLockedForEdit`.
- `electron/db/queries/gstDomainRouter.ts` & `src/services/gstService.ts` (updated): exposes `gst:importEinvoiceResult` and `gst:cancelEinvoiceIrn`.
- `src/components/gst/EinvoiceUploadStepsCard.tsx`, `EinvoiceResultImportButton.tsx`, `EinvoiceCenterBulkBar.tsx` (new), `EinvoiceCenterView.tsx`, `EinvoiceCenterTable.tsx` (updated): adds upload instructions, result file picker, and Problems Fix buttons.
- `src/components/vouchers/VoucherIrnLockBanner.tsx` (new) & `VoucherDispatchSection.tsx` (updated): adds IRN Lock banner, Linked Credit Note button, and 24-hour Cancel IRN dialog.
- `tests/phase5bEinvoiceImportAndLocks.test.tsx` (new): full import, lock, cancellation, and backup/restore test suite.

## Click steps on your PC
1. Extract `LekhaPro_Phase5B_changes.zip` into your LekhaPro project root.
2. Open **e-Invoice Center (`Alt+N`)** → click **Show Steps** to review the 6-step NIC IRP upload guide.
3. Click **Import Portal Result** and select a portal `.json`, `.xlsx`, or `.csv` result file → verify accepted invoices move to **Done** with their IRN and rejected invoices move to **Problems** with plain-English fix guidance and a **Fix** button.
4. Open an invoice in **Done** → verify the **IRN Active — Portal Fields Locked** banner appears with **Issue Linked Credit Note** and **Cancel IRN (24h Window)**.

## Command outputs
- Not executed in this environment (Python-only sandbox without Node/Vitest). Run on your PC:
  ```powershell
  npm run typecheck
  npx vitest run --reporter=dot tests/phase5bEinvoiceImportAndLocks.test.tsx
  ```

## NOT DONE and Carry-over
- **Carry-over to Phase 6A:** Standard A4 GST e-Invoice print layout (`TaxInvoicePrint.tsx` and print components) displaying `irn`, `irn_ack_no`, `irn_ack_date`, and reserved QR box.

## Remove these
- None.

## UNVERIFIED rules
- Column header naming variations across private IRP mirrors in Excel/CSV bulk result downloads are marked `UNVERIFIED` in `docs/EINVOICE_RULES.md` and handled via alias matching in `einvoiceResultParser.ts`.

## Files the NEXT session (Phase 6A) will need from this one
- **Stored e-Invoice columns on `vouchers` table (and `Voucher` type):**
  - `irn` (`Voucher.irn`) — 64-character Invoice Reference Number
  - `irn_ack_no` (`Voucher.irnAckNo`) — IRP Acknowledgement Number
  - `irn_ack_date` (`Voucher.irnAckDate`) — IRP Acknowledgement Date/Timestamp
  - `irn_qr_code` (`Voucher.irnQrCode`) — Digitally signed QR JWT string (used in Phase 6B)
  - `einvoice_status` (`'PENDING' | 'WAITING' | 'DONE' | 'PROBLEMS' | 'CANCELLED'`)
  - `irn_cancelled_at`, `irn_cancel_reason`, `irn_cancel_code`
- `electron/migrations/053_einvoice_irn_cancellation.sql`
- `CHANGES.md` (this file)

## Suggested one-line commit message
```bash
git commit -m "feat(5b): add NIC IRP result import, portal upload guide, IRN edit locks, and 24h IRN cancellation"
```
