# Phase 4B Index — Master Plan for Coding Agent & Modular Add-On Core (`Phase_4B_Master_Plan_and_Addon_Core.zip`)

## Included Files (All Code Files Strictly < 300 Lines)
1. `PHASE_4B_INDEX.md` — Manifest and coding-agent verification commands for Phase 4B.
2. `docs/01_Master_Plan_for_Coding_Agent.md` — Complete architectural Master Plan covering Section 2.1 Working Rules, Part A (UI/UX, Keyboard Focus Zones, Space-Mark Model, Discount & GST, Typed Exports, Path Picker, Voice & Scan), Part D (Modular Add-On `ModuleManifest` + 21 Uncalled Backend Operations Triage), Part E (Ripple Matrix, Dependency Order, Work Items, Phased Plan & Owner Acceptance Checklist), Part F pointer, and the full **Questions for the Owner** register.
3. `src/shared/moduleManifest.ts` — Versioned `ModuleManifest` declarative schema (`menuItems`, `reports`, `voucherFields`, `dashboardCards`, `settingsPanels`, `shortcuts`, `exportTemplates`, `printTemplates`, `permissions`, `translations`).
4. `electron/engine/modules/moduleRegistry.ts` — SQLite-backed Module Registry & Lifecycle Engine (`registerModule`, `listActiveModulesForCompany`, `setModuleEnabled`, `recordModuleError` auto-disabling after 3 consecutive errors, and read-only / `postVoucher` permission guard).
5. `src/components/modules/ModuleSlotRenderer.tsx` — Core slot renderer mounting declared module dashboard cards, settings panels, and menu entries inside per-module `<ErrorBoundary>` using shared UI primitives.
6. `tests/phase4bModuleManifestAndPlan.test.ts` — Vitest suite verifying `ModuleManifest` validation, entity/feature filtering, write-permission boundaries, and 3-failure auto-disable safety.

## Verification Commands for Coding Agent
- `npx vitest run tests/phase4bModuleManifestAndPlan.test.ts`
- `npm run check:colors`
- `npm run check:wording`
- `npm run typecheck`
