# LekhaPro Phase 10B — Master Documentation Update & Combined Carry-Over / UNVERIFIED Register

## What changed (plain English)
1. Updated all seven project reference documents (`docs/GLOSSARY.md`, `docs/FEATURE_TRUTH_TABLE.md`, `docs/CURRENT_STATE.md`, `docs/PROGRESS.md`, `docs/BACKLOG.md`, `docs/DECISIONS.md`, and `docs/SCHEMA.md`) to reflect every feature and migration (`050`–`057`) built across V3 Phases 1 through 10A.
2. Followed the strict honesty rule: every V3 phase is marked **Code Built (PC verification pending)** with its exact test file names — never claimed as PASSED without pasted local command output.
3. Compiled the complete, grouped **Combined Carry-over & UNVERIFIED Register** below covering every phase from Phase 1 to Phase 10A so nothing is lost before the Integration session.

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| `docs/GLOSSARY.md`, `FEATURE_TRUTH_TABLE.md`, `CURRENT_STATE.md`, `PROGRESS.md`, `BACKLOG.md`, `DECISIONS.md`, `SCHEMA.md` updated | DONE | All 7 docs packaged inside `LekhaPro_Phase10B_changes.zip` |
| Honesty rule observed (no unverified PASSED claims) | DONE | All V3 entries marked "Code Built (PC verification pending)" with test filenames |
| Combined Carry-over & UNVERIFIED register grouped by phase | DONE | Sections below |

---

## Combined Carry-Over Items (Grouped by Phase)
- **Phase 1:** Local PC execution of typecheck/tests/build/lint pending; `dbWorker` internal posting (Tally import/recurring/proposals) intentionally not gated by UI feature switches.
- **Phase 2:** Valuation/Ageing/Orders remain reachable via Go To; `Movement Analysis` slot (deferred in Phase 2) was **completed in Phase 9B**.
- **Phase 3A–3D:** E-Invoice Center & E-Way Bill Center hub entries (deferred as 3E) were **completed in Phases 5A & 7A-3**; `Company Features (F11)` remains reachable via F11/Gateway; non-sidebar tour anchors (topbar/search/help) do not highlight DOM elements beyond sidebar anchors.
- **Phases 4A-1 through 6B (e-Invoice):** All sequential sub-phase carry-overs were completed through Phase 6B; local PC `npm run typecheck` and Vitest runs pending.
- **Phases 7A-1 through 7B-1 (E-Way Bill):** All sequential sub-phase carry-overs were completed through Phase 7B-1; local PC test runs pending.
- **Phase 7B-2 (E-Way Bill Expiry & Print):** **Not built (intentionally deferred):** Extension Request JSON and Consolidated E-Way Bill (CEWB) JSON, because their exact NIC portal offline JSON schemas were not confirmed with live portal samples.
- **Phases 8A–9B (Period Buckets, Change View & Analyses):** All sub-phase carry-overs completed through Phase 9B; local PC test runs and `[Benchmark 8A]` / `[Benchmark 9B]` timing captures pending.
- **Phase 10A (Tour, Help & Glossary):** Complete in code; local PC test run pending.

---

## Combined UNVERIFIED Statutory / Portal Rules (Grouped by Phase)
- **Phase 4A-1 (`docs/EINVOICE_RULES.md`):** Whether the 30-day IRP reporting window (effective 1 April 2025 for AATO >= ₹10 Cr) has been extended to ₹5 Cr–₹10 Cr taxpayers is marked `UNVERIFIED` and configurable via `gst_thresholds`.
- **Phase 5A (`docs/EINVOICE_RULES.md`):** NIC IRP bulk upload limits (`EINVOICE_BULK_MAX_BYTES = 2,000,000`, `EINVOICE_BULK_MAX_INVOICES = 1,000`) are marked `UNVERIFIED` across all 6 IRP portals and configurable in `gst_thresholds`.
- **Phase 5B (`docs/EINVOICE_RULES.md`):** Column header variations across private IRP mirrors in Excel/CSV result downloads are marked `UNVERIFIED` (handled via flexible alias matching).
- **Phase 7A-1 (`docs/EWAY_RULES.md`):** Per-state intra-state E-Way Bill thresholds (`EWAY_INTRASTATE_STATE_<CODE>_PAISE`) and extension rules are marked `UNVERIFIED` and editable in `gst_thresholds`.
- **Phase 7A-2 (`docs/EWAY_RULES.md`):** NIC Form `EWB-01` bulk JSON version (`1.0.1118`) and optional field edge variants are marked `UNVERIFIED` (no live portal-accepted sample attached).
- **Phase 7A-3 (`docs/EWAY_RULES.md`):** `EWAY_BULK_MAX_BYTES` (`2,000,000`) and `EWAY_BULK_MAX_BILLS` (`250`) are marked `UNVERIFIED` and configurable in `gst_thresholds`.
- **Phase 7B-1 (`docs/EWAY_RULES.md`):** E-Way portal result column names and Part-B vehicle update JSON field variants are marked `UNVERIFIED` (no live portal result file attached).
- **Phase 7B-2 (`docs/EWAY_RULES.md`):** Extension Request JSON and Consolidated E-Way Bill JSON schemas remain unconfirmed and are not built.

---

## Files touched and why
- `docs/GLOSSARY.md` (updated): Added Phase 10A GST/E-Invoice/E-Way/Analysis glossary table.
- `docs/FEATURE_TRUTH_TABLE.md` (updated): Added V3 Phases 1–10A feature rows with test file proof.
- `docs/CURRENT_STATE.md` (updated): Recorded schema v57 and implemented V3 modules.
- `docs/PROGRESS.md` (updated): Added V3 Phases 1–10B progress rows honestly marked pending PC verification.
- `docs/BACKLOG.md` (updated): Recorded deferred E-Way Extension/CEWB schemas & live portal sample verification items.
- `docs/DECISIONS.md` (updated): Documented V3 architectural decisions (zero placeholders, IST expiry, SQLite Change View persistence, new shortcuts).
- `docs/SCHEMA.md` (updated): Documented Migrations `050`–`057` (`PRAGMA user_version = 57`).
- `CHANGES.md` (new): Combined Carry-over & `UNVERIFIED` register across all phases.

## Next Step: Run the Integration Session
1. Extract all phase zips in order (`7A-2` → `7A-3` → `7B-1` → `7B-2` → `8B` → `8C` → `9A` → `9B` → `10A` → `10B`) onto your `LekhaPro_Phase1_to_7A1_Complete` project tree on your PC.
2. Run on your PC:
   - `npm run typecheck`
   - `npm run test`
   - `npm run build`
   - `npm run lint`
   - `npm run check`
3. Start the **Integration** session with your full project zip and your pasted local command outputs (especially any failing lines vs your baseline) so we can verify migrations, conflicts, orphans, and every end-to-end journey.

## Suggested one-line commit message
```bash
git commit -m "docs(10b): update master docs to schema v57 and publish combined carry-over and UNVERIFIED register"
```
