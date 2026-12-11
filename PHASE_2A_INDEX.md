# Phase 2A Index — Design System, Semantic Tokens & Shared UI Primitives (`Phase_2A_Design_System_and_Shared_UI.zip`)

## Included Files (All Code Files Strictly < 300 Lines)
1. `PHASE_2A_INDEX.md` — Manifest, token contracts, and verification commands for Phase 2A.
2. `src/theme/themes.css` — All 5 themes (`ledger-light`, `paper`, `midnight`, `graphite`, `high-contrast`) with semantic hover, selected, 4-colour Space-mark tokens, row-density variables, and flat elevation rules.
3. `tailwind.config.js` — Dense accounting type scale (`11px`–`22px`), semantic row/mark colour utilities, and tabular numeric font configuration.
4. `src/index.css` — Slashed-zero tabular numeral styles (`.lp-num`, `.lp-drcr`), Indic script (`en`/`hi`/`kn`) line-height rules, flat panel classes, and reduced-motion support.
5. `src/services/notificationStore.ts` — Reactive Toast & Notification History store persisted in SQLite `app_settings` (zero `localStorage`).
6. `src/components/ui/Button.tsx` — Standardised semantic button primitive with optional `<Keycap />`.
7. `src/components/ui/Keycap.tsx` — Keyboard shortcut keycap badge with `Alt`-hold hint emphasis (`PL4`).
8. `src/components/ui/SegmentedControl.tsx` — Keyboard-accessible segmented toggle (`Summary | Detailed`, `Vouchers | Monthly`, `Compact | Comfortable`).
9. `src/components/ui/Toolbar.tsx` — Unified register/report toolbar container.
10. `src/components/ui/StatusChip.tsx` — Semantic status chip across all 5 themes.
11. `src/components/ui/PopoverMenu.tsx` — Accessible floating action/export menu with keyboard navigation.
12. `src/components/ui/DataTable.tsx` — High-density accounting table primitive supporting compact/comfortable density, sticky header, tabular numbers, and 4-colour Space-mark highlights.
13. `src/components/ui/ToastContainer.tsx` — Live toast stack and Notification History popover (`F5`).
14. `src/components/ui/EmptyState.tsx` — Shared empty-state component with primary shortcut action and Help link (`F5`).
15. `src/components/ui/Skeleton.tsx` — Reduced-motion-safe skeleton placeholder (`PL6`).
16. `src/components/ui/index.ts` — Barrel export for `src/components/ui/*`.
17. `src/components/layout/GatewayViewRouter.tsx` — Extracted view router wrapping every screen tab in `<ErrorBoundary scope="tab">` (`F8.1` / `F4.1`).
18. `src/components/layout/GatewayLayout.tsx` — Refactored shell (`198` lines, under `300`-line limit) integrating `<ToastContainer />` and `<GatewayViewRouter />`.
19. `tests/phase2aDesignSystemAndUi.test.ts` — Vitest unit tests verifying theme tokens, zero hard-coded colours in `src/components/ui/`, SQLite toast history persistence, and zero `localStorage` usage.

## Verification Commands for Coding Agent
- `npx vitest run tests/themeTokens.test.ts tests/phase2aDesignSystemAndUi.test.ts`
- `npm run check:colors`
- `npm run check:wording`
- `npm run typecheck`
