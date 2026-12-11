# LekhaPro — Claude Fix Plan (small batches for free-tier sessions)

How to use this file:
1. Read **Part A** (what is really wrong) and **Part B** (technology choices) once.
2. For every working session: paste **Part C (Session Starter)**, then paste **one batch** from Part D, and upload only the files that batch lists under `UPLOAD`.
3. At the end of each session Claude gives you changed files + a `HANDOFF` block. Paste that HANDOFF at the top of the next session.

Rule of thumb: **never upload the whole zip**. Each batch lists the 3–8 files it needs. That is what keeps a session inside the free quota.

---

> **Update:** Part F (at the end) adds the "interlinked GST", "top-end Scan/Voice" and "offline AI Plugin" batches (6A–8D). Do Part D first (it makes things work), then Part F (it makes them excellent).

---

# PART A — Diagnosis (from reading your code + screenshots)

I opened `lekha-full-code.zip`, read the Scan/Voice/GST files, and matched them to your screenshots. DeepSeek's work is mostly *engine code with no working wiring*. These are the root causes (each batch starts by re-verifying its cause before fixing).

| # | Screenshot | Symptom | Root cause found in code |
|---|---|---|---|
| RC1 | `new_features_4` (2B tab) | Red badge "n.queryDb is not a function" | `src/components/gst/GstBatch3And4Tabs.tsx` calls `bridge.queryDb(...)`. The preload only exposes `window.lekhaDb.query(...)`. `queryDb` does not exist, so the 2B tab, ITC tab and (probably) statutory/plugin tabs cannot load data. |
| RC2 | `n2`, voice screenshot | Send, chips, mic do nothing | `src/services/scanAndVoiceService.ts` → `runQuery()` checks `res?.success`, but `electron/preload.cjs` `query()` already **unwraps** the reply and returns plain data. So `success` is always `undefined` and every `scan:*` / `voice:*` call throws "Query failed". `VoiceAssistantView` then hides it with empty `catch {}` blocks, so you see nothing. |
| RC3 | `n2` | Mic does nothing | `handleDictate` uses the browser `SpeechRecognition` API. Electron has no Google speech backend, so it either does not exist or fails with a network error; the code silently `return`s. There is also no microphone permission handler in `electron/main.cjs`. This cannot be patched; it needs a real offline speech engine (Part B). |
| RC4 | `n1`, scan screenshot | Scan accepts only JSON | `ScanBillView.handleFileUpload` runs `file.text()` on every file. PDFs/JPGs become garbage. The PDF/OCR adapters exist in `scan-engine/src/adapters/` but are marked **UNRUN**, and `pdfjs-dist` / `tesseract.js` are **not in `package.json`**. So no real OCR exists. |
| RC5 | `n5`, ITC screenshots | `Â·`, `â€”`, `â†’`, `â€œ…â€` in text | Source files were saved with double-encoded UTF-8 (about 15 files in `src/shared`, `src/components/statutory`, `vouchers`, plus the scan-engine docs). Also raw period codes like `032026` are shown to users. |
| RC6 | `n6`, `new_features` (health) | Errors shown, nothing can be done | `GstHealthCheckSection` lists issues but the only action is one global "Fix Tax Classification Mismatches" button; no per-issue action, no "open voucher". Sales #1521: voucher GST ₹1,687.50 vs return lines ₹1,561.50 → difference ₹126.00 = exactly 18% of ₹700. **Hypothesis:** a ₹700 freight/packing/charge line with GST is in the voucher but not copied to `voucher_gst_lines`. Batch 3C must prove or disprove this with a test. |
| RC7 | `new_features` (recon) | Variance ₹2,502.78 unexplained | Variance is simply (taxable diff ₹2,121.00 + tax diff ₹381.78). Nothing tells the user *which vouchers* cause it. |
| RC8 | ITC screenshots | Empty tabs "click Refresh", GSTIN = Unregistered | Rule 42/43/37 tabs show empty text and need a manual Refresh; ITC reversal is meaningless for an Unregistered company but is still shown; "45 Due" dates also look wrong for an unregistered company. `postItcReversalJournal` assumes ledger IDs (never ask user to map ledgers). |
| RC9 | `new_features_2`/`n3` | Discount | Sales voucher has a pre-filled "Discounts" ledger row with a GST checkbox in the charges area. Item discount must live in the item row. After the 1st item, Enter jumps to the next section instead of adding row 2 (the helper `resolveRateKeyAction` exists in `voucherNavHelpers.ts` but is not doing this in practice). |
| RC10 | `new_features_3`/`n4` | Ledger view shows "Cash (Dr) • GST… (Cr) • CGST (Cr)… \| Items: …" on one truncated line | `LedgerStatementTable` receives one `particulars` string. It needs structured entry lines so each Dr/Cr line prints on its own line. |

Also noticed: `VoiceAssistantView.tsx` still has `type="number"` (breaks your own rule); your sample data has a ledger named "GST STATE SAIES @18%" (typo for SALES — fix in the data, not code).

---

# PART B — Technology choices (answers to "which open-source / free option?")

Honest answer first: **there is no option that works fully offline with zero code.** Every option below needs a small amount of glue code; the batches below write that glue. Keep everything offline (your rule: no external network calls).

## Bill scanning (OCR)

| Option | License | Offline | Effort | Verdict |
|---|---|---|---|---|
| **Tesseract.js** (WASM, bundled `eng`+`hin`+`kan` trained data) | Apache-2.0 | Yes | Low (npm package) | **Use first** (Batch 1C). Works on clean printed bills; weaker on phone photos. |
| **pdf.js (`pdfjs-dist`)** | Apache-2.0 | Yes | Low | **Use for PDFs** (Batch 1B). Text PDFs need no OCR at all; scanned PDFs are rendered to images then OCR'd. |
| **Windows built-in OCR** (`Windows.Media.Ocr`) via a PowerShell script | OS feature | Yes | Medium | Optional engine #2 (Batch 1E). No download, good quality on Windows 10/11 with the language installed. |
| PaddleOCR / RapidOCR (ONNX) | Apache-2.0 | Yes | High (native onnxruntime in Electron) | Later upgrade only if Tesseract is not accurate enough. |
| Google Vision / Azure / online OCR | paid / online | **No** | – | Do not use; breaks your offline rule. |

Supported inputs after Batch 1: **PDF, JPG/JPEG, PNG, WEBP, BMP, GIF (first frame), TXT, CSV, XLSX/XLS**, paste an image from clipboard (Ctrl+V; WhatsApp screenshots), drag-and-drop, multiple files at once. JSON stays only as an "Advanced / developer" option.

## Voice (speech-to-text)

| Option | License | Offline | Notes |
|---|---|---|---|
| **whisper.cpp** (`whisper-cli.exe` + `ggml-base` or `ggml-small` model) | MIT | Yes | **Recommended.** Best accuracy for Indian English / Hinglish. Run from Electron's main process with `child_process`. `base` ≈ 140 MB, `small` ≈ 470 MB (verify sizes on the release page). Accepts a vocabulary hint (`--prompt`) so we can feed ledger/party names. |
| Vosk (small `en-in` / `hi` models, ~40 MB) | Apache-2.0 | Yes | Fallback for very weak PCs; lower accuracy; streaming. Not in these batches. |
| sherpa-onnx | Apache-2.0 | Yes | Alternative; more setup. |
| Browser Web Speech API | – | needs Google online | **Does not work in Electron. Remove it.** |

Zero-code stop-gap you can use today: click the text box and press **Win + H** (Windows Voice Typing). It needs internet, so use it only to test, not as the product.

Mic capture: the app records with `getUserMedia`, converts to 16 kHz mono PCM in the renderer, and sends it to the main process, which runs whisper.cpp and returns text. Nothing is stored (temp WAV deleted immediately).

> I could not live-check current npm/GitHub versions while writing this. Every batch tells Claude to confirm versions with `npm view <pkg> version` (you run it) and to record the version used.

---

# PART C — SESSION STARTER (paste at the start of every session)

```
You are a senior Electron + React + TypeScript + SQLite engineer working on LekhaPro,
an OFFLINE Windows accounting app for Indian small businesses (GST-compliant).

NON-NEGOTIABLE RULES (from AGENTS.md):
1. Money = integer paise. Quantities = integer qty_milli. Format only via
   src/utils/formatters.ts or src/shared/money.ts. Never use floats for money.
2. Every voucher: total debit == total credit, inside one SQLite transaction
   (electron/engine/postVoucher.ts). Posted vouchers are never deleted; use cancel/void.
3. Fully offline. No localStorage, no external network calls, no CDN.
   All DB writes go through electron/engine/* via IPC (ipcHandlers -> domainQueryRouter + queryPermissions).
   Every NEW query name must be added to queryPermissions.
4. UI: semantic Tailwind tokens only (no raw colors), ModalShell for modals,
   NO <input type="number"> (use text + inputMode="decimal"), keyboard-first, 
   no brand names of other accounting packages in UI text, files < 300 lines.
5. All user-visible dates are DD-MM-YYYY (or "March 2026"). Never show raw period codes like "032026".
6. All text files are UTF-8. Never emit mojibake (â€”, Â·).

HOW TO WORK:
- Read ONLY the files I upload. If you need another file, tell me its exact path and stop; do not guess its contents.
- FIRST re-verify the root cause listed in the batch from the uploaded code. If it is different from what the batch says, say so and fix the real cause.
- Make the smallest change that fixes the problem. Do not refactor unrelated code. Do not rename existing exports.
- Never swallow errors with empty catch blocks. Show failures to the user in plain language.
- Return: (a) every new/changed file in full inside a single downloadable zip with the repo-relative folder structure; (b) a short CHANGELOG; (c) the exact commands I should run
  (npm run typecheck, npx vitest run <file>, npm run check:colors, check:modals, check:wording);
  (d) a HANDOFF block (max 12 lines): what is done, what is NOT done, any file I must upload next time, any new dependency.
- Be honest: if you could not run something, say "NOT RUN" instead of claiming it passes.
- Write Vitest tests for every pure function you add.

Wait for the batch below.
```

---

# PART D — THE BATCHES

Suggested order (highest user impact first):

`0A → 0B → 2A → 3A → 1A → 1B → 1C → 1D → 2B → 2C → 2D → 3B → 3C → 3D → 3E → 4A → 4B → 4C → 3F → 1E → 5A → 5B`

| Batch | What it fixes | Size |
|---|---|---|
| 0A | Database bridge plumbing (RC1, RC2) | tiny |
| 0B | Garbled text, raw period codes, jargon | small |
| 1A–1D | Scan: any file type, PDF, OCR, review | 4 small |
| 1E | Scan: optional Windows OCR engine | optional |
| 2A–2D | Voice: send/chips, mic, offline speech, smarter commands | 4 small |
| 3A–3F | GST screens actually working | 6 small |
| 4A–4C | Voucher entry + ledger view | 3 small |
| 5A–5B | Tests, security pass | 2 small |

