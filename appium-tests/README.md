# AgroGuard AI — Appium Android E2E & GitHub Pages Report Hosting

## Structure
```text
appium-tests/
├── config/
│   └── appiumConfig.js          # Appium capabilities target, APK path, build number & report URL config
├── pages/
│   └── AppiumBasePage.js        # Mobile Page Object navigation, screenshot capture & logger
├── utils/
│   └── reportGenerator.js       # Excel, HTML (with screenshots/log links), Summary MD & execution.log
├── tests/
│   └── app-e2e-tests.js         # 315+ Appium Mobile E2E tests (Android APK WebView & Pixel 7 MobileWeb)
└── package.json

Test Results/
├── Excel/Automation_Test_Report.xlsx
├── HTML/execution-report.html
├── Screenshots/
├── Logs/execution.log
└── Summary/summary.md
```

## GitHub Pages Report URLs
- Latest report: `https://Sarvarayud.github.io/SPIC-7-Agroguard/reports/latest/execution-report.html`
- Archived history: `https://Sarvarayud.github.io/SPIC-7-Agroguard/reports/history/build-<run_number>/execution-report.html`

## Running Locally Against Android Emulator / Device APK
```powershell
cd appium-tests
npm install
npx appium driver install uiautomator2
npx appium --port 4723 --allow-insecure=chromedriver_autodownload
```
In another terminal:
```powershell
$env:APPIUM_PLATFORM = "Android"
$env:APPIUM_APP_PATH = "..\web\frontend\android\app\build\outputs\apk\debug\app-debug.apk"
npm test
```

## Running Locally in Mobile Emulation (`MobileWeb`)
```powershell
cd appium-tests
$env:APPIUM_PLATFORM = "MobileWeb"
$env:BASE_URL = "https://Sarvarayud.github.io/SPIC-7-Agroguard"
npm test
```
