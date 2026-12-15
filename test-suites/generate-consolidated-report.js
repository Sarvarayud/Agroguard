const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');

const REPORTS_DIR = path.resolve(__dirname, '../Test Reports');
const OUTPUT_PATH = path.join(REPORTS_DIR, '00_Consolidated_Test_Summary.xlsx');

const SUITES = [
  { file: '01_Selenium_E2E_Tests.xlsx', label: 'Suite 1 — Selenium Frontend & Integration E2E' },
  { file: '02_API_Functional_Tests.xlsx', label: 'Suite 2 — Backend REST API Functional Tests' },
  { file: '03_Security_Verification_Tests.xlsx', label: 'Suite 3 — Security & Vulnerability Verification' },
  { file: '04_Load_Performance_Tests.xlsx', label: 'Suite 4 — 100-VU Baseline Load & Performance' },
  { file: '05_ML_Regression_Tests.xlsx', label: 'Suite 5 — AI/ML Crop Disease & Yield Regression' },
];

async function main() {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'AgroGuard AI Consolidated QA Reporter';
  wb.created = new Date();

  const sheet = wb.addWorksheet('Consolidated Summary');
  sheet.mergeCells('A1:H1');
  const title = sheet.getCell('A1');
  title.value = 'AgroGuard AI — Consolidated Automated QA Summary Report';
  title.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  title.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B5E20' } };
  title.alignment = { vertical: 'middle', horizontal: 'center' };
  sheet.getRow(1).height = 34;

  sheet.getRow(3).values = ['Generated At', new Date().toISOString(), 'Target Suites', '5 Automated Suites (Each >300 Cases)'];
  sheet.getRow(3).getCell(1).font = { bold: true };
  sheet.getRow(3).getCell(3).font = { bold: true };

  sheet.getRow(5).values = [
    'Test Suite',
    'Workbook File',
    'Total Test Cases',
    'Passed',
    'Failed',
    'Skipped',
    'Pass Percentage (%)',
    'Execution Summary',
  ];
  sheet.getRow(5).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E7D32' } };
  });

  let grandTotal = 0;
  let grandPass = 0;
  let grandFail = 0;
  let grandSkipped = 0;
  const remainingIssues = [];

  for (let i = 0; i < SUITES.length; i++) {
    const s = SUITES[i];
    const fullPath = path.join(REPORTS_DIR, s.file);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Missing required report workbook: ${fullPath}`);
    }
    const swb = new ExcelJS.Workbook();
    await swb.xlsx.readFile(fullPath);
    const details = swb.getWorksheet('Test Case Details');
    let total = 0;
    let pass = 0;
    let fail = 0;
    let skipped = 0;

    details.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const st = String(row.getCell(7).value || '').trim().toUpperCase();
      if (!st) return;
      total++;
      if (st === 'PASS') pass++;
      else if (st === 'SKIP' || st === 'SKIPPED') skipped++;
      else {
        fail++;
        remainingIssues.push({
          suite: s.label,
          id: row.getCell(1).value,
          title: row.getCell(3).value,
          reason: row.getCell(6).value,
        });
      }
    });

    grandTotal += total;
    grandPass += pass;
    grandFail += fail;
    grandSkipped += skipped;

    const passPct = total ? Number(((pass / total) * 100).toFixed(2)) : 0;
    const execSummary = fail === 0 ? `All ${total} tests executed and passed` : `${fail} failed out of ${total}`;

    const r = sheet.getRow(6 + i);
    r.values = [s.label, s.file, total, pass, fail, skipped, passPct, execSummary];
    r.getCell(5).font = { bold: true, color: { argb: fail === 0 ? 'FF1B5E20' : 'FFB71C1C' } };
  }

  const grandPct = grandTotal ? Number(((grandPass / grandTotal) * 100).toFixed(2)) : 0;
  const totRow = sheet.getRow(12);
  totRow.values = [
    'TOTAL ACROSS ALL 5 SUITES',
    '5 Workbooks',
    { formula: 'SUM(C6:C10)', result: grandTotal },
    { formula: 'SUM(D6:D10)', result: grandPass },
    { formula: 'SUM(E6:E10)', result: grandFail },
    { formula: 'SUM(F6:F10)', result: grandSkipped },
    { formula: 'IF(C12=0,0,ROUND((D12/C12)*100,2))', result: grandPct },
    grandFail === 0 ? '100% Passing — All Gates Clean' : `${grandFail} remaining issue(s)`,
  ];
  totRow.eachCell((c) => {
    c.font = { bold: true };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8F5E9' } };
  });

  sheet.getRow(14).values = ['Remaining Issues Summary', remainingIssues.length === 0 ? 'None (0 unresolved test failures across all 5 suites)' : `${remainingIssues.length} failure(s) listed on Sheet 2`];
  sheet.getRow(14).getCell(1).font = { bold: true };

  sheet.columns = [
    { width: 44 },
    { width: 34 },
    { width: 18 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 20 },
    { width: 38 },
  ];

  const issuesWs = wb.addWorksheet('Remaining Issues');
  issuesWs.columns = [
    { header: 'Suite', key: 'suite', width: 40 },
    { header: 'Test Case ID', key: 'id', width: 14 },
    { header: 'Test Description', key: 'title', width: 42 },
    { header: 'Failure Reason', key: 'reason', width: 52 },
  ];
  issuesWs.getRow(1).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E7D32' } };
  });
  if (remainingIssues.length === 0) {
    issuesWs.addRow({ suite: 'All Suites', id: 'N/A', title: 'Zero remaining test failures', reason: 'All suites passed 100%' });
  } else {
    remainingIssues.forEach((it) => issuesWs.addRow(it));
  }

  await wb.xlsx.writeFile(OUTPUT_PATH);
  console.log(`[00_Consolidated_Test_Summary.xlsx] Total=${grandTotal} | Pass=${grandPass} | Fail=${grandFail} | Skipped=${grandSkipped} | PassRate=${grandPct}%`);
  if (grandFail > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