---

## BATCH 0A — Fix the database bridge (do this first; unblocks everything)

**UPLOAD:** `src/services/dbBridge.ts`, `src/services/scanAndVoiceService.ts`, `src/components/gst/GstBatch3And4Tabs.tsx`, `electron/preload.cjs`, `src/components/statutory/useStatutoryApi.ts`, `src/components/plugin/usePluginApi.ts`

**PROMPT:**
```
GOAL: Make every Batch 3–7 / Scan / Voice screen able to reach the database.

CONTEXT / VERIFIED CAUSES:
- preload.cjs exposes window.lekhaDb.query(queryName, params). It UNWRAPS the main-process reply:
  success -> resolves to the data itself; failure -> throws Error.
- GstBatch3And4Tabs.tsx calls bridge.queryDb(...) which does not exist
  -> UI shows "n.queryDb is not a function".
- scanAndVoiceService.ts runQuery() checks `res?.success` and `res.data`, which can never be true
  with the unwrapped bridge, so every scan:* and voice:* call throws.
- useStatutoryApi.ts and usePluginApi.ts may have the same problem; check them.

TASKS:
1. In dbBridge.ts add ONE shared helper:
   export async function runDbQuery<T>(queryName: string, params?: unknown): Promise<T>
   - gets the bridge via the existing accessor; throws a clear Error("Database is not ready") if missing
   - calls bridge.query(...)
   - tolerates BOTH shapes: if the result is an object with a boolean `success` property, unwrap it
     (throw its `error` when success === false, return `.data` otherwise); else return it as is.
2. Replace the local runQuery implementations in GstBatch3And4Tabs.tsx, scanAndVoiceService.ts,
   useStatutoryApi.ts, usePluginApi.ts with runDbQuery. Remove every use of `queryDb`.
3. Add `queryDb?` nowhere. Do not change preload.cjs unless you find a real bug in it.
4. Add tests/dbBridge.runDbQuery.test.ts (Vitest): unwrapped data, wrapped {success:true,data},
   wrapped {success:false,error}, bridge missing.
5. Search the whole uploaded set for other empty `catch {}` / `.catch(() => {})` around db calls and
   list them in the CHANGELOG (do not fix files I did not upload).

ACCEPTANCE: GST > "GSTR-2B Portal Match" tab no longer shows a red error badge; typecheck passes.
```

---

## BATCH 0B — Garbled text, raw period codes and unusual terms

**UPLOAD:** `src/shared/money.ts`, `src/shared/gstItcRules.ts`, `src/shared/gstBatch3Types.ts`, `src/components/gst/GstBatch3And4Tabs.tsx`, `src/components/gst/itcReversal/GstItcReversalView.tsx`, `src/components/gst/gstr2b/Gstr2bReconcileView.tsx`, `package.json`

(Run first in PowerShell and paste the result into the chat so Claude knows every bad file:
`Select-String -Path src\**\*.ts,src\**\*.tsx,electron\**\*.ts,scan-engine\**\*.md -Pattern "â€|Â·|â†" -List | % Path`)

**PROMPT:**
```
GOAL: Remove garbled characters and confusing wording from the GST/ITC/2B screens.

PROBLEMS SEEN ON SCREEN:
- "ITC Reversal Â· 032026", "Rule 37 â€” 180-day unpaid suppliers", "â†’", "â€œDownload GSTR-2Bâ€".
  These are UTF-8 characters that were double-encoded when the files were saved.
- Period shown as raw code "032026" instead of "March 2026".
- Dates like "2026-04-14" instead of "14-04-2026".
- Technical or unusual wording a shopkeeper cannot understand.

TASKS:
1. Write scripts/fix-mojibake.mjs: reads a list of files (args), detects sequences such as
   â€” â€“ â€œ â€ â†’ Â· Â  Ã— and repairs them by re-decoding ONLY the affected segments
   (Buffer.from(segment,'latin1').toString('utf8')), writes UTF-8 without BOM, and prints a report.
   Dry-run by default; --write to apply. Give me the exact command to run on the whole repo.
2. Write scripts/check-encoding.mjs + add "check:encoding" to package.json scripts; it fails if
   any .ts/.tsx/.md/.json under src, electron, scan-engine, voice-engine contains those sequences.
3. In the uploaded files, fix any garbled strings by hand and replace "·" separators with " - " where useful.
4. Add src/shared/periodLabels.ts:
   formatPeriodLabel('032026') -> 'March 2026'; formatPeriodLabel('2026-03') -> 'March 2026';
   formatDisplayDate('2026-04-14') -> '14-04-2026'. Use them everywhere a period/date is shown in uploaded files.
5. Plain-language pass on the uploaded GST/ITC/2B screens. Use this glossary:
   - "Rule 42 (Common Credit)"  -> "Common input tax: split between taxable and exempt sales"
   - "Rule 43 (Capital Goods)" -> "Machinery / equipment tax credit (spread over 5 years)"
   - "Rule 37 / 37A" -> "Unpaid supplier bills (180 days) / supplier did not file"
   - "IMS", "DRC-01B" etc. keep the code but add a one-line meaning in a title tooltip.
   Keep legal rule numbers in small muted text so accountants still see them.
6. Tests: periodLabels.test.ts.

ACCEPTANCE: no mojibake in the screens; "March 2026" appears instead of 032026.
```

---

## PHASE 1 — SCAN PURCHASE BILL

### BATCH 1A — Accept every file type (intake layer, no OCR yet)

**UPLOAD:** `src/components/scan/ScanBillView.tsx`, `src/services/scanAndVoiceService.ts`, `scan-engine/src/core/types.ts`, `package.json`, `src/components/common/ModalShell.tsx`

**PROMPT:**
```
GOAL: The Scan Purchase Bill screen must accept any bill a shopkeeper has, with a smooth flow.
Today it only handles JSON/text because handleFileUpload calls file.text() on every file.

TASKS:
1. Create src/components/scan/scanFileTypes.ts (pure):
   detectScanFileKind(name, mime, firstBytes) -> 'pdf' | 'image' | 'spreadsheet' | 'text' | 'json' | 'unsupported'.
   Detect by magic bytes first (%PDF, FF D8 FF, 89 50 4E 47, RIFF....WEBP, BM, GIF8, PK zip for xlsx),
   extension second. Export ACCEPT_ATTR = ".pdf,.jpg,.jpeg,.png,.webp,.bmp,.gif,.txt,.csv,.xlsx,.xls,.json".
   Max size 25 MB per file with a friendly message.
2. Create src/components/scan/ScanDropZone.tsx (<=150 lines):
   - big drop zone, "Choose files" button, multiple files
   - Ctrl+V pastes an image from clipboard (screenshots / WhatsApp)
   - keyboard accessible (Enter/Space opens the picker)
   - plain wording: "Drop bills here - PDF, photo (JPG/PNG), Excel, CSV or text".
   - JSON is NOT mentioned here; it moves to a small collapsed "Advanced: import OCR JSON" link.
3. Create src/components/scan/scanQueue.ts: a small in-memory queue of {id, file, kind, status:
   'waiting'|'reading'|'ready'|'failed', progress 0..100, error?}. Pure reducer + tests.
4. Create src/components/scan/ScanQueueList.tsx showing each file with status, progress bar, remove button.
5. Update ScanBillView.tsx to use these. For now: kind 'text'/'json' keep working as today;
   'pdf','image','spreadsheet' call a placeholder `readBillFile(file, kind, onProgress): Promise<OcrDocument>`
   that lives in src/components/scan/readBillFile.ts and currently throws
   Error("Reading <kind> files is added in the next step") - the UI must show that message in the queue row, not crash.
   Keep ScanBillView under 300 lines by moving the result panel into ScanResultPanel.tsx if needed.
6. Remove the sentence "Upload OCR JSON Fixture". The empty-state text should say:
   "Add a bill to begin. Nothing is posted until you review and confirm."
7. Tests for scanFileTypes (magic bytes + wrong extension) and scanQueue reducer.

ACCEPTANCE: I can drop a PDF, a JPG and a TXT together; each shows in the queue; TXT works end to end; PDF/JPG show the "next step" message.
```

### BATCH 1B — PDF bills (text PDFs and scanned PDFs)

**UPLOAD:** `src/components/scan/readBillFile.ts` (from 1A), `scan-engine/src/adapters/pdfText.ts`, `scan-engine/src/adapters/README_for_antigravity.md`, `scan-engine/src/core/types.ts`, `package.json`, `vite.config.ts` (or whichever config file builds the renderer), `index.html`

**PROMPT:**
```
GOAL: Read PDF bills fully offline.

BACKGROUND: scan-engine/src/adapters/pdfText.ts exists but was never run and pdfjs-dist is not installed.
Tell me the exact install command (npm i pdfjs-dist) and the version you assume; I will run `npm view pdfjs-dist version` if you need it.

TASKS:
1. Make pdf.js work in the Vite/Electron renderer WITHOUT any CDN:
   import the worker with the bundler's "?url" style import and set GlobalWorkerOptions.workerSrc.
   Check index.html Content-Security-Policy and tell me the exact CSP change needed (worker-src 'self' blob:) if any.
2. Create src/components/scan/pdfReader.ts:
   - readPdf(bytes, onProgress) -> { doc: OcrDocument | null, imagePages: {pageIndex, canvasPng: Uint8Array}[] }
   - For each page extract text with word boxes (reuse pdfText.ts). If a page has fewer than 15 words, treat it as scanned:
     render it to a canvas at scale 2.0 (max 2400 px wide) and return it as a PNG in imagePages for OCR (next batch).
   - Password-protected PDFs: return a clear error "This PDF is password protected. Remove the password and try again."
   - Page limit 20 with a clear message.
3. Wire into readBillFile.ts for kind 'pdf': if all pages have text -> return the OcrDocument immediately
   (no OCR needed); if some are scanned -> return what we have and mark `needsOcr` pages (OCR itself is Batch 1C;
   until then show "Scanned PDF pages need OCR - coming in next step").
4. Progress callback per page.
5. Tests with a tiny generated text PDF fixture (create it in the test using a minimal hand-written PDF string) and a mocked pdfjs for the scanned-page path.

ACCEPTANCE: a text-based purchase bill PDF produces a draft purchase voucher review exactly like the pasted-text sample.
```

### BATCH 1C — Photo / scanned bill OCR (Tesseract.js, bundled offline)

**UPLOAD:** `src/components/scan/readBillFile.ts`, `scan-engine/src/adapters/ocr.ts`, `scan-engine/src/core/types.ts`, `package.json`, `vite.config.ts`, `index.html`, `electron-builder` config (usually inside `package.json` "build" key)

