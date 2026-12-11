# Phase 5B Index — Website Statutory Master Register & JSON Schemas (`Phase_5B_Website_Statutory_Register.zip`)

## Included Files (All Code Files Strictly < 300 Lines)
1. `PHASE_5B_INDEX.md` — Manifest and verification commands for Phase 5B.
2. `docs/03_LekhaPro_Statutory_Master_Register.md` — Complete website-team register cataloging every statutory rate, slab, threshold, due date, ITC rule, depreciation rate, and software setting found in the codebase (`file:line`), marked `"HARD-CODED, must move to the register"` and `"needs CA confirmation"`, with sample `.lekhapack` JSON entries.
3. `electron/templates/statutory/statutory_register.template.json` — Bundled default seed template for `statutory_master` covering all 9 statutory & configuration domains.
4. `electron/templates/statutory/statutory_pack.schema.json` — Strict JSON Schema (`draft-07`) for `.lekhapack` website update files (validating header, `en`/`hi`/`kn` release notes, typed entries, SHA-256 checksum, and Ed25519 signature).
5. `tests/phase5bStatutoryRegisterSchema.test.ts` — Vitest suite validating `statutory_register.template.json` against `statutory_pack.schema.json` via `ajv` and asserting completeness across all domains.

## Verification Commands for Coding Agent
- `npx vitest run tests/phase5bStatutoryRegisterSchema.test.ts`
- `npm run check:colors`
- `npm run check:wording`
- `npm run typecheck`
