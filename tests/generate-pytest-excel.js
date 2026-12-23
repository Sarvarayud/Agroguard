const fs = require('fs');
const path = require('path');

let ExcelJS;
try {
  ExcelJS = require('exceljs');
} catch {
  ExcelJS = require(path.resolve(__dirname, '../selenium-tests/node_modules/exceljs'));
}

async function main() {
  const junitPath = path.resolve(process.argv[2] || path.join(__dirname, '../Test Results/Pytest/junit-results.xml'));
  const outXlsx = path.join(path.dirname(junitPath), 'AgroGuard_Backend_ML_Test_Report.xlsx');
  if (!fs.existsSync(junitPath)) {
    throw new Error(`Missing JUnit XML report at ${junitPath}`);
  }

  const xml = fs.readFileSync(junitPath, 'utf8');
  const tcRegex = /<testcase\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g;
  const attr = (str, key) => {
    const m = str.match(new RegExp(`${key}="([^"]*)"`));
    return m ? m[1] : '';
  };

  const cases = [];
  let idx = 1;
  let match;
  while ((match = tcRegex.exec(xml)) !== null) {
    const attrs = match[1];
    const body = match[2] || '';
    const name = attr(attrs, 'name') || `case_${idx}`;
    const classname = attr(attrs, 'classname') || 'backend_ml';
    const durationMs = Number((parseFloat(attr(attrs, 'time') || '0') * 1000).toFixed(2));
    let status = 'PASS';
    let details = 'Passed pytest assertion';
    if (body.includes('<failure') || body.includes('<error')) {
      status = 'FAIL';
      details = attr(body, 'message') || 'Pytest failure';
    } else if (body.includes('<skipped')) {
      status = 'SKIP';
      details = attr(body, 'message') || 'Skipped';
    }
    cases.push({
      id: `PY-${String(idx++).padStart(3, '0')}`,
      classname,
      name,
      status,
      durationMs,
      details,
    });
  }

  const passed = cases.filter((c) => c.status === 'PASS').length;
  const failed = cases.filter((c) => c.status === 'FAIL').length;
  const passPct = Number(((passed / Math.max(1, cases.length)) * 100).toFixed(2));

  const wb = new ExcelJS.Workbook();
  const sum = wb.addWorksheet('Summary');
  sum.mergeCells('A1:E1');
  sum.getCell('A1').value = 'AgroGuard AI — Backend API & ML Pytest Report';
  sum.getCell('A1').font = { bold: true, size: 15, color: { argb: 'FFFFFFFF' } };
  sum.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E7D32' } };
  sum.getRow(1).height = 30;
  sum.addRow(['Total Test Cases', cases.length, 'Passed', passed]);
  sum.addRow(['Failed', failed, 'Pass Rate (%)', passPct]);
  sum.columns = [{ width: 24 }, { width: 18 }, { width: 20 }, { width: 18 }, { width: 18 }];

  const det = wb.addWorksheet('Test Case Details');
  det.views = [{ state: 'frozen', ySplit: 1 }];
  det.columns = [
    { header: 'Test Case ID', key: 'id', width: 14 },
    { header: 'Module / Class', key: 'classname', width: 32 },
    { header: 'Test Name', key: 'name', width: 50 },
    { header: 'Pass/Fail Status', key: 'status', width: 16 },
    { header: 'Duration (ms)', key: 'durationMs', width: 15 },
    { header: 'Details', key: 'details', width: 38 },
  ];
  det.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  det.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E7D32' } };
  cases.forEach((c) => {
    const row = det.addRow(c);
    const cell = row.getCell('status');
    cell.font = { bold: true, color: { argb: c.status === 'PASS' ? 'FF1B5E20' : 'FFB71C1C' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: c.status === 'PASS' ? 'FFE8F5E9' : 'FFFFEBEE' } };
  });

  await wb.xlsx.writeFile(outXlsx);
  console.log(`Generated ${outXlsx} (${cases.length} cases: ${passed} PASS, ${failed} FAIL)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
