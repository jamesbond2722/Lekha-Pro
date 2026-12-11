# LekhaPro: Ideas & Enhancements Backlog

New feature ideas and non-immediate improvements are parked here during phase development.

---

- [x] Barcode / QR Code hardware scanner integration in Sales vouchers (`src/utils/barcodeScannerHandler.ts`)
- [x] Auto-backup to Google Drive / OneDrive optional cloud sync plugin (`src/utils/cloudSyncHelper.ts`)
- [x] Multi-lingual invoice printing (Hindi, Marathi, Gujarati, Tamil) (`src/utils/regionalInvoiceTranslations.ts`)
- [x] SMS / WhatsApp notification dispatch on invoice creation (`src/utils/voucherShareHelper.ts`)
- [x] Bank reconciliation statement (BRS) auto-matching from MT940 / Excel / CSV bank statements (`src/utils/bankStatementMatcher.ts`)

- [ ] Confirm live NIC portal JSON schemas for E-Way Bill **Extension Request** and **Consolidated E-Way Bill (CEWB)** before building them (deferred from Phase 7B-2).
- [ ] Verify live portal-accepted E-Way Bill Part-A, Part-B, and portal result export files against `ewayJsonValidator.ts`, `ewayPartBEngine.ts`, and `ewayResultParser.ts` (marked `UNVERIFIED`).
- [ ] Run full local PC test suite (`npm run test`, `npm run build`, `npm run lint`, `npm run check`) and complete the final **Integration** session.