**PROMPT:**
```
GOAL: OCR for JPG/PNG/WEBP/BMP/GIF and scanned PDF pages, 100% offline.

TASKS:
1. Dependency: tesseract.js. State version assumed. Language data must NOT download at runtime:
   bundle eng.traineddata, hin.traineddata and kan.traineddata under resources/ocr/ (tell me which files to
   download once from the official tessdata_fast repo and where to place them), and configure
   createWorker with workerPath, corePath and langPath all pointing to local files
   (resolve the folder through a small IPC call `app:getResourcePath` or a relative asset URL; choose what works with
   Vite + Electron and explain). Add electron-builder extraResources/asarUnpack entries so the .exe contains them.
2. Create src/components/scan/imagePrep.ts: load image into a canvas -> downscale if > 3000 px -> grayscale ->
   contrast stretch -> simple threshold (Otsu) -> return PNG bytes. EXIF rotation respected via createImageBitmap
   {imageOrientation:'from-image'}. Pure helpers (otsuThreshold, grayscale) unit-tested on tiny pixel arrays.
3. Create src/components/scan/ocrRunner.ts: one shared worker, lazy start, reused across files, terminated after 2 minutes idle,
   reports progress (0-100), supports cancel. Languages default 'eng', option 'eng+hin'. 
   Convert Tesseract result words -> Word[] {text,x,y,w,h} -> OcrDocument with source 'ocr' (use mergeMixed for mixed PDFs).
   Add confidence: if average word confidence < 60 return a warning flag the UI shows as
   "This photo is blurry. Retake it or check every field carefully."
4. Wire readBillFile.ts for kind 'image' and for PDF `needsOcr` pages.
5. Memory safety: process one file at a time; process PDF pages sequentially.
6. Tests: imagePrep helpers; ocrRunner with a stub worker (progress + cancel + idle terminate).
7. Give me a 6-line manual test: photo a real bill with the phone, drop it in, expected result.

ACCEPTANCE: a clear photo of a printed GST invoice yields supplier name, GSTIN, invoice no., date, totals in the review panel (user can correct fields in Batch 1D).
```

### BATCH 1D — Review screen, spreadsheets/CSV, and "send to Purchase voucher"

**UPLOAD:** `src/components/scan/ScanBillView.tsx`, `src/components/scan/ScanResultPanel.tsx` (if created), `src/components/scan/readBillFile.ts`, `scan-engine/src/review/reviewModel.ts`, `electron/engine/scanBridgeEngine.ts`, `electron/engine/xlsxReader.ts`

**PROMPT:**
```
GOAL: After a bill is read, the user can see the original, correct fields, and open a ready Purchase voucher.

TASKS:
1. Side-by-side layout: LEFT = preview of the original (image via <img> object URL, or PDF page canvas, with next/prev page);
   RIGHT = extracted fields (supplier, GSTIN, invoice no., date, place of supply, line items, taxable, CGST/SGST/IGST, round-off, total).
   Fields with low confidence or failing a check are highlighted with a plain-English reason
   ("Total does not match items: difference Rs 12.00").
2. All fields editable inline with keyboard (Tab/Enter); editing re-runs verification checks instantly.
   Amounts typed in rupees are converted to paise with the shared money helper. No type="number".
3. Spreadsheet/CSV intake: for .xlsx/.xls (use electron/engine/xlsxReader via IPC if it is main-process only; otherwise the
   renderer-safe reader) and .csv: show a column-mapping step (Item, HSN, Qty, Rate, Amount, GST%) with auto-guessed
   header names; then build the same ScanInvoice object. Pure function csvToScanInvoice + tests.
4. "Create Purchase Voucher" button: calls the existing draft builder and openVoucherModal('Purchase', ..., prefill)
   with supplier ledger matched (or "Create new supplier" prompt), items matched by fuzzy name (existing scan-engine match code),
   unmatched items flagged. NOTHING posts automatically. After the voucher is saved, call markScanPosted(scanId, voucherId).
5. "Remember this supplier's layout" checkbox -> saveScanSupplierTemplate (existing).
6. History list under the queue: file name, supplier, date, status (Draft/Posted), click to reopen.
7. Remove the "Load Sample Bill" button from normal view; move it under a small "Try a sample" link.
8. Keep each file <300 lines; split components.

ACCEPTANCE: end-to-end: drop PDF/JPG -> review -> fix a field -> Create Purchase Voucher opens a balanced draft.
```

### BATCH 1E (optional, later) — Windows built-in OCR as a second engine

**UPLOAD:** `src/components/scan/ocrRunner.ts`, `electron/main.cjs`, `electron/preload.cjs`, `electron/windowIpc.cjs`

**PROMPT:**
```
GOAL: Optional better OCR on Windows 10/11 using the built-in Windows.Media.Ocr engine (no download).
1. Add resources/ocr/windows-ocr.ps1: takes an image path, runs Windows.Media.Ocr.OcrEngine (TryCreateFromUserProfileLanguages),
   awaits WinRT async via System.Runtime.WindowsRuntime AsTask, outputs JSON lines with word text and bounding boxes. Output UTF-8.
2. In the main process add ipc 'ocr:windows' (validate args, write the image to a temp file, spawn powershell.exe -NoProfile
   -ExecutionPolicy Bypass -File ..., 30 s timeout, delete temp file, return JSON). Expose as window.lekhaOcr.windows(pngBytes).
3. In ocrRunner.ts add engine selection: setting "Scan engine: Automatic / Tesseract / Windows". Automatic = Windows OCR if available
   and returns words, otherwise Tesseract.
4. Handle "language not installed" with a clear message and fall back.
No network. Tests: parse function for the script's JSON output.
```

---

## PHASE 2 — VOICE

### BATCH 2A — Make typed commands, Send and quick chips really work

**UPLOAD:** `src/components/voice/VoiceAssistantView.tsx`, `src/services/scanAndVoiceService.ts` (after 0A), `electron/db/queries/domainQueryRouter.ts`, `electron/engine/auth/queryPermissions.ts`, `voice-engine/src/intents/command.ts`

**PROMPT:**
```
GOAL: Without any microphone, typing a command and pressing Send / Enter / clicking an example chip must work and show a result or a clear error.

KNOWN: scanAndVoiceService.runQuery was fixed in Batch 0A. The view hides errors with empty catch blocks.

TASKS:
1. Find where 'voice:context' and 'voice:query' (and scan:*) are routed in the main process; confirm they are registered in
   domainQueryRouter and permitted in queryPermissions for the logged-in roles. Fix any gap. List what you found.
2. Rewrite VoiceAssistantView.tsx for reliability (split into VoiceCommandBar.tsx, VoiceResultCard.tsx, useVoiceAssistant.ts; each <300 lines):
   - Enter key in the text box submits; Send button submits; example chips fill the box AND submit.
   - Show states: idle / understanding / answer / needs-confirmation / error. 
   - Every failure shows a plain message ("I could not find a ledger called 'Ramesh'. Did you mean: ...") - no silent catches.
   - Answer card for queries: "Cash balance as on 10-12-2026: Rs 1,23,456.00 Dr" using the shared money formatter.
   - For Receipt/Payment: show a confirmation card (party, amount, mode cash/bank, date); typed-amount safety confirm stays;
     "Open voucher draft" opens the voucher modal prefilled. NOTHING posts from the voice screen.
   - Remove type="number" (use inputMode="decimal" text input).
   - Focus: the text box is focused when the screen opens; Esc clears; Ctrl+Enter submits.
3. Remove the browser SpeechRecognition code path completely. The Speak button stays but is DISABLED with the label
   "Mic - coming next" until Batch 2B enables it.
4. Tests: useVoiceAssistant with mocked service: query success, party not found, service error, receipt flow.

ACCEPTANCE: clicking "what is the cash balance" shows a real balance; "received 5000 from Ramesh in cash today" shows a confirm card.
```

### BATCH 2B — Microphone capture and permission

**UPLOAD:** `src/components/voice/useVoiceAssistant.ts`, `src/components/voice/VoiceCommandBar.tsx` (both from 2A), `electron/main.cjs`, `electron/preload.cjs`, `electron/windowIpc.cjs`

**PROMPT:**
```
GOAL: Record from the microphone reliably inside Electron and hand 16 kHz mono audio to the app.

TASKS:
1. electron/main.cjs: add session permission handlers:
   session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => cb(permission === 'media' && isAppOrigin(wc.getURL())))
   and setPermissionCheckHandler likewise (only the app's own origin/file URL, only 'media'; everything else denied).
2. Create src/components/voice/micRecorder.ts:
   - listMics() via enumerateDevices; getUserMedia({audio:{channelCount:1, echoCancellation:true, noiseSuppression:true}})
   - record with AudioWorklet (or ScriptProcessor fallback) into Float32 chunks -> resample to 16000 Hz -> Int16 PCM (pure functions
     resampleTo16k, floatToInt16 with tests)
   - live input level (0..1) for a level meter
   - auto-stop after 1.5 s of silence (simple energy VAD, tested) and hard limit 20 s; manual Stop button
   - always stops all tracks (mic light off) on stop/unmount/Esc
3. Friendly errors: NotAllowedError -> "Microphone is blocked. In Windows: Settings > Privacy & security > Microphone > allow desktop apps."
   NotFoundError -> "No microphone found. Plug in a headset or choose another device."
4. UI: Speak button becomes Start/Stop toggle with a level meter, a mic-device dropdown (remember choice in the app settings DB, not localStorage),
   keyboard shortcut Alt+M. Show "Listening..." and the countdown.
5. For this batch, after recording, show "Recorded 3.2 s" and a "Play back" button to prove capture works
   (transcription arrives in Batch 2C). Do not store audio on disk.
6. Tests for resampling, int16 conversion, silence detection.

ACCEPTANCE: I click Speak, speak, the meter moves, it stops, I can play back what I said.
```

### BATCH 2C — Offline speech-to-text with whisper.cpp

**UPLOAD:** `electron/main.cjs`, `electron/preload.cjs`, `electron/windowIpc.cjs`, `src/components/voice/useVoiceAssistant.ts`, `src/components/voice/micRecorder.ts`, `package.json`

