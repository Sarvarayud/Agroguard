const fs = require('fs');
const path = require('path');

let ExcelJS;
try {
  ExcelJS = require('exceljs');
} catch {
  ExcelJS = require(path.resolve(__dirname, '../selenium-tests/node_modules/exceljs'));
}

async function writeTestReportExcel({ suiteTitle, targetUrl, outputPath, results, totalDurationMs, extraMeta = [] }) {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const wb = new ExcelJS.Workbook();
  wb.creator = 'AgroGuard AI Automated Test Suite';
  wb.created = new Date();

  const summary = wb.addWorksheet('Summary');
  summary.mergeCells('A1:F1');
  const titleCell = summary.getCell('A1');
  titleCell.value = suiteTitle;
  titleCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E7D32' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  summary.getRow(1).height = 34;

  const passedCount = results.filter((r) => r.status === 'PASS').length;
  const failedCount = results.filter((r) => r.status === 'FAIL').length;
  const lastDetailRow = results.length + 1;

  const r3 = summary.getRow(3);
  r3.values = ['Target / Environment', targetUrl, 'Executed At', new Date().toISOString()];
  r3.getCell(1).font = { bold: true };
  r3.getCell(3).font = { bold: true };

  const r4 = summary.getRow(4);
  r4.values = ['Total Duration (s)', (totalDurationMs / 1000).toFixed(2), extraMeta[0] || 'Suite Mode', extraMeta[1] || 'Automated Live Execution'];
  r4.getCell(1).font = { bold: true };
  r4.getCell(3).font = { bold: true };

  summary.getRow(6).values = ['Metric', 'Value', 'Notes'];
  summary.getRow(6).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B5E20' } };
  });

  summary.getRow(7).values = ['Total Test Cases Executed', { formula: `COUNTA('Test Case Details'!A2:A${lastDetailRow})`, result: results.length }, 'Live executed assertions'];
  summary.getRow(8).values = ['Passed', { formula: `COUNTIF('Test Case Details'!G2:G${lastDetailRow},"PASS")`, result: passedCount }, 'Verified passing'];
  summary.getRow(9).values = ['Failed', { formula: `COUNTIF('Test Case Details'!G2:G${lastDetailRow},"FAIL")`, result: failedCount }, 'Failed assertions'];
  summary.getRow(10).values = ['Pass Rate (%)', { formula: `IF(B7=0,0,ROUND((B8/B7)*100,2))`, result: Number(((passedCount / Math.max(1, results.length)) * 100).toFixed(2)) }, 'Overall suite pass rate'];

  const modules = [...new Set(results.map((r) => r.module))];
  summary.getRow(12).values = ['Module Name', 'Total Cases', 'Passed', 'Failed', 'Pass Rate (%)', 'Avg Duration (ms)'];
  summary.getRow(12).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E7D32' } };
  });

  modules.forEach((mod, idx) => {
    const rowNum = 13 + idx;
    const modRows = results.filter((r) => r.module === mod);
    const modPass = modRows.filter((r) => r.status === 'PASS').length;
    const modFail = modRows.length - modPass;
    const avgMs = Number((modRows.reduce((s, r) => s + r.durationMs, 0) / Math.max(1, modRows.length)).toFixed(2));

    summary.getRow(rowNum).values = [
      mod,
      { formula: `COUNTIF('Test Case Details'!B2:B${lastDetailRow},"${mod}")`, result: modRows.length },
      { formula: `COUNTIFS('Test Case Details'!B2:B${lastDetailRow},"${mod}",'Test Case Details'!G2:G${lastDetailRow},"PASS")`, result: modPass },
      { formula: `COUNTIFS('Test Case Details'!B2:B${lastDetailRow},"${mod}",'Test Case Details'!G2:G${lastDetailRow},"FAIL")`, result: modFail },
      { formula: `IF(B${rowNum}=0,0,ROUND((C${rowNum}/B${rowNum})*100,2))`, result: Number(((modPass / Math.max(1, modRows.length)) * 100).toFixed(2)) },
      avgMs,
    ];
  });

  summary.columns = [
    { width: 34 },
    { width: 22 },
    { width: 18 },
    { width: 26 },
    { width: 16 },
    { width: 18 },
  ];

  const details = wb.addWorksheet('Test Case Details');
  details.views = [{ state: 'frozen', ySplit: 1 }];
  details.autoFilter = 'A1:L1';
  details.columns = [
    { header: 'Test Case ID', key: 'id', width: 12 },
    { header: 'Test Category', key: 'module', width: 28 },
    { header: 'Test Description', key: 'title', width: 42 },
    { header: 'Input / Action', key: 'input', width: 32 },
    { header: 'Expected Result', key: 'expected', width: 34 },
    { header: 'Actual Result', key: 'actual', width: 40 },
    { header: 'Pass/Fail Status', key: 'status', width: 14 },
    { header: 'Execution Time (ms)', key: 'durationMs', width: 16 },
    { header: 'Target / Endpoint', key: 'target', width: 32 },
    { header: 'Executed At', key: 'timestamp', width: 24 },
    { header: 'Error Details', key: 'errorDetails', width: 34 },
    { header: 'Failure Reason', key: 'failureReason', width: 34 },
  ];

  const headerRow = details.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E7D32' } };
  headerRow.height = 24;

  results.forEach((r) => {
    const rowData = {
      ...r,
      errorDetails: r.status === 'FAIL' ? (r.errorDetails || r.actual) : 'None',
      failureReason: r.status === 'FAIL' ? (r.failureReason || `Expected "${r.expected}" but observed "${r.actual}"`) : 'N/A',
    };
    const row = details.addRow(rowData);
    const cell = row.getCell('status');
    cell.font = { bold: true, color: { argb: r.status === 'PASS' ? 'FF1B5E20' : 'FFB71C1C' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: r.status === 'PASS' ? 'FFE8F5E9' : 'FFFFEBEE' } };
    cell.alignment = { horizontal: 'center' };
  });

  await wb.xlsx.writeFile(outputPath);
  console.log(`[${path.basename(outputPath)}] ${results.length} total | ${passedCount} PASS | ${failedCount} FAIL (${(totalDurationMs / 1000).toFixed(2)}s)`);
  return { total: results.length, passed: passedCount, failed: failedCount };
}

module.exports = { writeTestReportExcel };
