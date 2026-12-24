const fs = require('fs');
const path = require('path');

let ExcelJS;
try {
  ExcelJS = require('exceljs');
} catch {
  ExcelJS = require(path.resolve(__dirname, '../selenium-tests/node_modules/exceljs'));
}

function findExisting(candidates) {
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

/**
 * Reads any suite's Excel workbook dynamically by finding "status" / description columns
 * from the header row so different sheet schemas never misread pass/fail counts.
 */
async function readSuiteExcel(candidates) {
  const filePath = findExisting(candidates);
  if (!filePath) return null;

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const ws = wb.getWorksheet('Test Case Details') || wb.worksheets[1] || wb.worksheets[0];
  if (!ws || ws.rowCount < 2) {
    return { filePath, total: 0, passed: 0, failed: 0, skipped: 0, rows: [] };
  }

  const hdrRow = ws.getRow(1);
  let statusCol = -1;
  let idCol = 1;
  let catCol = 2;
  let titleCol = 3;

  hdrRow.eachCell((cell, colNumber) => {
    const h = String(cell.value || '').trim().toLowerCase();
    if (h.includes('status')) statusCol = colNumber;
    if (h === 'test case id' || h === 'check id') idCol = colNumber;
    if (h.includes('category') || h.includes('module')) catCol = colNumber;
    if (h.includes('description') || h.includes('test name') || h.includes('test case')) {
      if (!h.includes('id')) titleCol = colNumber;
    }
  });

  if (statusCol === -1) statusCol = 7;

  let passed = 0;
  let failed = 0;
  let skipped = 0;
  const rows = [];

  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const idVal = String(row.getCell(idCol).value || '').trim();
    const rawStatus = String(row.getCell(statusCol).value || '').trim().toUpperCase();
    if (!idVal && !rawStatus) continue;

    if (rawStatus === 'PASS') passed++;
    else if (rawStatus === 'FAIL') failed++;
    else if (rawStatus === 'SKIP') skipped++;

    rows.push({
      id: idVal || `ROW-${r - 1}`,
      category: String(row.getCell(catCol).value || '').trim(),
      title: String(row.getCell(titleCol).value || '').trim(),
      status: rawStatus || 'UNKNOWN',
    });
  }

  return {
    filePath,
    total: passed + failed + skipped,
    passed,
    failed,
    skipped,
    rows,
  };
}

/**
 * Attribute-order-independent JUnit XML parser for Pytest reports.
 */
function readJunitXml(candidates) {
  const filePath = findExisting(candidates);
  if (!filePath) return null;

  const xml = fs.readFileSync(filePath, 'utf8');
  const suiteTag = xml.match(/<testsuite\b([^>]*)>/i);
  if (!suiteTag) return null;

  const attrs = suiteTag[1];
  const getAttr = (name) => {
    const m = attrs.match(new RegExp(`\\b${name}="(\\d+)"`, 'i'));
    return m ? Number(m[1]) : 0;
  };

  const total = getAttr('tests');
  const errors = getAttr('errors');
  const failures = getAttr('failures');
  const skipped = getAttr('skipped');
  const failed = errors + failures;
  const passed = Math.max(0, total - failed - skipped);

  return { filePath, total, passed, failed, skipped, rows: [] };
}

function fmtPct(passed, total) {
  if (!total) return '0.00%';
  return `${((passed / total) * 100).toFixed(2)}%`;
}

