const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function writeExcelWorkbook(filePath, results, totalDurationMs, displayUrl) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const wb = new ExcelJS.Workbook();
  wb.creator = 'AgroGuard AI Live E2E Suite';
  wb.created = new Date();

  const passedCount = results.filter((r) => r.status === 'PASS').length;
  const failedCount = results.filter((r) => r.status === 'FAIL').length;
  const skippedCount = results.filter((r) => r.status === 'SKIP').length;
  const passPct = Number(((passedCount / Math.max(1, results.length)) * 100).toFixed(2));
  const lastDetailRow = results.length + 1;

  const summary = wb.addWorksheet('Summary');
  summary.views = [{ showGridLines: true }];
  summary.mergeCells('A1:F1');
  const titleCell = summary.getCell('A1');
  titleCell.value = 'AgroGuard AI — Live GitHub Pages Selenium E2E Test Report';
  titleCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E7D32' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  summary.getRow(1).height = 34;

  const metaRows = [
    ['Deployment URL', displayUrl, 'Execution Date', new Date().toISOString()],
    ['Browser Engine', 'Chrome Headless (Selenium WebDriver)', 'Total Duration (s)', (totalDurationMs / 1000).toFixed(2)],
  ];
  metaRows.forEach((row, idx) => {
    const r = summary.getRow(idx + 3);
    r.values = row;
    r.getCell(1).font = { bold: true };
    r.getCell(3).font = { bold: true };
  });

  summary.getRow(6).values = ['Metric', 'Value', 'Notes'];
  summary.getRow(6).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B5E20' } };
  });

  summary.getRow(7).values = ['Total Test Cases Executed', { formula: `COUNTA('Test Case Details'!A2:A${lastDetailRow})`, result: results.length }, 'Live GitHub Pages browser assertions'];
  summary.getRow(8).values = ['Passed', { formula: `COUNTIF('Test Case Details'!G2:G${lastDetailRow},"PASS")`, result: passedCount }, 'Verified passing on deployed site'];
  summary.getRow(9).values = ['Failed', { formula: `COUNTIF('Test Case Details'!G2:G${lastDetailRow},"FAIL")`, result: failedCount }, 'Failures with screenshots captured'];
  summary.getRow(10).values = ['Skipped', { formula: `COUNTIF('Test Case Details'!G2:G${lastDetailRow},"SKIP")`, result: skippedCount }, 'Skipped cases'];
  summary.getRow(11).values = ['Pass Rate (%)', { formula: `IF(B7=0,0,ROUND((B8/B7)*100,2))`, result: passPct }, 'Percentage of passing tests'];

  const modules = [...new Set(results.map((r) => r.module))];
  summary.getRow(13).values = ['Module Name', 'Total Cases', 'Passed', 'Failed', 'Pass Rate (%)', 'Avg Duration (ms)'];
  summary.getRow(13).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E7D32' } };
  });

  modules.forEach((mod, idx) => {
    const rowNum = 14 + idx;
    const modRows = results.filter((r) => r.module === mod);
    const modPass = modRows.filter((r) => r.status === 'PASS').length;
    const modFail = modRows.length - modPass;
    const avgMs = Math.round(modRows.reduce((s, r) => s + r.durationMs, 0) / Math.max(1, modRows.length));

    summary.getRow(rowNum).values = [
      mod,
      { formula: `COUNTIF('Test Case Details'!B2:B${lastDetailRow},"${mod}")`, result: modRows.length },
      { formula: `COUNTIFS('Test Case Details'!B2:B${lastDetailRow},"${mod}",'Test Case Details'!G2:G${lastDetailRow},"PASS")`, result: modPass },
      { formula: `COUNTIFS('Test Case Details'!B2:B${lastDetailRow},"${mod}",'Test Case Details'!G2:G${lastDetailRow},"FAIL")`, result: modFail },
      { formula: `IF(B${rowNum}=0,0,ROUND((C${rowNum}/B${rowNum})*100,1))`, result: Number(((modPass / Math.max(1, modRows.length)) * 100).toFixed(1)) },
      avgMs,
    ];
  });

  summary.columns = [
    { width: 34 },
    { width: 22 },
    { width: 18 },
    { width: 24 },
    { width: 16 },
    { width: 18 },
  ];

  const details = wb.addWorksheet('Test Case Details');
  details.views = [{ state: 'frozen', ySplit: 1 }];
  details.autoFilter = 'A1:L1';
  details.columns = [
    { header: 'Test Case ID', key: 'id', width: 12 },
    { header: 'Test Category', key: 'module', width: 28 },
    { header: 'Test Description', key: 'title', width: 38 },
    { header: 'Input / Action', key: 'input', width: 32 },
    { header: 'Expected Result', key: 'expected', width: 34 },
    { header: 'Actual Result', key: 'actual', width: 38 },
    { header: 'Pass/Fail Status', key: 'status', width: 14 },
    { header: 'Execution Time (ms)', key: 'durationMs', width: 16 },
    { header: 'Page URL', key: 'url', width: 42 },
    { header: 'Executed At', key: 'timestamp', width: 24 },
    { header: 'Error Details', key: 'errorDetails', width: 34 },
    { header: 'Failure Reason', key: 'failureReason', width: 34 },
  ];

  const headerRow = details.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E7D32' } };
  headerRow.height = 24;

  results.forEach((r) => {
    const row = details.addRow({
      ...r,
      errorDetails: r.status === 'FAIL' ? r.actual : 'None',
      failureReason: r.status === 'FAIL' ? `Expected "${r.expected}" but observed "${r.actual}"` : 'N/A',
    });
    const statusCell = row.getCell('status');
    statusCell.font = { bold: true, color: { argb: r.status === 'PASS' ? 'FF1B5E20' : 'FFB71C1C' } };
    statusCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: r.status === 'PASS' ? 'FFE8F5E9' : 'FFFFEBEE' },
    };
    statusCell.alignment = { horizontal: 'center' };
  });

  await wb.xlsx.writeFile(filePath);
}

