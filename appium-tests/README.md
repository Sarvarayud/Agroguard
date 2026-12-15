# AgroGuard AI — Appium Mobile E2E Test Suite

## Structure
- `appium-tests/package.json` — Dependencies (`appium`, `webdriverio`, `exceljs`)
- `appium-tests/tests/app-e2e-tests.js` — 315+ live Mobile E2E test cases covering mobile touch/Pixel 7 layout, bottom navigation, hamburger drawer, rear-camera upload, OTP auth, GPS region detection, ML yield & disease screens, Leaflet map, expenses, analytics, AI voice/chat assistant, and profile/logout.
- `appium-tests/reports/AgroGuard_Appium_E2E_Test_Report.xlsx` — Excel workbook with `Summary` (formulas + module table) and `Test Case Details` sheets.

## Running
### 1. Mobile Emulation Mode (Pixel 7 412x915 touch via WebdriverIO)
Ensure backend (`4000`) and frontend (`5173`) are running, then run:
```powershell
cd C:\Users\Sarva\OneDrive\Desktop\Agroguard\agroguard-ai\appium-tests
npm test
```

### 2. Real Android Device / Emulator Mode via Appium 2 (`UiAutomator2`)
Start Appium server with `uiautomator2` and Chrome / APK on a connected device/emulator (`adb devices`):
```powershell
npx appium --port 4723 --allow-insecure=chromedriver_autodownload
$env:APPIUM_PLATFORM = "Android"
$env:DEVICE_NAME = "Pixel_7_API_34"
npm test
```
