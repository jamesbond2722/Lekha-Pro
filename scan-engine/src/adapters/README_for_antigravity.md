# Adapters: what to test on real files (Antigravity)

This folder is a thin layer that turns real files into OcrDocument. None of it was run in a cloud session. Antigravity must test on real files, record library versions, speed and memory on the weakest PC, and report back.

## Files

- pdfText.ts — pdf.js (pdfjs-dist). Returns OcrDocument with source `pdf-text`.
- ocr.ts — tesseract.js in a worker. Returns OcrDocument with source `ocr`. Provides `mergeMixed` to combine a text PDF and OCR-only pages into source `mixed`.
- qr.ts — jsQR (or similar). Returns qrPayloads per page.
- fileHash.ts — SHA-256 of file bytes as lower-case hex.

## What to test (test plan)

For each sample below, run through the full `analyzeDocument()` pipeline and record: status, which field was wrong, whether any wrong money value was marked `ok` (silent error), time taken.

1. Digital PDF, 1 page (best case, `pdf-text`).
2. Digital PDF, 3 pages (repeated header on every page).
3. Scanned PDF, 1 page (image-only, OCR path).
4. Photo of a bill, straight, well-lit (OCR).
5. Photo, tilted 10-20 degrees (test deskew in S3).
6. Photo, low light (test confidence drop).
7. 20-page PDF (test PDF_TOO_LARGE not firing at 20; limit is 100).
8. Password-protected PDF (expect PDF_PASSWORD).
9. Corrupt PDF file (expect PDF_CORRUPT).
10. Large single image, 3000 x 4000 (test page rendering at ~300 dpi).

For OCR: English default, then add Kannada and Hindi. Bundle the language data with the app so it works offline.

## UNVERIFIED

- Library versions: pdfjs-dist, tesseract.js, jsQR. Use recent stable versions; record them.
- Memory: tesseract.js can use 100-200 MB per worker. Confirm on the weakest PC.
- Speed: expect 2-6 seconds per page for OCR on a typical office PC. Confirm.
- Language data size: Kannada + Hindi add several MB each. Confirm bundling strategy.
- Worker cancellation semantics: tesseract.js abort may leave a worker alive; ensure it is terminated.
- Whether pdf.js needs a worker file (`pdf.worker.js`) to be bundled separately — yes on most bundlers.

## What Antigravity must decide

- Where the adapters live in the app tree (suggested: `src/shared/scan/adapters`).
- Bundler config for worker files and OCR language data.
- Cancellation UX (a button that sets `signal.aborted = true`).
- Progress reporting (per page, throttle to ~5 updates/sec).
- Where `fileHashHex` is computed (once per file, stored in the scan_documents table).

## What this folder will NOT do

- Verify QR signature. The e-invoice QR token is parsed as plain text later, never trusted blindly.
- Decide whether an image-only page is blank. That is the pipeline's job.
- Choose the OCR model. tesseract.js is a starting point; replaceable.
