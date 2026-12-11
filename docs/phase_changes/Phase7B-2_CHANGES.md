# LekhaPro Phase 7B-2 Changes — E-Way Bill IST Expiry Tracker, Reminders, Dashboard Widget & Print Validity

## What changed (plain English)
1. Built `src/shared/ewayExpiryTracker.ts` to compute CGST Rule 138(10) E-Way Bill validity strictly in Indian Standard Time (`UTC+05:30`) using configurable `200 km/day` (normal) and `20 km/day` (ODC) rules, producing plain-English `"Expiring in N hours"` and `"Expired N hours ago"` reminders.
2. Wired the IST expiry tracker into `ewayCenterQueue.ts`, `EwayCenterTable.tsx`, and `EwayCenterView.tsx` so the **Expiring soon** and **Expired** tabs and top alert banner work automatically even when validity is calculated from distance.
3. Added `DashboardEwayWidget.tsx` to the Home screen (`DashboardView.tsx`) showing clear IST expiry alerts (`none`, `soon`, `expired`) that jump straight to **E-Way Bill Center** on click or Enter.
4. Added E-Way Bill validity (`Valid Upto ... IST`) to both the read-only voucher viewer (`ReadOnlyVoucherView.tsx` + `VoucherView.tsx`) and A4 tax invoice print header (`InvoicePartyAndMetaHeader.tsx`).
5. Explicitly recorded Extension request JSON and Consolidated E-Way Bill JSON as **NOT BUILT** (unconfirmed portal schemas) in `docs/EWAY_RULES.md`, and added Vitest tests (`tests/phase7b2EwayExpiryAndWidget.test.ts`).

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| IST expiry tracker using Rule 138(10) & `"Expiring in N hours"` reminders on Center | DONE (code) | `src/shared/ewayExpiryTracker.ts`, `ewayCenterQueue.ts`, `EwayCenterView.tsx` |
| Dashboard widget with `none`, `soon`, and `expired` states | DONE (code) | `src/components/dashboard/DashboardEwayWidget.tsx`, `DashboardView.tsx` |
| Extension request JSON & Consolidated E-Way Bill JSON | NOT BUILT (schema unconfirmed) | Explicitly stated in `docs/EWAY_RULES.md` per V3 prompt rule |
| Print & Voucher View show E-Way Bill number and validity | DONE (code) | `InvoicePartyAndMetaHeader.tsx`, `ReadOnlyVoucherView.tsx`, `VoucherView.tsx` |
| No new migration needed (uses `eway_valid_upto` from Migration 056) | DONE | Covered by backup/restore from Phase 7A-3 |
| All created/modified files <= 300 lines, semantic tokens only, zero `localStorage` | DONE | Verified by automated script before zipping |
| `npm run typecheck` & Vitest execution | NOT RUN IN SANDBOX | Python-only sandbox; run commands below on PC |

## Files touched and why
- `src/shared/ewayExpiryTracker.ts` (new): Rule 138(10) IST validity maths, reminder labels, and dashboard summary classifier.
- `electron/engine/gst/ewayCenterQueue.ts` (updated): Uses IST expiry tracker & `gst_thresholds` km/day limits for `active`, `expiring_soon`, and `expired` tabs.
- `src/components/gst/EwayCenterTable.tsx` & `EwayCenterView.tsx` (updated): Displays IST expiry reminder labels and top alert banner.
- `src/components/dashboard/DashboardEwayWidget.tsx` (new) & `DashboardView.tsx` (updated): Adds E-Way Bill validity alert widget to the Home dashboard.
- `src/components/print/InvoicePartyAndMetaHeader.tsx`, `src/components/vouchers/ReadOnlyVoucherView.tsx`, `src/components/vouchers/VoucherView.tsx` (updated): Shows E-Way Bill number and `Valid Upto` IST timestamp on voucher display and print.
- `docs/EWAY_RULES.md` (updated): Documents IST expiry rules and explicitly notes Extension & Consolidated EWB JSON as not built due to unconfirmed schemas.
- `tests/phase7b2EwayExpiryAndWidget.test.ts` (new): Vitest tests for midnight/timezone maths, tab membership, and dashboard widget states.

## Click steps on your PC
1. Apply `LekhaPro_Phase7A-2_changes.zip`, `LekhaPro_Phase7A-3_changes.zip`, and `LekhaPro_Phase7B-1_changes.zip` first (if not already applied), then extract `LekhaPro_Phase7B-2_changes.zip` into your LekhaPro project root.
2. Run `npm run typecheck` and `npx vitest run --reporter=dot tests/phase7b2EwayExpiryAndWidget.test.ts`.
3. Open **Home** (Dashboard) with an invoice whose E-Way Bill expires within 24 hours — confirm the **E-Way Bill Validity Tracker (IST)** card shows the `"Expiring in N hours"` warning and opens **E-Way Bill Center** when clicked.
4. Open **E-Way Bill Center** (`Alt+W`) and confirm the top IST alert banner and **Expiring soon** / **Expired** tabs show accurate countdowns.
5. Open a voucher with an E-Way Bill in Read-Only view and Print Preview — confirm both show the **E-Way Bill No.** and **Valid Upto (IST)**.

## Command outputs
- Not executed in this environment (Python-only sandbox without Node/Vitest). Run on your PC:
  - `npm run typecheck`
  - `npx vitest run --reporter=dot tests/phase7b2EwayExpiryAndWidget.test.ts`

## NOT DONE and Carry-over
- **Not built (unconfirmed schemas):** Extension request JSON and Consolidated E-Way Bill JSON (per V3 instructions, omitted because official NIC JSON schemas were not confirmed with live portal samples).
- **Next Phase (Phase 8B):** Reusable **Change View** control + clickable SVG chart for **Ledger Monthly Summary**.

## Remove these
- None.

## UNVERIFIED rules
- Extension request JSON and Consolidated E-Way Bill JSON remain unconfirmed and are not built.

## Files the NEXT session (Phase 8B) will need from this one
- None (Phase 8B builds on Phase 8A's period bucket engine).

## Suggested one-line commit message
```bash
git commit -m "feat(7b-2): add IST E-Way Bill expiry tracker, dashboard reminders, and print/view validity"
```