**PROMPT:**
```
GOAL: Convert the recorded audio to text fully offline using whisper.cpp.

TASKS:
1. Tell me exactly what to download once (from the official whisper.cpp releases page and the ggml model host):
   the Windows x64 CLI binary package (whisper-cli.exe and its DLLs) and ggml-base.bin (default) and optionally ggml-small.bin.
   Folder layout: resources/whisper/whisper-cli.exe, resources/whisper/models/ggml-base.bin. Say that file names must be checked
   against the release page because they change between versions.
2. Add electron-builder extraResources for resources/whisper and make sure the .exe is not inside asar.
3. Main process module electron/engine/voice/whisperService.ts (<300 lines):
   - transcribePcm(int16Buffer, {language:'en'|'hi'|'auto', hintWords:string[]}): writes a temp WAV (44-byte header + PCM) in os.tmpdir(),
     spawns whisper-cli with: -m <model> -f <wav> -l <lang> -nt -np --prompt "<hints>" (hints = top 60 ledger/party names + words
     like rupees, received, paid, cash, bank), captures stdout, 20 s timeout, ALWAYS deletes the temp file (finally),
     returns trimmed text. Use spawn with an args array (never a shell string) - no injection.
   - checkWhisperReady() -> {ok, reason}: binary and model exist.
   - Only one transcription at a time (queue); kill process on timeout.
4. IPC: ipcMain.handle('voice:transcribe', ...) and ('voice:ready'); validate the buffer (max ~25 s of audio). Expose window.lekhaVoice.{transcribe, ready}
   in preload.cjs. This is NOT routed through db:query (binary data).
5. Renderer: after recording stops, show "Understanding..." then put the text into the command box and auto-submit through the same path as typed text
   (Batch 2A). If whisper is not installed, show "Offline voice model not installed. Typing works. See Help > Voice setup." with the exact folder.
6. Pass ledger names as hints (from fetchVoiceContext).
7. Settings: model choice (Fast = base / Accurate = small) and language (English / Hindi / Auto) stored in app settings.
8. Tests: WAV header builder, prompt builder, argument array builder (assert no shell), queue behaviour with mocked child_process.
9. Give me a manual test script: say "received five thousand from Ramesh in cash".

ACCEPTANCE: speaking a command fills the box with the correct text with the network cable unplugged.
```

### BATCH 2D — Understand Indian speech better, more commands, spoken answer

**UPLOAD:** `voice-engine/src/intents/command.ts`, `voice-engine/src/entities/matchLedger.ts`, `voice-engine/src/confirmCard/confirmCard.ts`, `voice-engine/src/confirmCard/safety.ts`, `electron/db/queries/` file that handles `voice:query` (find with `Select-String -Path electron -Pattern "voice:query" -Recurse`)

**PROMPT:**
```
GOAL: Make commands work the way Indian shopkeepers actually speak.

TASKS:
1. Number parsing (pure, tested): "five thousand", "paanch hazaar", "2 lakh 50 thousand", "dhai hazaar", "dedh lakh", "5k", "1.5 lakh",
   Indian digit grouping "1,25,000". Return paise integers only.
2. Words: received/receipt/mila/aaya/liya -> Receipt; paid/payment/diya/bhara -> Payment; cash/naqad/bank/upi/gpay/cheque -> mode;
   today/aaj/kal(yesterday)/parso -> dates; "kitna baaki hai", "balance batao", "owe", "outstanding".
3. New read-only intents (query only, never post): sales today / this month, purchases this month, top 5 customers owing,
   stock quantity of an item, GST payable this month (use existing report queries; do not invent numbers).
4. Party matching: handle "Ramesh bhai", "Ramesh ji", "Mr Ramesh", phonetic near-misses; if 2+ candidates within a close score, ask the user to pick (list of buttons).
5. Optional spoken answer using the OS speech voice (speechSynthesis works offline on Windows); a "Read answers aloud" toggle, default off.
6. Safety: amounts over a configurable limit require typed confirmation (existing safety.ts); duplicate command within 60 s warns.
7. A single-page "What can I say?" help list in the view.
8. Tests: at least 40 phrase->intent cases in English, Hindi-in-Roman and mixed.

ACCEPTANCE: "paanch hazaar Ramesh se cash mila" produces a Receipt confirm card for Rs 5,000.00 from Ramesh, cash.
```

---

## PHASE 3 — GST (make it do real work)

### BATCH 3A — GST Returns hub: stop showing broken/empty states

**UPLOAD:** `src/components/gst/GstHubView.tsx`, `src/components/gst/GstBatch3And4Tabs.tsx`, `src/components/gst/gstr2b/Gstr2bReconcileView.tsx`, `src/components/gst/itcReversal/GstItcReversalView.tsx`, `src/shared/periodLabels.ts` (from 0B)

**PROMPT:**
```
GOAL: Every tab in GST Returns & Due Dates shows meaningful content, never a dead end.

OBSERVED (screenshots):
- Company GSTIN is "Unregistered" yet it shows ITC reversals, 2B match and "45 Due".
- "Rule 42 has not been computed for this period. Click Refresh or open the period once."
- "Rule 43 register is empty..." with no guidance.
- 2B tab: error badge, zeros everywhere, nothing says what to do first.

TASKS:
1. If GSTIN is Unregistered / composition / not applicable: GST tabs that don't apply show ONE clear card:
   "This company has no GSTIN. Add it in GST Setup to use this screen." with a button that opens GST Setup. 
   Due dates: show only those that apply to the company's registration type and filing frequency; the header chip must equal the number of rows shown (explain "45" or fix it).
2. Auto-compute on open: when the ITC tab or a period changes, run the compute automatically (with a spinner). The Refresh button stays but is never required.
3. Rule 43 empty state: explain in one sentence what gets listed and a button "Mark an existing purchase as capital goods".
4. 2B tab: a 3-step guided strip: (1) Download from portal  (2) Import file  (3) Match. Disable steps that can't run yet, with the reason.
5. Period selector shows "March 2026" (not 032026) everywhere; keyboard-operable.
6. Loading + error states for every tab; errors show the real message and a Retry button.
7. Keep every file <300 lines (split if needed).

ACCEPTANCE: no tab ever shows only a blank area or an instruction to "click Refresh".
```

### BATCH 3B — GSTR-2B import: JSON, Excel and CSV, with preview

**UPLOAD:** `src/components/gst/gstr2b/Gstr2bReconcileView.tsx`, `src/components/gst/GstHealthCheckSection.tsx`, `electron/engine/gst/gstr2bJsonParser.ts`, `electron/engine/gst/gstr2bTabularParser.ts`, `electron/db/queries/gstr2bImportsHandlers.ts`, `electron/engine/xlsxReader.ts`

**PROMPT:**
```
GOAL: One 2B importer used by both the 2B tab and the Health Check card. It accepts what the GST portal really gives:
the portal JSON, the portal Excel (.xlsx) and a simple CSV.

PROBLEM: the health card's input only accepts ".json,.csv"; Excel (the common download) is not accepted; the two screens use different paths.

TASKS:
1. Create src/components/gst/gstr2b/Gstr2bImportButton.tsx (+ hook useGstr2bImport.ts): accept .json, .xlsx, .xls, .csv;
   drag-drop; reads bytes in the renderer, sends to main via IPC when parsing needs main-process libs (check what xlsxReader requires).
2. Auto-detect the format. For portal Excel: the B2B / B2BA / CDNR sheets (by sheet name, case-insensitive); tolerate extra header rows.
   Reuse the existing parsers; extend them only where needed. Report unknown layouts with a clear message and the list of sheet names found.
3. PREVIEW before saving: totals by section, count of invoices, tax totals in paise formatted, period/GSTIN check:
   if the file's GSTIN or return period differs from the selected company/period, show a blocking warning with a "Use anyway" confirm.
4. Commit through the existing gstr2bSaveImport; re-import of the same file for the same period must REPLACE, not duplicate (show "Replaced 120 rows").
5. After import, automatically run Auto-Match and show counts: Matched / Mismatch / Probable / In 2B only / In books only.
6. Replace the duplicate upload code in GstHealthCheckSection with this component.
7. Tests: parser on tiny in-test fixtures for JSON and CSV; xlsx path with a mocked reader.

ACCEPTANCE: I drop the Excel downloaded from the portal; preview shows; commit; matching runs; the counts are no longer all zero.
```

### BATCH 3C — Health checks that can actually be fixed + explain the variance

**UPLOAD:** `src/components/gst/GstHealthCheckSection.tsx`, `src/components/gst/GstAuditComparisonCard.tsx`, `src/components/gst/GstHubView.tsx`, plus the main-process files for health checks and repair (find with `Select-String -Path electron -Pattern "GST_LINES_TAX_MISMATCH|repairGstLines" -Recurse` and upload the files it lists), `electron/engine/gst/gstAccountingReconcileEngine.ts`

**PROMPT:**
```
GOAL: Every issue in "GST Diagnostic & Audit Health Checks" has a clear explanation and a working action, and the variance on the reconciliation card is explained voucher by voucher.

SCREEN FACTS:
- "GST Tax Classification Mismatch (1): Sales #1521 has Rs 1687.50 voucher GST but Rs 1561.50 on GST return lines."
  Difference is Rs 126.00 = exactly 18% of Rs 700. HYPOTHESIS: a Rs 700 charge line (freight/packing, GST ticked) is in the voucher but missing from voucher_gst_lines.
- The only action is one global "Fix Tax Classification Mismatches" button; user says "I cannot do anything about the errors".
- Reconciliation card: Books tax 1,53,594.94 vs GSTR-1 1,53,213.16; taxable 8,53,305.01 vs 8,51,184.01; "Variance Rs 2,502.78" with no drill-down.

TASKS:
1. Reproduce #1521's pattern in a Vitest test (sales voucher with item lines + a taxable charge). Prove or disprove the hypothesis, find the real
   root cause in the engine that builds voucher_gst_lines, and fix it so NEW saves are always consistent. Keep integer paise; largest-remainder rounding.
2. The repair action must (a) rebuild lines for the affected vouchers only, in one transaction, (b) never change posted amounts or ledger entries -
   only the GST return lines, (c) write an audit-log row, (d) re-run the health check and show "Fixed 1 voucher".
3. Each issue row gets: plain explanation, "Open voucher" (opens that voucher), "Fix this" (per-issue repair when repairable),
   "Why is this wrong?" expandable text, and for non-repairable issues the exact manual steps.
4. Group issues by severity (Error / Warning / Info) with counts; keyboard navigable.
5. Variance drill-down: clicking the variance (or each comparison row) opens a modal (ModalShell) listing vouchers where books and return lines differ:
   date, voucher no., party, books taxable/tax, return-lines taxable/tax, difference, reason code (charge not in return lines / discount / rounding / cancelled / out of period)
   with "Open voucher" and "Fix". Show the sum of the list equal to the card's variance (assert in a test).
6. Rename "Variance Rs 2,502.78" to show two numbers: "Taxable difference" and "Tax difference".

ACCEPTANCE: after the fix, the red card disappears for #1521 and the drill-down lists every voucher contributing to the difference.
```

### BATCH 3D — ITC reversal that posts to the right ledgers

**UPLOAD:** `electron/db/queries/gstr2bCommitHandlers.ts`, `electron/engine/gst/itcReversalEngine.ts`, `electron/engine/gst/itcReversalRule4243Engine.ts`, `electron/engine/gst/itcReversalRule3737AEngine.ts`, `src/components/gst/itcReversal/GstItcReversalView.tsx`, `electron/engine/postVoucher.ts`

