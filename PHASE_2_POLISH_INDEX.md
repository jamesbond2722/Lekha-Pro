# Release Polish Phase 2 — Compressed Filter-Proof Excel, Clean PDF, GST Tie-Out, Statutory Packs, Fixed Assets WDV & Industry Hints (`Release_Polish_Phase2_Exports_GST_FixedAssets_Settings.zip`)

## Included Files
1. `PHASE_2_POLISH_INDEX.md` — Manifest and verification commands for Release Polish Phase 2.
2. `src/utils/xlsxStylesAndZip.ts` — Adds ZIP `DEFLATE` compression (`deflate-raw` via Web `CompressionStream` / Node `zlib`), Shared Strings support, and Style 20 (subtle muted wrapped Date/Type/Vch No on child rows).
3. `src/utils/xlsxWriter.ts` — Adds `xl/sharedStrings.xml` deduplication (cuts raw XML 60–75%), `=SUBTOTAL(9, ...)` live formulas on Grand Totals so filtered Excel views auto-recalculate, and `buildCompressedXlsxWorkbookBytesAsync` (typically shrinks 4–5 MB exports down to ~200–400 KB).
4. `src/shared/registerExportBuilders.ts` — Populates `Date`, `Vch Type`, and `Vch No` on every voucher row (header, Dr/Cr child, GST Breakup, Narration) so Excel AutoFilter keeps all line items intact, and formats side cleanly as `Dr | Name` (fixing `"Dr Dr Sanjay"`).
5. `src/utils/customExportEngine.ts` — Uses async DEFLATE-compressed `.xlsx` generation and hides the export modal + waits 2 animation frames before invoking `electronAPI.savePdf()` so the `"Exporting..."` modal never prints into PDFs.
6. `src/index.css` & `src/components/reports/DayBookView.tsx` — Adds lean `@media print` rules hiding `[role="dialog"]`, `[aria-modal="true"]`, and the `ACTIONS` column, and preventing scroll-container clipping in multi-page PDFs.
7. `src/components/gst/GstTieOutExplainerCard.tsx` — Fixes literal `\u00B7` rendering to `·`, explains where **Books** vs **GSTR** figures come from (including GSTR-2B ITC), and enables click-to-drill on `Breach` rows.
8. `src/components/statutory/HsnAndStatutoryPacksPanel.tsx` — Mounts the one-file signed `.lekhapack` updater (`StatutoryUpdatesContainer`) directly at the top of `GST Returns -> HSN & Statutory Packs`.
9. `src/components/fixedAssets/FixedAssetScheduleContainer.tsx` & `src/components/tax/TaxCenterFixedAssetsTab.tsx` — Auto-fetches Balance Sheet fixed-asset ledgers inside Tax Center and asks **"Is your Opening WDV in Books the same as Opening WDV as per Income Tax?"**, supporting either synced Books/IT opening WDV or separate editable Income-Tax Opening WDV per block.
10. `src/shared/industryRecommendations.ts` & `src/components/features/ConfigureView.tsx` — Adds `(Recommended · Industry Standard)` badges and concise plain-English explanations across Settings (Stock Valuation, Round-Off, Negative Stock, Depreciation, Blocked ITC).
11. `tests/releasePolishPhase2.test.ts` — Automated Vitest suite verifying Shared Strings + DEFLATE compression, filter-proof rows, `=SUBTOTAL(9,...)`, `Dr | Name`, PDF modal hiding, Books vs. IT WDV prompt, and industry recommendations.

## Verification Commands
- `npx vitest run tests/releasePolishPhase2.test.ts`
- `npm run typecheck`