async function main() {
  const repoRoot = path.resolve(__dirname, '..');
  const artifactsRoot = path.resolve(process.env.ARTIFACTS_DIR || path.join(repoRoot, '_all_artifacts'));
  const hasArtifactsDir = fs.existsSync(artifactsRoot);

  const pickPaths = (artifactRels, localRels) =>
    hasArtifactsDir
      ? artifactRels.map((r) => path.join(artifactsRoot, r))
      : localRels.map((r) => path.join(repoRoot, r));

  // 1. Selenium Web E2E
  const selData = await readSuiteExcel(
    pickPaths(
      ['selenium-web-e2e-report/AgroGuard_E2E_Test_Report.xlsx', 'selenium-web-e2e-report/selenium-tests/reports/AgroGuard_E2E_Test_Report.xlsx'],
      ['selenium-tests/reports/AgroGuard_E2E_Test_Report.xlsx', 'Test Results/Excel/Automation_Test_Report.xlsx']
    )
  );

  // 2. Appium Mobile E2E
  const appData = await readSuiteExcel(
    pickPaths(
      ['appium-mobile-e2e-report/AgroGuard_Appium_E2E_Test_Report.xlsx', 'appium-mobile-e2e-report/appium-tests/reports/AgroGuard_Appium_E2E_Test_Report.xlsx'],
      ['appium-tests/reports/AgroGuard_Appium_E2E_Test_Report.xlsx']
    )
  );

  // 3. Security Assessment
  let secData = await readSuiteExcel(
    pickPaths(
      ['security-assessment-reports/AgroGuard_Security_Test_Report.xlsx'],
      ['Vulnerability Test Results/AgroGuard_Security_Test_Report.xlsx']
    )
  );
  if (!secData) {
    const secJson = findExisting(
      pickPaths(['security-assessment-reports/security-matrix.json'], ['Vulnerability Test Results/security-matrix.json'])
    );
    if (secJson) {
      const m = JSON.parse(fs.readFileSync(secJson, 'utf8'));
      secData = { filePath: secJson, total: Number(m.totalChecks || 0), passed: Number(m.passed || 0), failed: Number(m.failed || 0), skipped: 0, rows: [] };
    }
  }

  // 4. Load & Performance (k6)
  let loadData = await readSuiteExcel(
    pickPaths(
      ['load-performance-report/AgroGuard_Load_Performance_Report.xlsx'],
      ['load-tests/reports/AgroGuard_Load_Performance_Report.xlsx']
    )
  );
  const loadJsonPath = findExisting(
    pickPaths(['load-performance-report/baseline-load-report.json'], ['load-tests/reports/baseline-load-report.json'])
  );
  const loadJson = loadJsonPath ? JSON.parse(fs.readFileSync(loadJsonPath, 'utf8')) : null;
  if (!loadData && loadJson?.summary) {
    const ls = loadJson.summary;
    const total = Number(ls.slaTotal || 320);
    const passed = Number(ls.slaPassed || 0);
    loadData = { filePath: loadJsonPath, total, passed, failed: Math.max(0, total - passed), skipped: 0, rows: [] };
  }

  // 5. Backend API & ML (Pytest)
  let pytData = await readSuiteExcel(
    pickPaths(
      ['backend-unit-test-report/AgroGuard_Backend_ML_Test_Report.xlsx'],
      ['Test Results/Pytest/AgroGuard_Backend_ML_Test_Report.xlsx']
    )
  );
  const junitFallback = readJunitXml(
    pickPaths(['backend-unit-test-report/junit-results.xml'], ['Test Results/Pytest/junit-results.xml'])
  );
  if (!pytData) pytData = junitFallback;

  const suites = [
    { label: 'Selenium Web E2E Tests (Frontend & Integration)', data: selData, jobResult: process.env.SEL_RESULT || 'success' },
    { label: 'Appium Mobile E2E Tests (Mobile UI)', data: appData, jobResult: process.env.APP_RESULT || 'success' },
    { label: 'Security Assessment & Reports', data: secData, jobResult: process.env.SEC_RESULT || 'success' },
    { label: 'Load Tests & Report (100 VUs / 60s)', data: loadData, jobResult: process.env.LOAD_RESULT || 'success' },
    { label: 'Backend API & ML Unit Tests (Pytest)', data: pytData, jobResult: process.env.PYT_RESULT || 'success' },
  ];

  const missing = suites.filter((s) => !s.data).map((s) => s.label);
  const totals = suites.reduce(
    (acc, s) => {
      if (!s.data) return acc;
      acc.total += s.data.total;
      acc.passed += s.data.passed;
      acc.failed += s.data.failed;
      acc.skipped += s.data.skipped;
      return acc;
    },
    { total: 0, passed: 0, failed: 0, skipped: 0 }
  );

  // Build Consolidated Excel Report
  const outDir = path.join(repoRoot, 'Test Results');
  fs.mkdirSync(outDir, { recursive: true });
  const consolidatedXlsx = path.join(outDir, 'Consolidated_Test_Report.xlsx');

  const wb = new ExcelJS.Workbook();
  wb.creator = 'AgroGuard AI Consolidated CI Reporter';
  wb.created = new Date();

  const wsSum = wb.addWorksheet('Suite Summary');
  wsSum.mergeCells('A1:G1');
  wsSum.getCell('A1').value = 'AgroGuard AI — Consolidated 5-Suite Test Summary Report';
  wsSum.getCell('A1').font = { bold: true, size: 15, color: { argb: 'FFFFFFFF' } };
  wsSum.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E7D32' } };
  wsSum.getRow(1).height = 30;

  wsSum.addRow(['Test Suite', 'Total', 'Passed', 'Failed', 'Skipped', 'Pass Rate', 'Status']);
  wsSum.getRow(2).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  wsSum.getRow(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B5E20' } };

  suites.forEach((s) => {
    const d = s.data || { total: 0, passed: 0, failed: 0, skipped: 0 };
    const ok = Boolean(s.data) && s.jobResult === 'success' && d.failed === 0 && d.total > 0;
    wsSum.addRow([s.label, d.total, d.passed, d.failed, d.skipped, fmtPct(d.passed, d.total), ok ? 'PASS' : 'FAIL']);
  });
  wsSum.addRow([
    'TOTAL',
    totals.total,
    totals.passed,
    totals.failed,
    totals.skipped,
    fmtPct(totals.passed, totals.total),
    missing.length === 0 && totals.failed === 0 && totals.total > 0 ? 'PASS' : 'FAIL',
  ]);
  wsSum.columns = [
    { width: 46 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 14 },
    { width: 12 },
  ];

  const wsAll = wb.addWorksheet('All Test Cases');
  wsAll.views = [{ state: 'frozen', ySplit: 1 }];
  wsAll.columns = [
    { header: 'Test Suite', key: 'suite', width: 34 },
    { header: 'Test Case ID', key: 'id', width: 14 },
    { header: 'Category / Module', key: 'category', width: 28 },
    { header: 'Test Description', key: 'title', width: 48 },
    { header: 'Status', key: 'status', width: 12 },
  ];
  wsAll.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  wsAll.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E7D32' } };

  suites.forEach((s) => {
    if (s.data?.rows?.length) {
      s.data.rows.forEach((r) => wsAll.addRow({ suite: s.label, ...r }));
    }
  });
  await wb.xlsx.writeFile(consolidatedXlsx);

  // Build Markdown Summary
  const webAppUrl = process.env.WEB_APP_URL || 'https://sarvarayud.github.io/SPIC-7-Agroguard/';
  const totalPassPct = fmtPct(totals.passed, totals.total);
  const allOk =
    missing.length === 0 &&
    suites.every((s) => s.jobResult === 'success' && s.data && s.data.failed === 0 && s.data.total > 0);

  const mdLines = [
    '# 📋 AgroGuard AI Final Test Suite Summary',
    '',
    `AgroGuard AI Web App Link: [${webAppUrl}](${webAppUrl})`,
    '',
    '| Test Suite | Total | Passed | Failed | Skipped | Pass Rate | Status |',
    '|---|---:|---:|---:|---:|---:|:---:|',
    ...suites.map((s) => {
      const d = s.data || { total: 0, passed: 0, failed: 0, skipped: 0 };
      const ok = Boolean(s.data) && s.jobResult === 'success' && d.failed === 0 && d.total > 0;
      return `| ${s.label} | ${d.total} | ${d.passed} | ${d.failed} | ${d.skipped} | ${fmtPct(d.passed, d.total)} | ${ok ? '✅ Pass' : '❌ Fail'} |`;
    }),
    `| **TOTAL** | **${totals.total}** | **${totals.passed}** | **${totals.failed}** | **${totals.skipped}** | **${totalPassPct}** | **${allOk ? '✅ Pass' : '❌ Fail'}** |`,
    '',
  ];

  if (loadJson?.summary) {
    const ls = loadJson.summary;
    const lat = ls.latencyMs || {};
    mdLines.push(
      `> **k6 Load Metrics (100 VUs / 60s):** ${ls.totalRequests} requests | **${ls.rps} req/sec** | Latency Avg **${lat.avg}ms** (Min ${lat.min}ms, P95 ${lat.p95}ms, Max ${lat.max}ms)`,
      ''
    );
  }
  if (missing.length > 0) {
    mdLines.push(`> **Missing Artifacts:** ${missing.join(', ')}`, '');
  }

  const mdOut = mdLines.join('\n');
  const summaryMdPath = path.join(outDir, 'Final_Summary.md');
  fs.writeFileSync(summaryMdPath, mdOut, 'utf8');

  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${mdOut}\n`, 'utf8');
  }

  console.log(mdOut);
  console.log(`Consolidated Excel Report Saved: ${consolidatedXlsx}`);

  if (!allOk) {
    if (missing.length) console.error(`Missing report artifacts: ${missing.join(', ')}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Summary generation failed:', err);
  process.exit(1);
});