**PROMPT:**
```
GOAL: ITC reversal journals must post to real ledgers chosen by the company, balanced, once.

KNOWN RISK: postItcReversalJournal assumes ledger IDs.

TASKS:
1. Add a "Ledger mapping" card in the ITC tab (and a settings row): Input CGST / SGST / IGST / Cess ledgers (auto-suggest by name and duty head),
   and "ITC Reversal" expense/ledger. Stored in company settings (SQL migration only if no settings key mechanism exists).
   If any mapping is missing, "Post Reversal Journal" is disabled with the reason and a "Set up now" button. NO ledger id is ever assumed.
2. The journal is built by pure function: Dr ITC Reversal (expense) / Cr Input CGST, SGST, IGST per head - totals equal in paise.
   Post through postVoucher (one transaction). Idempotent: posting the same period twice is blocked ("Already posted on 31-03-2026, voucher no. X");
   provide "Cancel and repost" using the existing cancel flow, never delete.
3. Rule 42: with all-taxable sales the result is 0 and must say "No reversal needed - no exempt sales this month".
   Show the inputs used (turnover figures) so an accountant can verify. Confirm formulas against Rules 42 and 43 of the CGST Rules; if you are not
   certain of any detail say so in the CHANGELOG instead of guessing. Do not claim legal certainty.
4. Rule 37 (180 days): exclude RCM, include only unpaid purchase invoices where payment is not made within 180 days of invoice date;
   show invoice-wise list with days overdue; re-availment when paid. Rule 37A similar with supplier default flag.
5. Interest note shown as informational only.
6. Tests: balanced journal, idempotency, missing mapping, zero reversal.

ACCEPTANCE: with mapping set and a reversal amount > 0, one balanced journal posts and the period shows "Posted".
```

### BATCH 3E — HSN/SAC and statutory rate packs that actually help data entry

**UPLOAD:** `src/components/statutory/StatutoryRatesManagerView.tsx`, `src/components/statutory/HsnImportTab.tsx`, `src/components/statutory/BulkHsnUpdaterView.tsx`, `src/components/masters/hsn/HsnAutoSuggestInput.tsx`, `electron/engine/statutory/hsnDirectoryEngine.ts`, `electron/engine/statutory/statutoryPackParser.ts`

**PROMPT:**
```
GOAL: HSN/SAC auto-suggest is available where users type items, and the pack importer is understandable.

OBSERVED: "HSN & Statutory Packs" shows an empty import box with no guidance and nothing downloadable to try; HsnAutoSuggestInput is not used anywhere.

TASKS:
1. Importer: accept .csv, .xlsx, .json, .txt and paste. After choosing a file show a PREVIEW table (first 20 rows) with column mapping
   (HSN, Description, Rate %, Effective from) and counts: new / changed / unchanged / protected (manually overridden). Only "Apply" changes data. Offer "Download a sample CSV".
   (Official notifications are usually PDF - say plainly "Copy the table from the PDF and paste it here".)
2. Add an "HSN directory" search box at the top of the tab (FTS5 prefix search, keyboard Up/Down/Enter) so the user can look up a code by words ("pvc pipe") even with no import.
3. Mount HsnAutoSuggestInput in: Stock Item master (HSN field) and the voucher line item row for items without HSN (Enter accepts, Esc closes).
   Choosing a code sets HSN and suggests GST % (never overrides an item's manual override; show "Ovrd" badge as today).
   Give the exact patch for those two files; ask me to upload them if you need them (do NOT guess their contents).
4. Bulk HSN re-map: step list (1 choose items by group/filter, 2 pick new HSN, 3 preview, 4 apply with audit log). Dry-run preview required before apply.
5. Plain wording, no jargon; empty states with next action.
6. Tests: preview classification new/changed/protected.

ACCEPTANCE: typing "pvc" in an item's HSN box suggests codes; importing a pasted table shows a preview first.
```

### BATCH 3F — Mount the built-but-unused components

**UPLOAD:** `src/components/vouchers/VoucherModal.tsx`, `src/components/vouchers/VoucherExportSection.tsx`, `src/components/gst/GstBooksTieOutCard.tsx`, `src/components/gst/Gstr3bSetOffCard.tsx`, `src/components/gst/Rule46WarningsCard.tsx`, `src/hooks/useEscStack.ts`, `src/hooks/useWheelGuard.ts`, `src/components/gst/GstHubView.tsx`

(Before the session, run this and paste the output so Claude knows what is truly unmounted:
`foreach($n in "VoucherExportSection","GstBooksTieOutCard","Gstr3bSetOffCard","Rule46WarningsCard","useEscStack","useWheelGuard","HsnAutoSuggestInput","BulkHsnUpdaterView"){ "$n : " + ((Select-String -Path src\**\*.tsx,src\**\*.ts -Pattern $n -List | ? { $_.Filename -notmatch "$n|test" }).Count) }`)

**PROMPT:**
```
GOAL: Each finished-but-unmounted component is reachable from the real screen, with exact patches.

For each component, use my grep output to confirm it is unused, then give a minimal patch:
- VoucherExportSection -> Sales voucher: collapsible; auto-opens when the party's state is 96/97 or the user selects an export/SEZ supply type.
- GstBooksTieOutCard -> top of the GST hub reconciliation area (reuse data already fetched; no duplicate queries).
- Gstr3bSetOffCard -> GSTR-3B tab under the liability table.
- Rule46WarningsCard -> invoice validation in the Sales voucher footer (warnings, not blockers) and a summary in the hub.
- useEscStack -> modals and voucher nested panels so Esc closes the innermost layer only.
- useWheelGuard -> numeric-looking text inputs and selects inside the voucher so scrolling doesn't change values.
Rules: do not break the voucher keyboard flow; every new section must be skippable with Tab; keep files <300 lines (split VoucherModal sections if needed).
If a file you need to patch was not uploaded, list its path and stop for that item.
```

---

## PHASE 4 — VOUCHER ENTRY & LEDGER VIEW

### BATCH 4A — Item rows: Enter adds the next item

**UPLOAD:** `src/components/vouchers/VoucherStockRow.tsx`, `src/components/vouchers/VoucherStockGrid.tsx`, `src/components/vouchers/useVoucherStockHandlers.ts`, `src/components/vouchers/voucherNavHelpers.ts`, `src/components/vouchers/voucherFocus.ts`

**PROMPT:**
```
GOAL: On Sales/Purchase item grids, keyboard flow must be:
- Enter on the last field (Rate, or Disc if shown) of the LAST row that has an item -> adds a new row and focuses its Item picker.
- Enter on an EMPTY item name in row 2 or later -> removes that blank row and moves to the next section (narration / charges).
- Enter on a non-last row -> moves to the next row's Item picker.
- Tab on last field of last row -> next section.
- Shift+Tab goes backwards through fields. Esc steps back; Alt+D deletes the line.

PROBLEM: After adding ONE item, Enter jumps straight to the next step; row 2 is never created.
voucherNavHelpers.resolveRateKeyAction exists but is evidently not the code path used (or hasItemId is wrong at that moment).

TASKS:
1. Trace the real handlers (VoucherStockRow onEnter at ~line 118, grid handlers) and find why ADD_ROW_AND_FOCUS_NEXT_ITEM is not triggered.
2. Fix it with the helper as the single source of truth; add a focus-after-render mechanism (ref + effect) so the new row's item picker opens reliably.
3. Vitest tests on the helpers for every case above, plus a React Testing Library test that simulates Enter on Rate in row 1 and expects 2 rows.
4. Do not change posting logic. Keep files under 300 lines (VoucherStockRow is near the limit: extract the key handling into voucherRowKeys.ts).
```

### BATCH 4B — Discount per item, and a clean charges section

**UPLOAD:** `src/components/vouchers/VoucherStockRow.tsx`, `src/components/vouchers/VoucherStockExtraCells.tsx`, `src/components/vouchers/InvoiceChargesSection.tsx`, `src/components/vouchers/chargeDiscountCalculator.ts`, `src/components/vouchers/voucherTaxRecalculator.ts`, `src/components/vouchers/voucherSubmitHelper.ts`

**PROMPT:**
```
GOAL: Trade discount belongs on the item row. The charges area is only for extra charges and a post-tax cash discount.

SCREEN: Sales voucher shows a pre-filled "Discounts" ledger row (with a GST tick box and 0% select) under "Service / Direct Ledger Lines, Charges & Round-Off".
That is confusing and wrong for per-item discount.

TASKS:
1. Item row: add "Disc %" and "Disc Rs" columns (visible by default when any line has a discount; toggle "Show discount" remembered per company setting).
   Either field may be entered; the other is derived. Money in paise, qty in qty_milli:
   gross = round(qty_milli * rate_paise / 1000) (half-up); discount from % uses basis points; taxable = gross - discount; GST on taxable (Sec 15(3)(a)).
   Disc cannot exceed gross. Enter after Disc continues the normal flow from Batch 4A.
2. Totals strip and the Dr/Cr preview show "Trade discount" as information; NO separate discount ledger entry is posted for a trade discount
   (it is already inside the taxable value, so Dr == Cr remains true). Print/GST lines use net taxable.
3. Remove the default empty "Discounts" row from the charges section. Keep "+ Freight", "+ Packing", "+ Cash Discount", "+ Add Charge".
   "Cash Discount" = post-tax settlement discount (Sales: Dr Cash Discount Allowed; Purchase: Cr Cash Discount Received) with no minus sign typing -
   user types a positive amount; UI shows "- Rs 100.00".
   Charges' GST checkbox defaults ON for freight/packing with the principal supply rate; user can change.
4. Existing vouchers that already have a "Discounts" ledger line must still open and recalculate unchanged (no data migration; add a test).
5. Tests: calculator for % and flat discounts, multi-rate rounding (largest remainder), Dr==Cr on a sample sales and purchase voucher.
```

### BATCH 4C — Ledger / Day Book / voucher view: Dr and Cr lines on separate lines

**UPLOAD:** `src/components/reports/LedgerStatementTable.tsx`, `src/components/reports/LedgerStatementView.tsx`, `src/components/reports/DayBookView.tsx`, `src/components/vouchers/VoucherView.tsx`, and the query file that builds ledger statement rows (find with `Select-String -Path electron -Pattern "particulars" -Recurse` and upload the file that creates the `particulars` string)

