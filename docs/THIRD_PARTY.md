# Third-Party Dependencies & Licences

All production dependencies are offline-capable and use permissive open-source licences (MIT or Apache-2.0).

| Package | Pinned Version | Licence | Purpose |
|---|---|---|---|
| `better-sqlite3` | `^13.2.0` | MIT | Local encrypted-ready SQLite accounting database |
| `electron-log` | `^5.4.4` | MIT | Local file logging (`Documents/LekhaPro/logs/main.log`) |
| `jsqr` | `1.4.0` | Apache-2.0 | Offline e-invoice QR code decoding fallback |
| `lucide-react` | `^1.16.0` | ISC | Offline vector icons |
| `pdfjs-dist` | `4.10.38` | Apache-2.0 | Offline PDF text extraction and scanned-page rasterization |
| `react` / `react-dom` | `^18.3.1` | MIT | Desktop UI rendering |
| `tesseract.js` | `5.1.1` | Apache-2.0 | Offline WASM OCR fallback (`eng`, `hin`, `kan`) |
| `whisper.cpp` (optional binary) | Release binary | MIT | Offline local speech-to-text (`whisper-server.exe` / `whisper-cli.exe`) |
| `electron` (build) | `45.7.0` | MIT | Desktop runtime |
| `electron-builder` (build) | `26.18.0` | MIT | Windows NSIS installer packaging |
