# Phase 1B Index — Safety Net, Crash Recovery, Backup Light & Golden Company (`Phase_1B_Safety_Net_and_Recovery.zip`)

## Included Files (All Code Files Strictly < 300 Lines)
1. `PHASE_1B_INDEX.md` — Manifest and coding-agent verification checklist for Phase 1B.
2. `electron/crashReporter.cjs` — Main-process uncaught exception, unhandled rejection & renderer crash handler emitting `app:background-error` (`F4.1` / `F8.1` split from `main.cjs`).
3. `electron/main.cjs` — Refactored main process (`292` lines, under `300`-line limit) wired to `crashReporter.cjs`.
4. `src/components/common/ErrorFallback.tsx` — Theme-aware plain-English error fallback card with Retry, Copy Details, and Support File actions (`F4.1`).
5. `src/components/common/ErrorBoundary.tsx` — App-level and per-tab React `ErrorBoundary` isolating screen crashes (`F4.1`).
6. `src/main.tsx` — Root entry point wrapped in `<ErrorBoundary scope="app">` (`F4.1`).
7. `electron/engine/vouchers/draftRecoveryEngine.ts` — SQLite `app_settings` engine for unposted voucher recovery snapshots without touching voucher series or `audit_log` (`F4.2`).
8. `src/hooks/useDraftRecovery.ts` — Debounced auto-save & crash recovery hook for active voucher forms (`F4.2`).
9. `src/components/vouchers/DraftRecoveryBanner.tsx` — Keyboard-accessible banner offering Restore or Discard on relaunch (`F4.2`).
10. `src/components/layout/BackupSafetyLight.tsx` — Status-bar Data Safety Light (Green/Amber/Red) + 30-day restore-drill reminder (`F4.3`).
11. `src/components/layout/StatusBar.tsx` — Status bar updated with `<BackupSafetyLight />` (`F4.3`).
12. `src/components/modals/ExitConfirmModal.tsx` — Safe exit modal offering **Back up now (Recommended)** when recent work is unbacked-up (`F4.3`).
13. `src/components/vouchers/useVoucherSaveFlow.ts` — Extracted voucher save workflow replacing `window.confirm` with `appConfirm` (`F4.4` / `F8.1`).
14. `src/components/vouchers/useVoucherTypeSwitch.ts` — Extracted voucher-type switch guard replacing `window.confirm` with `appConfirm` (`F4.4` / `F8.1`).
15. `src/components/vouchers/useVoucherForm.ts` — Refactored voucher form hook (`235` lines, under `300`-line limit, zero native pop-ups).
16. `electron/engine/seed/goldenCompanySeed.ts` — Deterministic Golden & Practice Company dataset with documented integer-paise invariants (`D1` / `F7`).
17. `tests/phase1bSafetyAndRecovery.test.ts` — Vitest suite covering SQLite draft recovery, backup light states, native dialog removal, and Golden Company invariants.

## Verification Commands for Coding Agent
- `npx vitest run tests/phase1bSafetyAndRecovery.test.ts`
- `npm run typecheck`
- `npm run check:samples`