**PROMPT:**
```
GOAL: In ledger statements, day book and voucher view, each voucher shows its Dr/Cr entries as separate lines (like a printed ledger), not one truncated string:
today: "Cash (Dr) • GST STATE SALES @18% (Cr) • CGST @9% (Cr) • SGST @9% (Cr) • Round Off (Dr) | Items: ..."

DESIGN (statement view):
Row 1 (bold): Date | counter-party ledger | Vch type | Vch no | Debit | Credit | Running balance   <- the only row that counts in totals/running balance
Sub-lines, indented, smaller muted text, one per entry:  "Cr  GST STATE SALES @18%      12,640.00" aligned under the Debit/Credit columns
Then one wrapped (max 2 lines, "show more") line:  "Items: 1" WT Pipe (J) x 30 PCS, Electrical Tape x 20 PCS..."
Narration (if any) in italics.
A "Compact / Detailed" toggle (existing Alt+F1 "Detailed") switches sub-lines on/off; compact = today's one-liner but with hover tooltip of all lines.
Voucher View for Journal / Contra / Payment / Receipt: a two-column table, Dr lines left, Cr lines right, each ledger on its own row with amount, totals at the bottom (equal).

TASKS:
1. Extend the statement query to return structured `entries: {ledgerId, ledgerName, side: 'Dr'|'Cr', amountPaise}[]` and `itemsSummary` next to the existing fields (keep `particulars` for CSV/print backward compatibility).
2. Update the table to render the design above. If the table is virtualized with fixed row height, switch to dynamic row heights (or render each voucher as a fixed-height group based on its line count) and keep keyboard Up/Down/Enter (open voucher) working.
3. Totals and running balances must be unchanged by this change - add a test that the totals equal the previous implementation for sample data.
4. Print and CSV exports keep one row per voucher (unchanged), plus an "include entry lines" option for CSV.
5. Semantic Tailwind tokens only; files <300 lines.
```

---

## PHASE 5 — CLEAN-UP

### BATCH 5A — Make the whole test suite green

**UPLOAD:** the list of failing test files (run `npm test 2>&1 | Select-String "FAIL" | Select -Unique` and paste it), plus 2–3 of the failing test files at a time.

**PROMPT:**
```
GOAL: Fix the 20 failing test files without weakening real assertions.
Known causes: component tests missing <AppProvider>/vi.mock of the bridge; scan-engine timing thresholds failing under parallel load; one type="number" in VoiceAssistantView (fixed in 2A).
1. Create tests/helpers/renderWithApp.tsx (AppProvider + mocked lekhaDb bridge) and use it.
2. Replace absolute timing thresholds with relative or generous ones, or mark perf tests as a separate script (npm run test:perf).
3. Never delete a failing test to make it pass; if a test is obsolete say why.
Work only on the files I paste; stop and ask for others.
```

### BATCH 5B — Security quick pass (plugin sandbox + posting)

**UPLOAD:** `electron/engine/plugin/pluginValidator.ts`, `pluginSqlGuard.ts`, `pluginRunner.ts`, `pluginRunnerWorker.ts`, `src/shared/csvSanitizer.ts`, `electron/db/queries/pluginDomainRouter.ts`

**PROMPT:**
```
Review and harden, with tests for each fix:
1. SQL guard: reject multiple statements, comments that hide keywords, ATTACH/PRAGMA/load_extension/WITH ... INSERT, writable CTEs, functions like readfile/writefile; allow only a single SELECT/WITH-SELECT over an allow-list of tables; open the worker DB with readonly:true, and set a statement/time limit.
2. Validator: reject __proto__/constructor/prototype keys at any depth; use Object.create(null) for parsed maps; size limits.
3. Worker: no filesystem or network APIs reachable; message-passing only; terminate on timeout; row cap.
4. CSV sanitizer: prefix cells starting with = + - @ tab or CR (including after leading spaces/quotes) with a single quote; test unicode full-width variants.
5. Confirm all plugin query names are in queryPermissions with the right roles.
Report findings by severity; fix Critical/High only in this session.
```

---

# PART E — Notes for you

- **Handoff habit:** at the end of each session copy Claude's HANDOFF block into a file `PROGRESS.md` in your project. Paste it at the top of the next session so Claude knows what is done.
- **After every batch run:** `npm run typecheck`, `npm run check:colors`, `npm run check:modals`, `npm run check:wording`, plus the test commands Claude prints. If something fails, paste only the error and the file it names into the same session.
- **Installers needed along the way:** `pdfjs-dist` and `tesseract.js` (Batches 1B/1C), tessdata language files (1C), whisper.cpp Windows binary + model file (2C). Everything is downloaded once by you, then shipped inside the `.exe`; the running app never uses the internet.
- **Weak PCs:** Tesseract uses 100-200 MB RAM per worker and whisper `base` needs about 300-500 MB while transcribing. If a customer PC is slow, use Fast model (base) and process one file at a time (already in the prompts).
- **Do first for fastest visible progress:** `0A → 2A → 3A`. After those three, the voice box answers typed questions and the GST tabs stop showing errors, even before the heavy OCR/mic work.
- **Data typo:** rename the ledger "GST STATE SAIES @18%" to "GST STATE SALES @18%" in your company data.


---

# PART F — The "stand out in the industry" batches

## F0. Direct answers to your questions

**Can users add features offline using any AI chatbot? Yes, and part of it is already built.** DeepSeek's Plugin Studio (`electron/engine/plugin/`, `src/components/plugin/`) already has a prompt builder, a JSON validator, a read-only SQL guard and a sandboxed runner. But I checked it and it is **weak in the one place that matters to you**: the generated prompt is only a short header plus the user's idea. It does **not** teach the chatbot your database tables, columns, money rules (paise) or examples, so a chatbot will guess and produce broken plugins. Batches 8A-8D fix that.

**The safe design (and why):** the AI writes a **declarative plugin file** (JSON: "show these columns from these vouchers, filter like this, total like this"), not program code. LekhaPro validates it, shows the user a plain-English summary of what it will read, runs it read-only in a sandbox, and shows a preview before enabling. Letting any chatbot's *executable code* run inside an accounting app would be a real security and data-integrity risk, so I do not recommend it. Declarative plugins cover reports, dashboards, exports, validation rules, import mappers and reminders, which is most of what users ask for. Plugins can never post vouchers by themselves; at most they create a **draft** the user confirms.

**Your data never leaves the PC:** the "AI Brief" the software generates contains only *structure* (table names, column meanings, rules, examples), never your numbers, party names or ledgers. The user copies it into any chatbot (ChatGPT, Claude, Gemini, DeepSeek...), adds what they want in a separate box, and pastes the answer back. Optional later: a local model (e.g. via Ollama) for fully offline generation.

**Can GST data be "fetched automatically"?** Everything in your books: yes, automatically, with no buttons. The GST portal itself: **not offline**. GSTN's API needs internet and an approved GST Suvidha Provider, which breaks your "no data leaves the PC" rule. So "fetch GSTR-2B" = the user downloads the file from the portal once and **drops it in** (JSON or Excel). Batch 6C makes that a single step and then does everything else automatically.

**Applicability:** thresholds and rules change by notification. I could not live-verify current limits, so the batches make them **editable data with an effective-from date and a note**, not hard-coded numbers, and tell Claude to flag anything it is unsure of for your CA to confirm.

Suggested order for Part F: `6A → 6B → 6C → 6D → 6E → 7A → 7B → 8A → 8B → 8C → 8D`

---

## BATCH 6A — GST Applicability Engine ("show only what applies to this company")

**UPLOAD:** `electron/migrations/017_gst_complete.sql` (only the `company_gst_registrations` part is needed; paste that table block if the file is big), `src/components/gst/GstHubView.tsx`, `electron/db/queries/gstDomainRouter.ts`, `electron/engine/auth/queryPermissions.ts`, `src/components/gst/GstSetup*.tsx` (find with `Get-ChildItem src -Recurse -Filter "GstSetup*"`)

**PROMPT:**
```
GOAL: One pure engine decides, from the company's profile and its real data, which GST features, tabs, warnings and rules APPLY. Everything else is hidden or shown as "Not applicable - <reason>". No more empty, irrelevant screens.

EXISTING: table company_gst_registrations already has composition_scheme and qrmp_scheme. Extend with a migration (next free number) only for missing facts:
registration_type (regular | composition | unregistered | casual | non_resident | sez_unit | sez_developer | input_service_distributor | tds_deductor | tcs_operator),
filing_frequency (monthly | quarterly_qrmp), aggregate_turnover_paise (user-entered, with "as on" date), has_exports, has_sez_supplies, deals_in_exempt_or_nil, makes_rcm_purchases, is_ecommerce_operator, e_invoice_applicable (computed, user can override), e_way_bill_enabled.

TASKS:
1. src/shared/gstApplicability.ts (pure, no DB, <300 lines):
   resolveApplicability(profile, dataFacts, onDate, thresholds) -> {
     features: Record<FeatureKey, {applicable:boolean, reason:string, ruleRef?:string, howToEnable?:string}> }
   FeatureKey includes: gstr1, gstr3b, gstr2bRecon, itcReversalRule42, itcReversalRule43, itcReversalRule37, rule46InvoiceChecks, rule86bCap, rule88aSetOff,
   exportSection, sezSection, rcmSection, eInvoice, eWayBill, qrmpMonthlyPayment, cmp08, gstr4, tdsTcsPanel, composition rules, hsnDigitsRequired (4 vs 6 by turnover), dueDates.
   Examples of required behaviour:
   - unregistered -> everything off except "Register / set up GST" call to action.
   - composition -> GSTR-4/CMP-08 on; GSTR-1/3B/2B/ITC/Rule 46 off (composition dealers do not issue tax invoices or claim ITC).
   - Rule 42 only if the company has BOTH taxable and exempt/nil/non-GST supplies (data fact from vouchers); otherwise show "Not applicable - all sales are taxable".
   - Rule 43 only if capital goods purchases exist; Rule 37 only if unpaid purchase bills older than the window exist or the user turned on the check.
   - Rule 86B only if taxable turnover threshold exceeded (from thresholds table).
   - Export/SEZ section only if has_exports/has_sez_supplies or a party state is 96/97.
   - e-invoice only if aggregate turnover >= threshold (thresholds table).
   - Rule 46 checks only for registered, non-composition companies issuing tax invoices.
2. THRESHOLDS ARE DATA, NOT CODE: table gst_thresholds(key, value_paise_or_int, effective_from, effective_to, note, source_ref) seeded with best-known values.
   In the CHANGELOG list every threshold and date you seeded and mark any you are not certain of "CONFIRM WITH CA". Add a small "Rules & limits" screen where the owner can edit them.
3. gatherDataFacts(db) in electron/engine/gst/applicabilityFacts.ts: cheap SQL counts (exempt/nil sales exist? capital goods purchases? RCM purchases? export parties? unpaid > N days?). Cached per company/period; invalidated on voucher save.
4. IPC query 'gst:applicability' (add to queryPermissions); hook useGstApplicability().
5. GstHubView: tabs, header chips, due dates and warning cards all read from the hook. Not-applicable tabs are hidden (not greyed) unless the user clicks "Show all".
6. "GST Setup" wizard (ModalShell, keyboard-first, 5 plain questions): "Are you registered? Composition? Quarterly returns? Do you export? Turnover last year?" -> writes the profile and shows a summary "You will see: GSTR-1, GSTR-3B, 2B matching. You will NOT see: ..."
7. Tests: a table-driven test with 12+ company profiles (regular, composition, unregistered, QRMP, exporter, SEZ, exempt+taxable mix...) asserting each FeatureKey result.
```

