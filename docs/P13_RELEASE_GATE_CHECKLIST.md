# LekhaPro — Phase P13 Final Release Gate & Offline Windows Smoke Checklist

## 1. Automated Verification Gate (Run in Antigravity)
Run these commands in order and confirm every step exits with code 0:

```powershell
npm run typecheck
npm run check:encoding
npm run check:no-direct-clipboard
npm run check:colors
npm run check:dead-buttons
npm test
```

## 2. Build & NSIS Windows Installer
```powershell
npm run build
npm run dist:win
```
Confirm the generated `.exe` installer appears under `release/`.

## 3. Clean Windows Machine Offline Smoke Test (NO Internet)
Disconnect Wi-Fi / Ethernet before starting:
1. Install LekhaPro from the NSIS `.exe` and launch it.
2. **Backup Gate (P0):** Click the bottom status bar backup indicator → creates a `.lekhabak` backup and flips to green `Backed up <time>`.
3. **Copy & Plugin Studio (P1/P12):** Open AI Plugin Studio → run **Check & Review** (no `pluginValidate` error) → click **Copy AI Brief** → paste into Windows Notepad.
4. **Themes & Indic Fonts (P2):** Switch through all 5 themes and toggle **Comfortable / Compact** density; switch to **Kannada** or **Hindi** and verify crisp, unclipped text.
5. **Monthly-First Drill-Down (P3/P4):** From **Profit & Loss**, press Enter on any ledger → opens **Monthly Summary + Chart** first; click a bar twice to drill into vouchers; press **Esc** to unwind.
6. **Voucher View (P5):** Open **Sales #1** → opens in **Detailed** view with items, GST Summary by Rate, and Amount in Words, with zero input boxes in Read-Only mode.
7. **Reports & Year-End Pack (P6):** Open **Reports → Year-End CA Pack** → verify Pre-Checks and export the `.zip` workbook.
8. **GST Hub (P7):** Select **March 2026** → confirm Step 8 shows **Due 20-04-2026**, ITC shows **Pending 2B import** when 2B is not loaded, and GSTR-1 shows the guided Validate → Download JSON flow.
9. **Proposed Entries & Workbench (P8):** Propose a Depreciation Journal or Negative Stock fix → approve in **Proposed Entries** → confirm backup + posting + **Undo**.
10. **AI Models, Scan & Entry Chat (P9/P10/P11):** Open **Settings → AI Models (Offline)** → click **Run Self-Test**; test a digital PDF in **Scan Purchase Bill**; test `received 5000 from Sanjay in cash` in **Entry Chat**.
