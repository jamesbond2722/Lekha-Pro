# Phase 5A Index — One-File Statutory Master Update System (`Phase_5A_Statutory_Master_Engine.zip`)

## Included Files (All Code Files Strictly < 300 Lines)
1. `PHASE_5A_INDEX.md` — Manifest and coding-agent verification commands for Phase 5A.
2. `docs/02_Statutory_Master_Design.md` — Complete Part B architecture: upgrading the Batch 4 pack importer into the unified Statutory Master Register, effective-dating rules, Mermaid linkage diagram, offline `node:crypto` signing flow, preview/conflict handling, auto-backup & rollback, and test plan.
3. `electron/migrations/044_statutory_master.sql` — Additive SQLite migration (`user_version = 44`) creating `statutory_master`, `statutory_pack_releases`, and `statutory_pack_rollback_snapshots`.
4. `electron/engine/statutory/statutoryMasterEngine.ts` — Single source of truth `getStatutoryValue(key, onDate)` engine, user-override setter, and `"Check my data against new rule"` scanner (`245` lines).
5. `electron/engine/statutory/lekhapackVerifier.ts` — Offline cryptographic signature (`node:crypto` Ed25519) and SHA-256 integrity verifier rejecting unsigned, tampered, or out-of-order `.lekhapack` bundles (`138` lines).
6. `electron/engine/statutory/lekhapackImporter.ts` — Preview diff engine (showing before/after values and linked screens/reports), conflict resolver, transactional applier with rollback snapshot & `audit_log` entry, and one-click rollback (`238` lines).
7. `src/components/statutory/StatutoryUpdatesView.tsx` — `Gateway ▸ Statutory Updates` screen featuring current version status, drag-and-drop `.lekhapack` upload, Before/After preview table, user-override conflict toggles, one-click Rollback, and rule-compliance check (`242` lines).
8. `tests/phase5aStatutoryMasterEngine.test.ts` — Vitest suite verifying effective-dated voucher lookups, Ed25519 signature verification & tamper rejection, user-override preservation, one-click rollback, and data-vs-rule checks (`148` lines).

## Verification Commands for Coding Agent
- `npx vitest run tests/phase5aStatutoryMasterEngine.test.ts`
- `npm run check:colors`
- `npm run check:wording`
- `npm run typecheck`