## BATCH 6B — GST Command Center (one guided screen, everything auto-prepared)

**UPLOAD:** `src/components/gst/GstHubView.tsx`, `src/shared/gstApplicability.ts` (from 6A), `src/components/gst/useGstApplicability.ts` (from 6A), `electron/db/queries/gstDomainRouter.ts`, `src/components/gst/GstAuditComparisonCard.tsx`

**PROMPT:**
```
GOAL: Opening "GST Returns" should feel like a premium, guided cockpit: it fetches everything from the books by itself, tells the user exactly where the month stands, and offers ONE obvious next step. No empty tabs, no "click Refresh".

LAYOUT (top to bottom, all auto-loaded on open, with skeleton loaders):
1. Header: period selector ("March 2026", < > arrows, Ctrl+Left/Right), GSTIN chip, filing frequency chip. 
2. "This month's journey" stepper, status computed from data (done / needs attention / waiting / not applicable):
   (1) Sales recorded  (2) Purchases recorded  (3) Supplier data (2B) imported  (4) Books matched with 2B  (5) Issues fixed
   (6) GSTR-1 ready  (7) GSTR-3B ready & tax payable  (8) Payment / set-off  (9) Filed (user ticks "Mark as filed" with ARN + date)
   Each step shows a count/amount line ("112 sales, 3 need attention") and is clickable. One primary button: "Next: Import GSTR-2B".
3. KPI strip (all from books, live): Output tax, Eligible ITC, ITC at risk (not in 2B), Net payable (cash after set-off), Due date and days left.
4. "Needs your attention" list (max 8, ranked by money impact): each row = plain sentence + amount + one action button
   (e.g. "5 purchase bills are in your books but not in GSTR-2B - ITC Rs 38,200 at risk [Review]").
5. Below: the detailed tabs (GSTR-1, GSTR-3B, 2B Match, ITC reversals, HSN & packs, Due dates) rendered only if applicable (6A).
STATE: persist "filed" marks and import records in SQLite (migration), never localStorage. Auto-refresh when a voucher is saved elsewhere (use the app's existing event/refresh mechanism; explain which).
RULES: <300 lines per file; split into GstJourneyStepper.tsx, GstAttentionList.tsx, GstKpiStrip.tsx, useGstCockpit.ts (one IPC 'gst:cockpit' returning everything in one round trip).
TESTS: pure function buildJourney(facts) -> steps with statuses, table-driven; buildAttentionList ranking.
```

## BATCH 6C — GSTR-2B vs books: a reconciliation that ends in fixed books

**UPLOAD:** `src/components/gst/gstr2b/Gstr2bReconcileView.tsx`, `electron/engine/gst/gstr2bMatchCore.ts`, `electron/engine/gst/gstr2bMatcherEngine.ts`, `electron/db/queries/gstr2bCommitHandlers.ts`, `src/components/vouchers/VoucherModal.tsx` (only the part that opens a voucher with prefill), `electron/engine/postVoucher.ts`

**PROMPT:**
```
GOAL: Import GSTR-2B (Batch 3B importer) -> automatic matching -> an "Exceptions inbox" where each exception can be resolved in one or two clicks and the BOOKS are updated correctly.

AUTOMATIC: after an import, matching runs by itself. Exact matches are auto-accepted and collapsed ("287 matched - no action needed").

EXCEPTION TYPES and their one-click resolutions (each opens a small ModalShell with a preview of the accounting effect before anything is saved):
1. In 2B, not in books  -> "Create purchase draft from 2B": opens Purchase voucher prefilled (supplier matched or "create supplier" with GSTIN/state/name from 2B,
   invoice no., date, taxable, tax split, ITC eligibility); user reviews and saves. Also "Ignore (not ours)" with a reason.
2. In books, not in 2B  -> ITC at risk. Actions: "Mark 'supplier will file later'" (set follow-up date), "Copy a ready message to the supplier" (editable text with invoice list,
   for WhatsApp/email - text only, nothing is sent), "Hold ITC" (flag the voucher so GSTR-3B excludes it until it appears), "Reverse ITC".
3. Mismatch (amount/tax/GSTIN/date differs) -> side-by-side books vs 2B with the differing cells highlighted and the reason ("Tax differs by Rs 18.00: likely rounding"),
   actions: "Accept 2B values (edit the voucher)", "Keep books (ask supplier)", "Accept within tolerance". "Edit the voucher" must use the existing voucher edit path
   with audit log; never edit ledger rows directly; Dr==Cr preserved.
4. Probable match (same supplier, similar number/date) -> confirm / reject with one key (Y/N), learn the pairing.
5. Credit/debit notes and amendments (B2BA, CDNR) shown in their own group with the same actions.
Everything keyboard driven: Up/Down select, Enter resolve, N next, Esc back. A progress bar "Exceptions: 14 of 31 resolved".
ITC EFFECT: show a running "ITC claimable now vs at risk" total that updates after each resolution and feeds the GSTR-3B 4(A)/4(D) numbers.
Respect the filing-cutoff rule (Sec 16(4)) as a warning with the date, computed from a thresholds-style rules table (not hard-coded).
TESTS: each resolution action as a pure planner function returning the planned changes; integration test that after "Accept 2B values" the voucher is balanced and re-matches.
```

## BATCH 6D — GSTR-1 and GSTR-3B "already prepared" views

**UPLOAD:** `electron/engine/gst/gstr1EnginePatch.ts`, `electron/engine/gst/gstr3bEnginePatch.ts`, `electron/engine/gst/gstr3bItcBridge.ts`, `src/components/gst/Gstr3bSetOffCard.tsx`, the GSTR-1 and GSTR-3B tab components (find with `Get-ChildItem src\components\gst -Recurse -Filter "*Gstr1*","*Gstr3b*"`)

**PROMPT:**
```
GOAL: GSTR-1 and GSTR-3B tabs open already filled from the books, with every number explainable and every problem fixable in place.
1. GSTR-1: tables in the portal's order (4A B2B, 4B, 5 B2C large, 6 exports, 7 B2C small by rate, 8 nil/exempt, 9 amendments/CDN, 12 HSN summary, 13 documents issued)
   as collapsible cards with count + taxable + tax. Clicking a number opens the list of vouchers behind it; clicking a voucher opens it.
   Validation badges per table (missing GSTIN on B2B, wrong place of supply, HSN missing, 4/6-digit HSN rule per applicability).
2. GSTR-3B: Table 3.1, 3.2, 4 (ITC: available, reversed, ineligible), 5, 6.1 with the same drill-down; ITC rows pull from the 2B reconciliation result (6C).
   Show the tax payment/set-off plan (Rule 88A order, existing engine) in plain steps: "Pay Rs X IGST from IGST credit, Rs Y from cash" - with the cash amount in large type.
3. "Differences vs last filed / vs books" strip with reasons.
4. Export: portal-ready JSON for offline upload (use the format the existing engines already produce; confirm against the government's published offline-tool schema in CHANGELOG as VERIFY), plus a printable PDF summary and Excel.
5. Nothing here may crash on empty data; empty states explain what is missing and link to it.
6. Only sections that are applicable (6A) are shown; Rule 86B / 88A / 31D notes appear only when they affect this company's numbers.
TESTS: totals in each table equal the sum of listed vouchers (property-style test with generated vouchers).
```

## BATCH 6E — Interlink vouchers, ledgers and GST (smart entry)

**UPLOAD:** `src/components/vouchers/VoucherModal.tsx`, `src/components/vouchers/VoucherHeaderMetaRow.tsx`, `src/components/vouchers/VoucherPartyCard.tsx`, `src/components/vouchers/voucherTaxRecalculator.ts`, `src/shared/gstApplicability.ts`

**PROMPT:**
```
GOAL: GST feels built into entry, not a separate module.
1. Party: when a party GSTIN is entered, validate format + checksum offline (pure function, tested), derive state and set place of supply and Intra/Inter-state automatically;
   warn on mismatch with the party's state. Show registration type if stored.
2. Sales voucher: show Rule 46 invoice checklist chips ONLY if applicable (6A): missing GSTIN on B2B above limit, HSN digits required, place of supply, reverse-charge flag.
   Show the Export section only when applicable. e-invoice / e-way bill reminder chip only when thresholds apply (value > limit).
3. Purchase voucher: ITC eligibility selector (eligible / ineligible-Sec 17(5) / blocked / capital goods / RCM) defaulting sensibly; chip "In 2B: yes / no / not imported" once a 2B is loaded for that supplier and invoice no.
4. Live footer: "GST payable effect: Output Rs x, ITC Rs y" for the voucher.
5. Warnings never block saving (except real accounting errors like Dr != Cr), always include "Fix" shortcuts.
6. Ledger links: GST ledgers show a "Matches GSTR-3B? (difference Rs 0.00)" badge in their statement header.
7. All of this driven by useGstApplicability(); if not applicable the UI element does not render.
Keep VoucherModal <300 lines by extracting sections; do not change posting logic.
```

---

## BATCH 7A — Scan: "premium" experience

**UPLOAD:** all scan UI files from Phase 1 (`ScanBillView.tsx`, `ScanResultPanel.tsx`, `ScanDropZone.tsx`, `readBillFile.ts`), `scan-engine/src/review/reviewModel.ts`, `scan-engine/src/match/*` (the fuzzy matching files), `scan-engine/src/gst/*` (names only if large)

