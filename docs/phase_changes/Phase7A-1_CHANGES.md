# LekhaPro Phase 7A-1 Changes — E-Way Bill Rules Table & Applicability Advisor

## What changed (plain English)
1. Verified E-Way Bill thresholds, exempt goods/movements, validity rules, and bulk schema in `docs/EWAY_RULES.md` (with `UNVERIFIED` markers on unconfirmed state/extension patches).
2. Added Migration `054_eway_state_thresholds_and_validity.sql` (`PRAGMA user_version = 54`) seeding per-state intra-state thresholds and validity distance-per-day rules into the editable `gst_thresholds` table.
3. Built `electron/engine/gst/ewayApplicabilityAdvisor.ts` (`evaluateEwayApplicability`, `adviseEwayForCompany`, `resolveEwayThresholdPaise`) and wired `gst:adviseEway` in `gstDomainRouter.ts` and `gstService.ts`.
4. Added `tests/phase7a1EwayAdvisor.test.ts` covering per-state intra-state limits, rule updates, all movement scenarios, exempt goods, below-threshold generation, and blocked states.

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| Verified E-Way Bill rules documented in `docs/EWAY_RULES.md` | DONE | `docs/EWAY_RULES.md` |
| Per-state intra-state rules in `gst_thresholds` + migration 054 | DONE (code) | `054_eway_state_thresholds_and_validity.sql`, `ewayApplicabilityAdvisor.ts` |
| Advisor covers all movement scenarios, exempt goods, below-threshold option & blocked | DONE (code) | `electron/engine/gst/ewayApplicabilityAdvisor.ts`, `tests/phase7a1EwayAdvisor.test.ts` |
| All files <= 300 lines, zero hard-coded colours | DONE | Verified line counts and zero raw colours |
| Typecheck & Vitest execution | NOT RUN IN SANDBOX | Python-only sandbox; run `npm run typecheck` and `npx vitest run --reporter=dot tests/phase7a1EwayAdvisor.test.ts` on PC |

## Files touched and why
- `docs/EWAY_RULES.md` (new): E-Way Bill rules, per-state intra-state notes, exemptions, validity & bulk format.
- `electron/migrations/054_eway_state_thresholds_and_validity.sql` (new): migration `054` seeding E-Way thresholds & validity rules.
- `electron/engine/gst/ewayApplicabilityAdvisor.ts` (new): E-Way Bill applicability advisor engine.
- `electron/db/queries/gstDomainRouter.ts` & `src/services/gstService.ts` (updated): exposes `gst:adviseEway`.
- `tests/phase7a1EwayAdvisor.test.ts` (new): unit & migration tests for Phase 7A-1.

## Click steps on your PC
1. Extract the full project zip (`LekhaPro_Phase1_to_7A1_Complete.zip`) into your LekhaPro project root.
2. Run `npm run typecheck` and `npx vitest run --reporter=dot tests/phase7a1EwayAdvisor.test.ts`.

## Command outputs
- Not executed in this environment (Python-only sandbox without Node/Vitest).

## NOT DONE and Carry-over
- **Carry-over to Phase 7A-2:** Transport details (transporter ID/name, mode, vehicle no/type, doc no/date, explicit non-default distance in km), Part-A JSON builder, readiness checker, validator, and E-Invoice `EwbDtls` link.

## Remove these
- None.

## UNVERIFIED rules
- Per-state intra-state E-Way Bill thresholds and extension rules are marked `UNVERIFIED` in `docs/EWAY_RULES.md` and configurable via `gst_thresholds`.

## Files the NEXT session (Phase 7A-2) will need from this one
- `docs/EWAY_RULES.md`, `electron/migrations/054_eway_state_thresholds_and_validity.sql`, `electron/engine/gst/ewayApplicabilityAdvisor.ts`, and `CHANGES.md`.

## Suggested one-line commit message
```bash
git commit -m "feat(7a-1): add E-Way Bill rules, migration 054 per-state thresholds, and applicability advisor"
```
