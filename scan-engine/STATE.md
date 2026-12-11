# STATE
Last session: S14   Date: <fill>

## Files done
src/adapters/pdfText.ts   : pdf.js text extraction -> OcrDocument           : UNRUN (needs pdfjs-dist)
src/adapters/ocr.ts       : tesseract.js worker integration                 : UNRUN (needs tesseract.js)
src/adapters/qr.ts        : jsQR wrapper                                    : partially tested with a stub
src/adapters/fileHash.ts  : SHA-256 hex (Web Crypto, Node fallback)          : tested on Node
src/adapters/README_for_antigravity.md : test plan + UNVERIFIED list        : n/a
tests/adapters.test.ts    : structure assertions                            : UNRUN in CI, run locally

## Public API
readPdfText(fileBytes: Uint8Array, opts: PdfAdapterOptions, pdfjsLib: any): Promise<PdfAdapterResult>
hasAnyText(doc: OcrDocument): boolean
readImageText(pages: OcrPageInput[], opts: OcrOptions, worker): Promise<OcrResult>
mergeMixed(textDoc, ocrDoc, imageOnlyPages): OcrDocument
extractQrsFromPages(opts: QrOptions, jsQR): QrPayload[]
fileHashHex(bytes: Uint8Array): Promise<string>

## Decisions made
- pdf.js reads text only; image-only pages are detected (fewer than N words) and handed to OCR.
- OCR is designed to run inside a worker; the API takes the worker as an argument so tests can pass a stub.
- Cancellation is cooperative via a signal object; the worker must terminate itself on cancel.
- Mixed source is a real OcrDocument.source value; pdfText + ocr are combined by `mergeMixed`.
- fileHashHex uses Web Crypto when available; Node fallback is dynamically imported so browsers do not bundle it.
- QR extraction is plain-text; the pipeline reads the payload but does not verify any signature.

## Known gaps / UNVERIFIED (must be resolved by Antigravity on real files)
- pdfjs-dist version, worker file bundling, and performance on 20-page PDFs.
- tesseract.js version, worker lifecycle, memory use on the weakest PC, language data size for English/Kannada/Hindi.
- jsQR version and whether it detects small QR codes on 300-dpi renders.
- PDF password path: returns PDF_PASSWORD — confirm the pdf.js exception name.
- PDF corrupt path: returns PDF_CORRUPT — confirm.
- Whether Web Crypto SubtleCrypto exists inside the Electron renderer with the app's security settings; if not, the Node fallback will be used.
- Speed on phone photos after the image is rendered at 300 dpi.

## Contract change requests
(none)

## Test counts (passing / failing / UNRUN)
UNRUN - run with `npx vitest run tests/adapters.test.ts`; the two adapters that need pdf.js and tesseract.js must be verified by Antigravity on real files.

## Next session: V1  (Track V begins; speech engine is chosen later in test V0)