**PROMPT:**
```
GOAL: Scanning should feel like a top-tier product: drop a bill, watch it get understood, fix one or two highlighted things, done.
1. Visual verification: show the bill image/PDF page with colored boxes over each extracted value; clicking a field on the right highlights its source box on the left and vice-versa (use word boxes). Confidence colors with semantic tokens (green/amber/red) and text labels, not color only.
2. Auto-cleanup before OCR: auto-rotate, deskew, crop to the page edges, brighten; show "Enhanced" toggle (before/after).
3. Smart checks, each with a plain sentence and a one-click fix: GSTIN checksum, state code vs GSTIN, tax split (CGST=SGST, or IGST) vs place of supply, line amounts add to taxable, taxable + tax + round-off = total, invoice date within the financial year, duplicate bill (same supplier + invoice no. OR same file hash) -> "Already entered as Purchase #123 on ..." (link).
4. Supplier match: by GSTIN first, then fuzzy name; if no supplier: "Create supplier" mini-form prefilled (name, GSTIN, state, address) - saves into masters via the proper engine.
5. Item match: by supplier's earlier bills, then fuzzy name; HSN suggestion via the HSN directory; show GST % and let user accept all with one key (Ctrl+Enter). Learn corrections per supplier (existing template saving).
6. 2B awareness: if a 2B is imported for the period, show "This invoice is in GSTR-2B" or "Not in 2B yet - ITC may be delayed".
7. Batch mode: process many files; a review queue "Next bill" (Alt+Right) showing only the bills that need attention; clean bills can be bulk-created as Purchase DRAFTS (never posted automatically).
8. Mobile-photo tips panel when OCR confidence is low ("Hold phone straight, good light, include all four corners").
9. Speed: show first results within seconds (text first, then refine), cancel button, memory-safe sequential processing.
TESTS: checks (GSTIN checksum, totals), duplicate detection, queue ordering.
```

## BATCH 7B — Voice: "premium" assistant

**UPLOAD:** voice UI files from Phase 2 (`VoiceAssistantView.tsx`, `useVoiceAssistant.ts`, `VoiceCommandBar.tsx`), `voice-engine/src/intents/command.ts`, `src/components/layout/` file that holds the global shortcuts (find with `Select-String -Path src -Pattern "Ctrl+N" -Recurse`)

**PROMPT:**
```
GOAL: An assistant that is quick and trustworthy.
1. Global access: Ctrl+Shift+V opens a compact floating voice/command bar on ANY screen (ModalShell-style overlay, Esc closes). Hold-to-talk with the Space key while the bar is focused; or click-to-toggle.
2. Answers as small cards, not text: balance card (with Dr/Cr), sales-this-month mini bar chart, "who owes me" top-5 list with "Send reminder text" (copyable message), GST payable card.
   Every card has "Open full report".
3. Follow-ups with context: "and last month?", "show details", "only Ramesh", "make it 6000" modify the previous result/draft.
4. Confirm by voice or key: "yes / haan / confirm" or Enter. Safety rules for money amounts stay (typed confirmation above a limit; never auto-post; drafts only).
5. Suggestions: a "Try saying" panel adapts to the company (uses top parties and recent items).
6. Corrections: if the transcript is wrong, the user edits the text and the app learns the alias (e.g. "Ramesh" -> "Ramesh Traders") saved in SQLite.
7. Privacy and trust UI: a visible "Offline - audio never saved" badge, mic level indicator, and a tiny history of the last 10 commands (text only, with an on/off setting).
8. Accessibility: full keyboard, screen-reader labels, visible focus.
TESTS: follow-up resolution (pure function mergeFollowUp(previousCommand, text)), alias learning, card builders.
```

---

## BATCH 8A — "AI Brief": the copy-ready prompt that teaches any chatbot how LekhaPro works

**UPLOAD:** `src/shared/pluginPromptBuilder.ts`, `src/shared/pluginTypes.ts`, `electron/engine/plugin/pluginValidator.ts`, `electron/engine/plugin/pluginSqlGuard.ts`, `src/components/plugin/PluginPromptTab.tsx`, `electron/migrations/001_init.sql` (or a schema dump: run `sqlite3 company.db ".schema"` and upload that text instead if you can)

**PROMPT:**
```
GOAL: A "Copy AI Brief" button that produces a complete, self-contained document. Any chatbot that reads it can write a correct LekhaPro plugin. Two clearly separated parts:
PART 1 (auto-generated, read-only): "How LekhaPro works"
PART 2 (empty box for the user): "What I want" - plain language, any language.

TODAY: buildPluginPrompt() only has a short header; the chatbot knows nothing about tables, columns, money units or valid fields, so results are unreliable.

PART 1 MUST INCLUDE (generated from code, so it never goes stale):
1. What the software is; the golden rules in plain words: money in integer paise (1 rupee = 100), quantities in milli-units (1 piece = 1000), vouchers are never deleted, plugins cannot run code or use the internet.
2. The plugin file format: JSON Schema (from the validator, single source of truth), allowed capabilities, allowed field names, limits (5000 rows, 5 s).
3. A DATA DICTIONARY: only the tables/columns plugins are allowed to read (use the same allow-list as pluginSqlGuard), each column with a one-line meaning, type, and units (e.g. "total_paise: integer, rupees x 100"), key relationships (vouchers -> voucher_entries -> ledgers; stock_movements -> stock_items), voucher types list, ledger group names. Add a small hand-written glossary file src/shared/pluginDictionary.ts with the descriptions; a test fails if the allow-list has a column without a description.
4. 6 worked examples (user request -> correct plugin JSON): month-wise sales by customer; items below reorder level; party outstanding aging buckets; GST rate-wise sales summary; export template for a CA (CSV columns); a voucher validation rule (e.g. warn if a Sales discount exceeds 10%).
5. Output rules for the chatbot: "Reply with ONLY the JSON in one code block. If anything is unclear, ask me up to 3 questions first. Never invent table or column names. Use only columns listed in the data dictionary. Add a short plain-English 'whatItDoes' and 'dataItReads' field."
6. Self-check list the chatbot must run before answering.
PRIVACY: Part 1 contains ZERO company data (no names, no amounts). Optional checkbox "Include my ledger group names and voucher types" default ON (structure only); "Include my ledger names" default OFF with a warning that this sends names to the chatbot.
UI: PluginPromptTab shows: [Copy AI Brief] [Save as .md file], a text area "Describe what you want", a combined preview, and a counter of characters. The final prompt = Part 1 + Part 2. Variants: Create new / Fix an error (user pastes the error message shown by the app) / Change an existing plugin (select it; its JSON is included).
Keep files <300 lines; split the builder into builder + dictionary + examples files. Tests: snapshot of structure (not whole text), dictionary completeness, no data leakage test (build with a DB containing a fake ledger name; assert it is absent unless the checkbox is on).
```

## BATCH 8B — Richer, still-safe plugin capabilities

**UPLOAD:** `src/shared/pluginTypes.ts`, `electron/engine/plugin/pluginValidator.ts`, `electron/engine/plugin/pluginRunner.ts`, `electron/engine/plugin/pluginRunnerWorker.ts`, `electron/engine/plugin/pluginSqlGuard.ts`

**PROMPT:**
```
GOAL: Extend plugins to cover what real users ask for, WITHOUT executing AI-written code.
Keep the existing capabilities (custom_report, voucher_rule, dashboard_kpi, export_template) and add:
1. report parameters: date range, party, item, voucher type, rendered as a filter bar; values are bound as SQL parameters (never string-concatenated).
2. computed columns with a tiny safe expression language (own parser, no eval / no Function): + - * / %, comparisons, if(), round(), sum/avg/min/max, paise-aware helpers rupees(x), and column references. Hard limits on expression size and depth. Fully unit tested including hostile inputs.
3. grouping, sorting, totals row, simple charts (bar/line) described declaratively.
4. new capability 'reminder_rule': "when this query returns rows, show an alert card on the dashboard" (e.g. cheques due, bills overdue > 60 days), with a schedule (on open / daily).
5. new capability 'import_mapper': describes how to map columns of any CSV/Excel layout to a voucher DRAFT list. Output is ONLY drafts shown in a review screen; user confirms; posting goes through postVoucher. Never posts directly.
6. new capability 'gst_check': an extra validation query that adds rows to the GST "Needs your attention" list (read-only).
7. Versioning: schemaVersion "1.1" accepted, "1.0" still accepted; unknown fields rejected with a message the AI can use to fix the file.
8. Error messages are written for a chatbot to fix: path to the bad field, what was expected, an allowed-values list.
Security: parameterized SQL only; same single-SELECT guard; database opened read-only in the worker; row/time caps; reject __proto__/constructor/prototype at any depth.
Tests for the expression parser and each capability's validator.
```

## BATCH 8C — Install, preview and manage plugins (the trust layer)

**UPLOAD:** `src/components/plugin/AiPluginStudioView.tsx`, `src/components/plugin/PluginInstallTab.tsx`, `src/components/plugin/PluginListTab.tsx`, `src/components/plugin/usePluginApi.ts`, `electron/db/queries/pluginDomainRouter.ts`

**PROMPT:**
```
GOAL: A non-technical user pastes (or drops a .lekhaplugin.json file) and feels safe.
1. Install flow in 4 steps: Paste/Drop -> Check -> Review -> Enable.
2. Check: validator results in plain language. On errors show them and a button "Copy a fix request for my AI" which builds the 'fix_error' prompt (error list + the user's JSON + the AI Brief reference).
3. Review screen: "What this plugin does" (from whatItDoes), "Data it reads" (tables in plain words: 'sales vouchers, party names'), "It cannot change your books" badge, a PREVIEW with real data (first 20 rows, runs in the sandbox) for reports/KPIs, or the list of drafts for import mappers.
4. Enable/disable/uninstall; version history with rollback; duplicate-name handling; "Export plugin" for sharing with another company file; each action in the audit log.
5. Where plugins appear: Reports menu section "My reports", dashboard KPI cards, voucher validations in the voucher footer, GST attention list; each item shows a small "Plugin" tag.
6. Runtime errors show a friendly card with "Copy fix request" (includes the runtime error text, never data rows).
7. Plugin results can be exported to CSV through csvSanitizer (formula-injection safe) and printed.
8. Settings: "Allow plugins" master switch (off by default for new companies, owner/admin role only).
9. Empty state tells the 3-step story with a "Copy AI Brief" button.
Keep each file <300 lines. Tests: install state machine (pure), role checks, rollback.
```

## BATCH 8D — Starter plugin library + user guide

**UPLOAD:** `src/shared/pluginDictionary.ts` (from 8A), `src/shared/pluginTypes.ts`, `electron/engine/plugin/pluginValidator.ts`

**PROMPT:**
```
GOAL: Ship 10 ready-made, validated plugins users can install in one click, which also act as examples for the AI Brief.
Create them as JSON under electron/templates/plugins/ and a "Library" tab: 
1. Party-wise outstanding aging (0-30/31-60/61-90/90+)  2. Monthly sales vs purchases  3. Top 20 items by sales value  4. Slow-moving stock (no sale in 90 days)
5. GST rate-wise sales summary  6. Cheques due this week reminder  7. Overdue bills alert (>60 days)  8. CA export pack (sales and purchase register CSV)
9. Discount watch (voucher rule: warn on discount over 10%)  10. Bank statement CSV import mapper (draft receipts/payments).
Each has: name, plain description, whatItDoes, dataItReads, and a test that the validator accepts it and that running it on a small seeded test DB returns expected rows.
Also write docs/PLUGIN_USER_GUIDE.md (plain language, screenshots placeholders): "Add a feature to your software using any AI in 5 minutes".
```
