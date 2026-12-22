const path = require('path');

const APPIUM_PLATFORM = (process.env.APPIUM_PLATFORM || 'MobileWeb').trim();
const APPIUM_APP_PATH = (process.env.APPIUM_APP_PATH || '').trim();
const APPIUM_HOST = process.env.APPIUM_HOST || '127.0.0.1';
const APPIUM_PORT = Number(process.env.APPIUM_PORT || 4723);

const BASE_URL = (
  process.env.BASE_URL ||
  (APPIUM_APP_PATH ? 'https://localhost' : 'https://Sarvarayud.github.io/SPIC-7-Agroguard')
).replace(/\/+$/, '');

const REPO_SLUG = process.env.GITHUB_REPOSITORY || 'Sarvarayud/SPIC-7-Agroguard';
const [OWNER, REPO_NAME] = REPO_SLUG.split('/');
const DEFAULT_REPORT_URL = `https://${OWNER}.github.io/${REPO_NAME}/reports/latest/execution-report.html`;

const BUILD_NUMBER = String(process.env.BUILD_NUMBER || process.env.GITHUB_RUN_NUMBER || 'local');
const REPORT_URL = (process.env.REPORT_URL || DEFAULT_REPORT_URL).trim();

const REPO_ROOT = path.resolve(__dirname, '../..');
const TEST_RESULTS_ROOT = path.join(REPO_ROOT, 'Test Results');

module.exports = {
  APPIUM_PLATFORM,
  APPIUM_APP_PATH,
  APPIUM_HOST,
  APPIUM_PORT,
  BASE_URL,
  BUILD_NUMBER,
  REPORT_URL,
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
  LEGACY_EXCEL_PATH: path.resolve(__dirname, '../reports/AgroGuard_Appium_E2E_Test_Report.xlsx'),
};