function writeHtmlReport(filePath, results, totalDurationMs, displayUrl) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  const skipped = results.filter((r) => r.status === 'SKIP').length;
  const pct = ((passed / Math.max(1, results.length)) * 100).toFixed(2);
  const rowsHtml = results
    .map(
      (r) => `<tr class="${r.status.toLowerCase()}">
        <td>${escapeHtml(r.id)}</td>
        <td>${escapeHtml(r.module)}</td>
        <td>${escapeHtml(r.title)}</td>
        <td>${escapeHtml(r.expected)}</td>
        <td>${escapeHtml(r.actual)}</td>
        <td><span class="badge ${r.status.toLowerCase()}">${escapeHtml(r.status)}</span></td>
        <td>${r.durationMs} ms</td>
      </tr>`
    )
    .join('\n');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>AgroGuard AI — Live GitHub Pages E2E Test Report</title>
  <style>
    body { font-family: Inter, system-ui, sans-serif; margin: 24px; background: #f8faf8; color: #1f2937; }
    h1 { color: #2e7d32; margin-bottom: 4px; }
    .meta { color: #4b5563; margin-bottom: 20px; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 24px; }
    .card { background: #fff; border-radius: 14px; padding: 14px 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); }
    .card .label { font-size: 12px; color: #6b7280; text-transform: uppercase; }
    .card .val { font-size: 24px; font-weight: 800; color: #111827; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.06); }
    th, td { padding: 10px 12px; border-bottom: 1px solid #e5e7eb; font-size: 13px; text-align: left; }
    th { background: #2e7d32; color: #fff; position: sticky; top: 0; }
    .badge { padding: 3px 8px; border-radius: 999px; font-weight: 700; font-size: 11px; }
    .badge.pass { background: #dcfce7; color: #166534; }
    .badge.fail { background: #fee2e2; color: #991b1b; }
  </style>
</head>
<body>
  <h1>AgroGuard AI — Live GitHub Pages E2E Report</h1>
  <p class="meta">Target URL: <a href="${escapeHtml(displayUrl)}">${escapeHtml(displayUrl)}</a> | Executed: ${escapeHtml(new Date().toISOString())} | Duration: ${(totalDurationMs / 1000).toFixed(2)}s</p>
  <div class="cards">
    <div class="card"><div class="label">Total Tests</div><div class="val">${results.length}</div></div>
    <div class="card"><div class="label">Passed</div><div class="val">${passed}</div></div>
    <div class="card"><div class="label">Failed</div><div class="val">${failed}</div></div>
    <div class="card"><div class="label">Skipped</div><div class="val">${skipped}</div></div>
    <div class="card"><div class="label">Pass Percentage</div><div class="val">${pct}%</div></div>
  </div>
  <table>
    <thead><tr><th>ID</th><th>Category</th><th>Test Case</th><th>Expected</th><th>Actual</th><th>Status</th><th>Time</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`;
  fs.writeFileSync(filePath, html, 'utf8');
}

function writeSummaryMarkdown(filePath, results, displayUrl) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const passed = results.filter((r) => r.status === 'PASS').length;
  const failedList = results.filter((r) => r.status === 'FAIL');
  const skipped = results.filter((r) => r.status === 'SKIP').length;
  const pct = ((passed / Math.max(1, results.length)) * 100).toFixed(2);
  const modules = [...new Set(results.map((r) => r.module))];

  const lines = [
    '# Live GitHub Pages E2E Test Summary',
    '',
    'Deployment URL:',
    displayUrl,
    '',
    `Total Tests: ${results.length}`,
    `Passed: ${passed}`,
    `Failed: ${failedList.length}`,
    `Skipped: ${skipped}`,
    `Pass Percentage: ${pct}%`,
    '',
    '| # | Suite / Module | Test Cases | Passed | Status |',
    '|---|---|---|---|---|',
    ...modules.map((mod, idx) => {
      const mRows = results.filter((r) => r.module === mod);
      const mPass = mRows.filter((r) => r.status === 'PASS').length;
      const mOk = mPass === mRows.length;
      return `| ${idx + 1} | ${mod} | ${mRows.length} | ${mPass} | ${mOk ? '✅ Pass' : '❌ Fail'} |`;
    }),
    '',
    'Failed Tests:',
  ];

  if (failedList.length === 0) {
    lines.push('- None (All live browser checks passed)');
  } else {
    for (const f of failedList) {
      lines.push(`- ${f.id} — ${f.title}`);
      lines.push(`  - Failure Reason: ${f.actual}`);
    }
  }

  fs.writeFileSync(filePath, `${lines.join('\n')}\n`, 'utf8');
}

async function generateAllReports(config, results, totalDurationMs, logs) {
  await writeExcelWorkbook(config.EXCEL_PATH, results, totalDurationMs, config.DISPLAY_URL);
  await writeExcelWorkbook(config.LEGACY_EXCEL_PATH, results, totalDurationMs, config.DISPLAY_URL);
  writeHtmlReport(config.HTML_PATH, results, totalDurationMs, config.DISPLAY_URL);
  writeSummaryMarkdown(config.SUMMARY_PATH, results, config.DISPLAY_URL);
  fs.mkdirSync(config.LOGS_DIR, { recursive: true });
  fs.writeFileSync(config.LOG_PATH, `${logs.join('\n')}\n`, 'utf8');
}

module.exports = { generateAllReports };
