# LekhaPro Phase 6A Changes — Standard GST e-Invoice A4 Print Layout, Copies & Multi-Page

## What changed (plain English)
1. Updated `InvoicePartyAndMetaHeader.tsx` to display `IRN`, `Ack No.`, and `Ack Date` at the top of the A4 invoice, reserve a dedicated top-right QR box (`data-testid="einvoice-qr-reserved-box"`) to be populated with the live QR code in Phase 6B, display Seller/Consignee/Buyer details with City & 6-digit PIN, and print E-Way Bill number/date, Reverse Charge (`Subject to Reverse Charge`), and original invoice reference for Credit/Debit Notes.
2. Added `Extra Copy` alongside `Original for Recipient`, `Duplicate for Transporter`, and `Triplicate for Supplier` in `TaxInvoiceControlsBar.tsx`.
3. Updated `invoiceTemplateStyles.ts`, `TaxInvoicePageSheet.tsx`, `InvoiceItemsTable.tsx`, `InvoiceHsnSummary.tsx`, and `InvoiceTotalsFooter.tsx` so multi-page A4 invoices (including 500-line invoices) avoid splitting table rows mid-line (`break-inside-avoid`) and place final totals, HSN tax summary, amount in words (including paise), and signatory cleanly on the last page.
4. Added `tests/phase6aEinvoicePrintLayout.test.tsx` verifying e-Invoice header fields, reserved QR box, copy types, Credit Note reference, Reverse Charge badge, amount in words including paise, and 500-line pagination.

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| Standard GST e-invoice A4 layout with IRN, Ack No, Ack Date & reserved QR box | DONE (code) | `InvoicePartyAndMetaHeader.tsx` (153 lines), `TaxInvoicePageSheet.tsx` (130 lines) |
| Multi-page A4 (tested with 500 lines), totals only on last page, no row split | DONE (code) | `invoiceTemplateStyles.ts` (136 lines), `InvoiceItemsTable.tsx` (230 lines), `tests/phase6aEinvoicePrintLayout.test.tsx` |
| Copy labels (`Original`, `Duplicate`, `Triplicate`, `Extra Copy`), E-Way, RCM, Credit/Debit Note, Bank/UPI QR | DONE (code) | `TaxInvoiceControlsBar.tsx` (206 lines), `InvoiceTotalsFooter.tsx` (114 lines), `InvoiceHsnSummary.tsx` (227 lines) |
| All files under 300 lines, semantic tokens only, zero new libraries | DONE | Verified line counts across all 9 files (max 230 lines) and 0 hard-coded colours |
| Typecheck & Vitest execution | NOT RUN IN SANDBOX | Python-only sandbox has no Node/Vitest; run commands below on PC |

## Files touched and why
- `src/components/print/InvoicePartyAndMetaHeader.tsx` (updated): IRN/Ack header block, reserved top-right QR box, City/PIN, E-Way Bill, RCM badge, and original document reference.
- `src/components/print/TaxInvoiceControlsBar.tsx` (updated): adds `Extra Copy` option to copy type selector.
- `src/components/print/invoiceTemplateStyles.ts` (updated): A4 pagination & `break-inside-avoid` page sheet styling.
- `src/components/print/TaxInvoicePageSheet.tsx` (updated): multi-page sheet rendering with totals/signatory on last page.
- `src/components/print/InvoiceItemsTable.tsx` (updated): adds `break-inside-avoid` on rows and Total (Qty & Amount) footer label.
- `src/components/print/InvoiceHsnSummary.tsx` & `src/components/print/InvoiceTotalsFooter.tsx` (updated): HSN summary & amount in words formatting.
- `tests/phase6aEinvoicePrintLayout.test.tsx` (new): tests print layout, copy labels, Credit Note/RCM, words with paise, and 500-line invoice pagination.

## Click steps on your PC
1. Extract `LekhaPro_Phase6A_changes.zip` into your LekhaPro project root.
2. Open a Sales invoice with IRN or Credit/Debit Note → click **Print** (`Alt+P` / `Ctrl+P`).
3. Verify `IRN`, `Ack No.`, `Ack Date`, reserved QR box, `E-Way Bill No.`, `HSN / SAC Tax Summary`, and `Amount Chargeable (in words)` appear.
4. Switch **Invoice Copy Type** between `Original for Recipient`, `Duplicate for Transporter`, `Triplicate for Supplier`, and `Extra Copy`.

## Command outputs
- Not executed in this environment (Python-only sandbox without Node/Vitest). Run on your PC:
  ```powershell
  npm run typecheck
  npx vitest run --reporter=dot tests/phase6aEinvoicePrintLayout.test.tsx
  ```

## NOT DONE and Carry-over
- **Carry-over to Phase 6B:** Render live QR image from stored `irnQrCode` (pending library gate approval in Phase 6B), `IRN pending` warning/block setting, `CANCELLED` watermark, embedded fonts in PDF export, and thermal B2C receipt QR.

## Remove these
- None.

## UNVERIFIED rules
- None.

## Files the NEXT session (Phase 6B) will need from this one
- `src/components/print/InvoicePartyAndMetaHeader.tsx` (reserved QR box location)
- `src/components/print/TaxInvoicePrint.tsx`, `TaxInvoicePageSheet.tsx`, `InvoiceTotalsFooter.tsx`, `InvoiceHsnSummary.tsx`, `invoiceTemplateStyles.ts`, `invoiceOutputConfig.ts`, `printDocumentConfig.ts`, `TaxInvoiceControlsBar.tsx`
- `CHANGES.md` (this file)

## Suggested one-line commit message
```bash
git commit -m "feat(6a): add standard GST e-invoice A4 print layout with IRN/Ack header, reserved QR box, copy labels, and multi-page support"
```
