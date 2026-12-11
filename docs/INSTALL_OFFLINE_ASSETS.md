# Installing One-Time Offline Assets (OCR & Voice)

LekhaPro makes **zero external network calls** at runtime. Place the following open-source model files once before running `npm run dist`:

## 1. Offline Bill OCR (Tesseract)
1. Download the fast traineddata files from the official `tesseract-ocr/tessdata_fast` repository:
   - `public/ocr/lang/eng.traineddata`
   - `public/ocr/lang/hin.traineddata`
   - `public/ocr/lang/kan.traineddata`
2. Run:
   ```powershell
   npm install
   node scripts/copy-ocr-assets.mjs
   ```

## 2. Offline Speech-to-Text (`whisper.cpp`)
1. Download the official Windows x64 release package from `ggml-org/whisper.cpp` releases and extract `whisper-server.exe` (preferred for fast warm inference), `whisper-cli.exe`, and its `.dll` files into:
   - `resources/whisper/`
2. Download the multilingual model (`ggml-base.bin`, ~140 MB; optionally `ggml-small.bin`, ~470 MB — never `.en` models) into:
   - `resources/whisper/models/ggml-base.bin`
3. **Windows Prerequisite:** `whisper.cpp` binaries require the **Microsoft Visual C++ 2015–2022 Redistributable (x64)** on clean Windows 10/11 machines.

## 3. Code Signing (Production Releases)
Set `CSC_LINK` (path or base64 `.pfx` certificate) and `CSC_KEY_PASSWORD` in your Windows build environment before running `npm run dist`. Without these variables, `npm run dist` builds an unsigned installer for local QA.
