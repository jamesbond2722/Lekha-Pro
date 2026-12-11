# LekhaPro Release & Clean-VM Verification Checklist

Run these commands in order inside Anti-Gravity on Windows after extracting the Master Overlay:

1. `npm install` (installs pinned Electron `45.7.0`, `electron-builder@26.18.0`, `pdfjs-dist@4.10.38`, `tesseract.js@5.1.1`, `jsqr@1.4.0`, and rebuilds `better-sqlite3`)
2. `node scripts/copy-ocr-assets.mjs`
3. `npm run check` (runs `typecheck`, `lint`, full `vitest`, `check:colors`, `check:wording`, `check:modals`, `check:encoding`, `check:no-silent-catch`, `check:samples`)
4. `npm run test:golden` (runs synthetic Scan + Voice golden accuracy gates)
5. `npm audit --omit=dev`
6. `npm run dist`
7. `npm run smoke:packaged` (verifies `release/win-unpacked/LekhaPro.exe` headless)
8. **Clean Windows 10/11 VM Manual Walkthrough (Network Disconnected):**
   - Install `.exe`, open app, create `Demo Traders Private Limited` (`29ABCDE1234F1ZW`).
   - Post a Sales voucher with 2 items (`Enter` adds row 2, `Disc %` / `Disc ₹` sync) + ₹700 taxable Freight charge; verify GST Health Checks show 0 mismatches.
   - Open Ledger Statement (`Alt+F1` Detailed): confirm Dr/Cr lines print on separate aligned rows.
   - Open Scan Purchase Bill: drop PDF, JPG, CSV, and E-Invoice JSON; verify green/amber/red counts.
   - Press `Ctrl+Shift+V` (or open Voice Assistant): click chips and dictate `"received five thousand from Sample Customer A in cash"` and `"पाँच हज़ार Sample Customer A से कैश मिला"`.
