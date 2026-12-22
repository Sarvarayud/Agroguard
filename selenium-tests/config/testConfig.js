const path = require('path');

function resolveBaseUrl() {
  const raw = (
    process.env.BASE_URL ||
    process.env.PAGES_URL ||
    'https://Sarvarayud.github.io/SPIC-7-Agroguard'
  ).trim();

  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(raw) && process.env.ALLOW_LOCALHOST !== 'true') {
    throw new Error(
      `BASE_URL ("${raw}") points to localhost. Live E2E tests must target the deployed GitHub Pages URL (https://<username>.github.io/<repo>/).`
    );
  }

  return raw.replace(/\/+$/, '');
}

const BASE_URL = resolveBaseUrl();
const DISPLAY_URL = `${BASE_URL}/`;
const REPO_ROOT = path.resolve(__dirname, '../..');
const TEST_RESULTS_ROOT = path.join(REPO_ROOT, 'Test Results');

module.exports = {
  BASE_URL,
  DISPLAY_URL,
  REPO_ROOT,
  TEST_RESULTS_ROOT,
  EXCEL_DIR: path.join(TEST_RESULTS_ROOT, 'Excel'),
  EXCEL_PATH: path.join(TEST_RESULTS_ROOT, 'Excel', 'Automation_Test_Report.xlsx'),
  HTML_DIR: path.join(TEST_RESULTS_ROOT, 'HTML'),
  HTML_PATH: path.join(TEST_RESULTS_ROOT, 'HTML', 'execution-report.html'),
  SCREENSHOTS_DIR: path.join(TEST_RESULTS_ROOT, 'Screenshots'),
  LOGS_DIR: path.join(TEST_RESULTS_ROOT, 'Logs'),
  LOG_PATH: path.join(TEST_RESULTS_ROOT, 'Logs', 'execution.log'),
  SUMMARY_DIR: path.join(TEST_RESULTS_ROOT, 'Summary'),
  SUMMARY_PATH: path.join(TEST_RESULTS_ROOT, 'Summary', 'summary.md'),
  LEGACY_EXCEL_PATH: path.resolve(__dirname, '../reports/AgroGuard_E2E_Test_Report.xlsx'),
  TIMEOUT_MS: Number(process.env.SELENIUM_TIMEOUT_MS || 12000),
};
