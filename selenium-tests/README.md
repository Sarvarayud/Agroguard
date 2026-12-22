# AgroGuard AI — GitHub Pages Deployment & Live Selenium E2E Guide

## Folder Structure
```text
selenium-tests/
├── config/
│   └── testConfig.js            # Resolves BASE_URL (rejects localhost unless overridden) & report paths
├── pages/
│   ├── BasePage.js              # Base Page Object Model (navigation, waits, React input helper, screenshots)
│   ├── AuthPage.js              # Splash, Onboarding, Login, OTP, Registration, Safety & Location POM
│   └── AppPages.js              # Dashboard, Disease, Yield, Weather, Market, Farm & Profile POM
├── utils/
│   └── reportGenerator.js       # Writes Excel, HTML, Markdown Summary, and Execution Logs
├── tests/
│   └── login-tests.js           # Full Selenium E2E test suite (300+ live browser checks)
└── package.json

Test Results/
├── Excel/
│   └── Automation_Test_Report.xlsx
├── HTML/
│   └── execution-report.html
├── Screenshots/
├── Logs/
│   └── execution.log
└── Summary/
    └── summary.md
```

## Repository Settings (One-Time Setup)
The workflow enables GitHub Pages automatically via `actions/configure-pages@v5` (`enablement: true` with `pages: write` and `id-token: write`).
If your GitHub account or org restricts automated enablement, open **Settings -> Pages** on GitHub and set:
- **Source:** `GitHub Actions`
- No extra repository secrets are required (`GITHUB_TOKEN` is provided automatically).

## Local Execution (Against Live GitHub Pages Only)
```powershell
cd selenium-tests
npm install
$env:BASE_URL = "https://Sarvarayud.github.io/SPIC-7-Agroguard/"
npm test
```

## CI/CD Execution
- `.github/workflows/deploy-and-test.yml` runs automatically on every `push` to `main`, `pull_request`, and `workflow_dispatch`.
- Build & Deploy job compiles `web/frontend` with `VITE_BASE_PATH=/<repo>/`, publishes to GitHub Pages, verifies HTTP `200`, and triggers the Selenium E2E job against `https://<username>.github.io/<repo>/`.
- Reports (`Automation_Test_Report.xlsx`, `execution-report.html`, `Screenshots/`, `Logs/`, `summary.md`) are always uploaded as GitHub Action artifacts and published to the Actions Summary.
