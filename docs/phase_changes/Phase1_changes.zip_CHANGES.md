# LekhaPro Phase 1 changes (COMPLETE, final)

This zip REPLACES the earlier partial Phase 1 zip. It contains all earlier Phase 1 files plus the finishing work.

## What changed (plain English)
1. F8 always opens Sales; Columnar, Voucher Types, Costing column, Movement Matrix and Stock Journal have their own keys (earlier Phase 1 work, unchanged).
2. F4 to F7 and Alt+F5 are now registered report keys. KeyboardManager no longer secretly changes what they mean.
3. A new voucher of a type whose feature is off is refused with a clear message when saved from a screen. Old vouchers still open, print and cancel.
4. New labels are in Hindi and Kannada; the "Turn on in Features" list uses them.
5. The 2 unused-variable warnings in VoucherTypeBar.tsx are fixed.

## Self-audit
| Requirement | Status | Evidence |
|---|---|---|
| F8 = Sales everywhere | DONE (code) | tests/shortcutClashes.test.ts; not click-tested |
| Columnar etc. on own keys | DONE (code) | same test |
| F4-F7, Alt+F5 report modes registered, no hidden override | DONE (code) | REPORT_MODE_SHORTCUTS, useReportEvents, test "KeyboardManager no longer reuses..." ; not click-tested |
| Clash test fails on unplanned reuse | DONE (code) | 4 new tests in shortcutClashes.test.ts |
| Feature switch enforced on save | DONE (code) | electron/engine/vouchers/voucherFeatureGate.ts, called in ipcHandlers.ts; truth-table tests added |
| Old vouchers still editable/cancellable | DONE (code) | truth-table test "an old voucher ..." |
| Hindi and Kannada labels | DONE | src/i18n/phrases/hi_phase1.ts, kn_phase1.ts, tests/phase1Translations.test.ts |
| Unused variables | DONE | VoucherTypeBar.tsx |

## IMPORTANT: nothing was run
This session had no node_modules and no network, so I could NOT run typecheck or any test. I re-read every edit by eye only. Please run on your PC:
`npm run typecheck`
`npx vitest run tests/shortcutClashes.test.ts tests/voucherTypeTruthTable.test.ts tests/phase1Translations.test.ts --reporter=dot`
Paste any failures to me and I will fix them.

## Manual click-test
1. Open Trial Balance, press F4: Group view; F5: Ledger view; F6: Monthly view (where supported).
2. Open Stock Summary, press F7: average rate column toggles. Press F4 on a screen that has no Group view (for example Day Book): Contra voucher opens.
3. On the home screen press F4: Contra opens. In a voucher press F10, pick Stock Journal with Inventory off, click "Turn on in Features": it turns on and opens.
4. Switch Inventory off in Features (F11), then try to save a new Stock Journal: message "Turn on ... in Features (F11)..." and nothing saves.
5. Open an older Stock Journal while Inventory is off: it opens, prints and cancels.
6. Switch language to Hindi or Kannada, press F10: the new labels show in that language.

## Files touched (new or changed since the partial zip)
New: electron/engine/vouchers/voucherFeatureGate.ts, src/i18n/phrases/hi_phase1.ts, kn_phase1.ts, tests/phase1Translations.test.ts.
Changed: src/shortcuts/shortcutTypes.ts, shortcutMap.ts, shortcutDefinitions.ts, phase1ShortcutDefinitions.ts; src/hooks/useTabState.ts; src/components/common/KeyboardManager.tsx; src/components/reports/StockSummaryView.tsx; src/components/vouchers/VoucherTypeSwitcherModal.tsx, VoucherTypeBar.tsx; src/i18n/phrases/index.ts; electron/db/ipcHandlers.ts; tests/shortcutClashes.test.ts, voucherTypeTruthTable.test.ts; docs/DECISIONS.md.
(Plus all files from the earlier partial Phase 1 zip.)

## NOT DONE / Carry-over
- Not run: typecheck, tests, build, lint (see above).
- The feature check is on the screen save path only. The dbWorker postVoucher route and internal posting (Tally import, recurring, proposals) are not gated on purpose.
- Reports other than the six that use useReportEvents (for example GST Summary) now pass F4-F7 to vouchers instead of doing nothing.
- Hindi/Kannada wording needs native review.
- Pre-existing failures I did not touch: 29 lint errors in other files, check:syntax on tests/phase2aDesignSystemAndUi.test.ts, check:no-silent-catch on splitCompanyEngine.ts.

## Remove: none. UNVERIFIED rules: none (no tax rules touched).
## Files a later phase needs from this one
src/shortcuts/phase1ShortcutDefinitions.ts, src/shared/voucherTypeFeatures.ts, electron/engine/vouchers/voucherFeatureGate.ts, tests/shortcutClashes.test.ts, tests/voucherTypeTruthTable.test.ts.
## Commit message
Phase 1 complete: registered report view keys, feature-switch check on save, Hindi/Kannada labels
