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

async function writeExcelWorkbook(filePath, results, totalDurationMs, config) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const wb = new ExcelJS.Workbook();
  wb.creator = 'AgroGuard AI Appium Android E2E Runner';
  wb.created = new Date();

  const passedCount = results.filter((r) => r.status === 'PASS').length;
  const failedCount = results.filter((r) => r.status === 'FAIL').length;
  const lastDetailRow = results.length + 1;

  const summary = wb.addWorksheet('Summary');
  summary.mergeCells('A1:F1');
  const titleCell = summary.getCell('A1');
  titleCell.value = 'AgroGuard AI — Appium Mobile E2E Test Report';
  titleCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E7D32' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  summary.getRow(1).height = 34;

  const metaRows = [
    ['Target App / URL', config.BASE_URL, 'Execution Date', new Date().toISOString()],
    [
      'Automation Engine',
      config.APPIUM_PLATFORM.toLowerCase() === 'android'
        ? `Appium UiAutomator2 Android (${config.APPIUM_HOST}:${config.APPIUM_PORT})`
        : 'WebdriverIO W3C Mobile (Pixel 7 412x915)',
      'Build Number',
      config.BUILD_NUMBER,
    ],
    ['Live Report URL', config.REPORT_URL, 'Total Duration (s)', (totalDurationMs / 1000).toFixed(2)],
  ];
  metaRows.forEach((row, idx) => {
    const r = summary.getRow(idx + 3);
    r.values = row;
    r.getCell(1).font = { bold: true };
    r.getCell(3).font = { bold: true };
  });

  summary.getRow(7).values = ['Metric', 'Value', 'Notes'];
  summary.getRow(7).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B5E20' } };
  });

  summary.getRow(8).values = ['Total Test Cases Executed', { formula: `COUNTA('Test Case Details'!A2:A${lastDetailRow})`, result: results.length }, 'Live Appium mobile assertions'];
  summary.getRow(9).values = ['Passed', { formula: `COUNTIF('Test Case Details'!G2:G${lastDetailRow},"PASS")`, result: passedCount }, 'Verified passing on Android'];
  summary.getRow(10).values = ['Failed', { formula: `COUNTIF('Test Case Details'!G2:G${lastDetailRow},"FAIL")`, result: failedCount }, 'Failed assertions with screenshots'];
  summary.getRow(11).values = ['Pass Rate (%)', { formula: `IF(B8=0,0,ROUND((B9/B8)*100,2))`, result: Number(((passedCount / Math.max(1, results.length)) * 100).toFixed(2)) }, 'Percentage of passing tests'];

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
    { width: 42 },
    { width: 20 },
    { width: 30 },
    { width: 16 },
    { width: 18 },
  ];

  const details = wb.addWorksheet('Test Case Details');
  details.views = [{ state: 'frozen', ySplit: 1 }];
  details.autoFilter = 'A1:L1';
  details.columns = [
    { header: 'Test Case ID', key: 'id', width: 14 },
    { header: 'Test Category', key: 'module', width: 28 },
    { header: 'Test Description', key: 'title', width: 42 },
    { header: 'Input / Action', key: 'input', width: 32 },
    { header: 'Expected Result', key: 'expected', width: 34 },
    { header: 'Actual Result', key: 'actual', width: 40 },
    { header: 'Pass/Fail Status', key: 'status', width: 14 },
    { header: 'Execution Time (ms)', key: 'durationMs', width: 16 },
    { header: 'Screen / URL', key: 'url', width: 34 },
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

function writeHtmlReport(filePath, results, totalDurationMs, config, screenshots) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.length - passed;
  const pct = ((passed / Math.max(1, results.length)) * 100).toFixed(2);
  const execDate = new Date().toISOString();

  const galleryHtml = screenshots.length
    ? screenshots
        .map(
          (shot) => `<div class="shot">
            <a href="screenshots/${escapeHtml(shot)}" target="_blank"><img src="screenshots/${escapeHtml(shot)}" alt="${escapeHtml(shot)}" /></a>
            <div class="cap">${escapeHtml(shot)}</div>
          </div>`
        )
        .join('\n')
    : '<p>No screenshots captured.</p>';

  const rowsHtml = results
    .map(
      (r) => `<tr>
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
  <title>AgroGuard AI — Android Appium E2E Test Report</title>
  <style>
    body { font-family: Inter, system-ui, sans-serif; margin: 24px; background: #f8faf8; color: #1f2937; }
    h1, h2 { color: #2e7d32; }
    .meta { color: #4b5563; margin-bottom: 18px; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 24px; }
    .card { background: #fff; border-radius: 14px; padding: 14px 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); }
    .card .label { font-size: 12px; color: #6b7280; text-transform: uppercase; }
    .card .val { font-size: 24px; font-weight: 800; color: #111827; margin-top: 4px; }
    .shots { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-bottom: 28px; }
    .shot { background: #fff; border-radius: 12px; padding: 10px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); }
    .shot img { width: 100%; border-radius: 8px; border: 1px solid #e5e7eb; }
    .cap { font-size: 12px; color: #374151; margin-top: 6px; font-weight: 600; word-break: break-all; }
    table { width: 100%; border-collapse: collapse; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.06); }
    th, td { padding: 10px 12px; border-bottom: 1px solid #e5e7eb; font-size: 13px; text-align: left; }
    th { background: #2e7d32; color: #fff; position: sticky; top: 0; }
    .badge { padding: 3px 8px; border-radius: 999px; font-weight: 700; font-size: 11px; }
    .badge.pass { background: #dcfce7; color: #166534; }
    .badge.fail { background: #fee2e2; color: #991b1b; }
  </style>
</head>
<body>
  <h1>AgroGuard AI — Android Appium E2E Report</h1>
  <p class="meta">Build: <strong>#${escapeHtml(config.BUILD_NUMBER)}</strong> | Executed: ${escapeHtml(execDate)} | Duration: ${(totalDurationMs / 1000).toFixed(2)}s | <a href="logs/execution.log">Execution Log</a> | <a href="summary.md">Summary Markdown</a></p>
  <div class="cards">
    <div class="card"><div class="label">Total Tests</div><div class="val">${results.length}</div></div>
    <div class="card"><div class="label">Passed</div><div class="val">${passed}</div></div>
    <div class="card"><div class="label">Failed</div><div class="val">${failed}</div></div>
    <div class="card"><div class="label">Pass Rate</div><div class="val">${pct}%</div></div>
  </div>
  <h2>Captured Android Screenshots</h2>
  <div class="shots">${galleryHtml}</div>
  <h2>Test Case Details</h2>
  <table>
    <thead><tr><th>ID</th><th>Category</th><th>Test Case</th><th>Expected</th><th>Actual</th><th>Status</th><th>Time</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`;
  fs.writeFileSync(filePath, html, 'utf8');
}

function writeSummaryMarkdown(filePath, results, config) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.length - passed;
  const pct = ((passed / Math.max(1, results.length)) * 100).toFixed(2);
  const execDate = new Date().toISOString();
  const modules = [...new Set(results.map((r) => r.module))];

  const lines = [
    '# Android Appium Test Summary',
    '',
    `Build Number: ${config.BUILD_NUMBER}`,
    `Execution Date: ${execDate}`,
    '',
    `Total Tests: ${results.length}`,
    `Passed: ${passed}`,
    `Failed: ${failed}`,
    `Pass Rate: ${pct}%`,
    '',
    '| # | Mobile Suite | Test Cases | Passed | Status |',
    '|---|---|---|---|---|',
    ...modules.map((mod, idx) => {
      const mRows = results.filter((r) => r.module === mod);
      const mPass = mRows.filter((r) => r.status === 'PASS').length;
      return `| ${idx + 1} | ${mod} | ${mRows.length} | ${mPass} | ${mPass === mRows.length ? '✅ Pass' : '❌ Fail'} |`;
    }),
    '',
    'Report URL:',
    config.REPORT_URL,
  ];

  fs.writeFileSync(filePath, `${lines.join('\n')}\n`, 'utf8');
}

async function generateAppiumReports(config, results, totalDurationMs, logs, screenshots) {
  await writeExcelWorkbook(config.EXCEL_PATH, results, totalDurationMs, config);
  await writeExcelWorkbook(config.LEGACY_EXCEL_PATH, results, totalDurationMs, config);
  writeHtmlReport(config.HTML_PATH, results, totalDurationMs, config, screenshots);
  writeSummaryMarkdown(config.SUMMARY_PATH, results, config);
  fs.mkdirSync(config.LOGS_DIR, { recursive: true });
  fs.writeFileSync(config.LOG_PATH, `${logs.join('\n')}\n`, 'utf8');
}

module.exports = { generateAppiumReports };
