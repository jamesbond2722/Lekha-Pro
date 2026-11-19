@echo off
title LekhaPro — Modern Double-Entry Accounting Desktop App
cd /d "%~dp0"
echo Starting LekhaPro Desktop Application...
npx electron electron/main.cjs
