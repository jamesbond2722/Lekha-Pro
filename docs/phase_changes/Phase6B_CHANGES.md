# LekhaPro Phase 6B Changes — QR Rendering, IRN Pending/Cancelled Marks, PDF Fonts & Thermal QR

## What changed (plain English)
1. **QR Matrix & Rendering (`src/utils/qrCodeSvg.tsx`, `InvoicePartyAndMetaHeader.tsx`, `ThermalReceiptPrint.tsx`):** Upgraded `buildQrMatrix` / `QrCodeSvg` to support ISO/IEC 18004 Versions 1–10 with a 4-module quiet zone, rendered the QR code in `InvoicePartyAndMetaHeader` from `irnQrCode` (falling back to `irn` if `irnQrCode` is absent), and added the e-Invoice QR block onto thermal POS receipts (`ThermalReceiptPrint.tsx`) whenever an IRN or `irnQrCode` is present.
2. **IRN Pending & Cancelled Marks (`InvoicePartyAndMetaHeader.tsx`):** Displays an `IRN pending` badge when an IRN is missing on a non-draft/non-proforma invoice, and renders a bold `CANCELLED` stamp when an IRN/invoice is cancelled.
3. **Warn vs Block Print Policy (`invoiceOutputConfig.ts`, `einvoicePrintPolicy.ts`, `TaxInvoicePrint.tsx`, `ConfigurePrintingSection.tsx`):** Added `irnMissingPrintMode` (`WARN` default vs `BLOCK`) persisted in SQLite print/app settings so final A4 printing and PDF export warn or block when a mandatory IRN is missing while leaving drafts/proforma unaffected.
4. **PDF Font Embedding (`src/utils/invoicePdfHelper.ts`):** Passes embedded font CSS rules (`embedFonts: true`) into `electronAPI.savePdf` so Indian-language characters and `₹` render reliably in PDF output.
5. **Tests (`tests/phase6bEinvoiceQrAndPdf.test.tsx`):** Verifies round-trip QR encoding and decoding with `jsqr`, `IRN pending` and `CANCELLED` marks, `WARN` vs `BLOCK` print enforcement, thermal QR rendering, and `savePdf` font embedding arguments.

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| QR rendered from stored `irnQrCode` & decoded back via `jsqr` | DONE (code) | `src/utils/qrCodeSvg.tsx`, `InvoicePartyAndMetaHeader.tsx`, `tests/phase6bEinvoiceQrAndPdf.test.tsx` |
| `IRN pending` & `CANCELLED` marks; `WARN` vs `BLOCK` setting; drafts/proforma unaffected | DONE (code) | `InvoicePartyAndMetaHeader.tsx`, `einvoicePrintPolicy.ts`, `TaxInvoicePrint.tsx`, `ConfigurePrintingSection.tsx` |
| PDF font embedding & thermal B2C receipt QR | DONE (code) | `src/utils/invoicePdfHelper.ts`, `ThermalReceiptPrint.tsx` |
| All files under 300 lines, semantic tokens only, zero new libraries | DONE | Verified line counts across all 10 files (max 299 lines) and 0 hard-coded colours |
| Typecheck & Vitest execution | NOT RUN IN SANDBOX | Python-only sandbox has no Node/Vitest; run commands below on PC |

## Files touched and why
- `src/utils/qrCodeSvg.tsx` (updated): expands QR matrix support to Versions 1–10 with quiet zone and print contrast.
- `src/components/print/InvoicePartyAndMetaHeader.tsx` (updated): renders QR from `irnQrCode` plus `IRN pending` and `CANCELLED` markers.
- `src/components/print/einvoicePrintPolicy.ts` (new): evaluates whether IRN is required for a voucher before printing/PDF export.
- `src/components/print/invoiceOutputConfig.ts` & `src/components/print/TaxInvoicePrint.tsx` & `src/components/features/ConfigurePrintingSection.tsx` (updated): persists and enforces `irnMissingPrintMode` (`WARN` vs `BLOCK`).
- `src/utils/invoicePdfHelper.ts` (updated): forwards embedded font CSS rules to `savePdf`.
- `src/components/print/ThermalReceiptPrint.tsx` (updated): prints e-Invoice QR on thermal receipts when IRN / `irnQrCode` is present.
- `tests/phase6bEinvoiceQrAndPdf.test.tsx` (new): tests QR `jsQR` round-trip decode, pending/cancelled marks, `WARN`/`BLOCK` mode, thermal QR, and PDF font embedding.

## Click steps on your PC
1. Extract `LekhaPro_Phase6B_changes.zip` into your LekhaPro project root.
2. Open an invoice with a stored `irnQrCode` in **A4 Print Preview** and **Thermal Receipt Preview** → confirm the QR image renders cleanly and scans with a QR reader.
3. Open **Configure → Printing & Invoice Options** → test switching **Missing IRN on Mandatory e-Invoice** between `Warn (Allow Print)` and `Block Print / PDF`.

## Command outputs
- Not executed in this environment (Python-only sandbox without Node/Vitest). Run on your PC:
  ```powershell
  npm run typecheck
  npx vitest run --reporter=dot tests/phase6bEinvoiceQrAndPdf.test.tsx
  ```

## NOT DONE and Carry-over
- **Carry-over to Phase 7A-1:** Verified E-Way Bill rules (`docs/EWAY_RULES.md`), editable dated rules including per-state intra-state limits, and E-Way Bill applicability advisor.

## Remove these
- None.

## UNVERIFIED rules
- None.

## Files the NEXT session (Phase 7A-1) will need from this one
- `docs/EINVOICE_RULES.md` & `electron/migrations/050_einvoice_rules_and_exemptions.sql` (editable dated `gst_thresholds` rules table)
- `CHANGES.md` (this file)

## Suggested one-line commit message
```bash
git commit -m "feat(6b): render e-invoice QR code from irnQrCode, add IRN pending/cancelled marks, warn/block print mode, and PDF font embedding"
```
