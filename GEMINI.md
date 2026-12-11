# LekhaPro — Development & Verification Rules

## 1. Fast Per-Phase Verification (Default)
During individual phase builds or bug fixes, **NEVER** run the full Vitest suite (`npm test`), Playwright E2E suite (`npm run test:e2e`), or full production/NSIS build (`npm run build` / `npm run dist`).
Verify every phase strictly with:
1. `npx vitest run <only-the-new-or-edited-phase-test-file>`
2. `npm run typecheck` (or `npx tsc --noEmit`)

## 2. Zero-Regression Protection
- Never alter completed SQLite schemas, migration version numbers, double-entry ledger logic (`Total Debit == Total Credit`), or Tally shortcut bindings (`src/shortcuts/shortcutMap.ts`) from earlier phases unless explicitly required by the current phase.
- Keep all money in integer paise and quantities in integer `qty_milli`.
- Keep every file under 300 lines (split helpers before adding features).

## 3. Automatic Final Release Gate
As soon as all pending phases in the roadmap/checklist are completed (or when the user says `"final release check"`), run the complete end-to-end verification **once**:
1. `npm run typecheck` (`tsc --noEmit && tsc -p tsconfig.electron.json --noEmit`)
2. Full Vitest suite (`npm test`) — fix any regression immediately if a single test fails
3. Full production build (`npm run build`) and Windows NSIS installer build (`npm run dist`)

## 4. Execution Discipline
- Keep phase summaries concise (under 5 bullet points) and in plain English for an accountant.
- Avoid redundant terminal polling loops; let background commands notify on completion.
- Stop immediately once the current phase's targeted test file(s) and typecheck pass.
